"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { DraftIssue } from "@/features/draft/validate";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { tags } from "@/server/kits/load";
import { prepareKit, saveKit } from "@/server/kits/publish";
import { checkUsernameAvailability, RENAMED_HOLD_DAYS } from "@/server/kits/username";
import { rateLimit, retryMessage } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import { endAllSessions, getSession, type Session } from "@/server/session";

const DELETE_GRACE_DAYS = 30;

type Owner = { session: Session; creator: NonNullable<Session["creator"]> };

/** The signed-in owner of an active (not deleted) kit, or an error message. */
async function owner(): Promise<Owner | { error: string }> {
  const session = await getSession();
  if (!session) return { error: "Your session has ended. Sign in again." };
  if (session.deletedAt || !session.creator || session.creator.deletedAt) {
    return { error: "This account is scheduled for deletion. Restore it to make changes." };
  }
  return { session, creator: session.creator };
}

function invalidateKit(creatorId: string) {
  updateTag(tags.kit(creatorId));
  updateTag(tags.directory);
  updateTag(tags.sitemap);
}

// ─── Editing ─────────────────────────────────────────────────────────────────

export type SaveKitResult = { ok: true; savedAt: string } | { ok: false; error: string; issues?: DraftIssue[] };

export async function saveKitAction(input: { draft: unknown }): Promise<SaveKitResult> {
  const o = await owner();
  if ("error" in o) return { ok: false, error: o.error };
  const limit = await rateLimit("save", `user:${o.session.userId}`);
  if (!limit.ok) return { ok: false, error: retryMessage(limit) };

  // The username changes through its own flow; the editor can't move it.
  const submitted = input?.draft;
  if (submitted && typeof submitted === "object" && "profile" in submitted && submitted.profile && typeof submitted.profile === "object") {
    (submitted.profile as { username?: unknown }).username = o.creator.username;
  }

  const prepared = await prepareKit(submitted, { userId: o.session.userId, creatorId: o.creator.id });
  if (!prepared.ok) return prepared;

  await saveKit({ userId: o.session.userId, creatorId: o.creator.id, kit: prepared.kit, ip: await clientIp() });
  invalidateKit(o.creator.id);
  return { ok: true, savedAt: new Date().toISOString() };
}

// ─── Visibility ──────────────────────────────────────────────────────────────

export type SimpleResult = { ok: true } | { ok: false; error: string };

export async function setDiscoverable(value: boolean): Promise<SimpleResult> {
  const o = await owner();
  if ("error" in o) return { ok: false, error: o.error };
  await db.creator.update({ where: { id: o.creator.id }, data: { discoverable: Boolean(value) } });
  await audit("kit.discoverable_changed", { userId: o.session.userId, creatorId: o.creator.id, metadata: { discoverable: Boolean(value) } });
  invalidateKit(o.creator.id);
  return { ok: true };
}

export async function setPublished(publish: boolean): Promise<SimpleResult> {
  const o = await owner();
  if ("error" in o) return { ok: false, error: o.error };
  if (o.creator.status === "SUSPENDED") {
    return { ok: false, error: "This kit was suspended after a review. Contact support to appeal." };
  }
  const now = new Date();
  await db.creator.update({
    where: { id: o.creator.id },
    data: publish ? { status: "PUBLISHED", publishedAt: now, unpublishedAt: null } : { status: "UNPUBLISHED", unpublishedAt: now },
  });
  await audit(publish ? "kit.republished" : "kit.unpublished", { userId: o.session.userId, creatorId: o.creator.id });
  invalidateKit(o.creator.id);
  return { ok: true };
}

// ─── Username ────────────────────────────────────────────────────────────────

/**
 * Changes the public username. The old one is held for 90 days and redirects
 * to the new one, so shared links keep working and nobody can take them over.
 */
export async function changeUsername(input: string): Promise<SimpleResult & { username?: string }> {
  const o = await owner();
  if ("error" in o) return { ok: false, error: o.error };
  const limit = await rateLimit("studio", `username:${o.session.userId}`);
  if (!limit.ok) return { ok: false, error: retryMessage(limit) };

  const availability = await checkUsernameAvailability(input, { creatorId: o.creator.id });
  if (!availability.ok) return { ok: false, error: availability.error };
  if (availability.username === o.creator.username) return { ok: true, username: availability.username };

  const current = await db.creator.findUnique({ where: { id: o.creator.id }, select: { username: true, usernameKey: true } });
  if (!current) return { ok: false, error: "Your kit couldn't be found." };

  try {
    await db.$transaction(async (tx) => {
      // Re-check inside the transaction; the unique index is the final guard.
      const again = await checkUsernameAvailability(availability.username, { creatorId: o.creator.id }, tx);
      if (!again.ok) throw new Error(again.error);
      await tx.slugReservation.deleteMany({ where: { usernameKey: availability.key } });
      await tx.creator.update({
        where: { id: o.creator.id },
        data: { username: availability.username, usernameKey: availability.key },
      });
      if (current.usernameKey !== availability.key) {
        const heldUntil = new Date(Date.now() + RENAMED_HOLD_DAYS * 86_400_000);
        await tx.slugReservation.upsert({
          where: { usernameKey: current.usernameKey },
          create: { usernameKey: current.usernameKey, username: current.username, reason: "RENAMED", creatorId: o.creator.id, heldUntil },
          update: { username: current.username, reason: "RENAMED", creatorId: o.creator.id, guestDraftId: null, heldUntil },
        });
      }
      await audit(
        "kit.username_changed",
        { userId: o.session.userId, creatorId: o.creator.id, metadata: { from: current.username, to: availability.username } },
        tx,
      );
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error && error.message ? error.message : "That username was just taken." };
  }

  updateTag(tags.username(current.usernameKey));
  updateTag(tags.username(availability.key));
  invalidateKit(o.creator.id);
  return { ok: true, username: availability.username };
}

// ─── Account deletion ────────────────────────────────────────────────────────

/**
 * Takes the kit offline immediately and schedules everything for permanent
 * deletion after a grace period. Signing in during that period allows a restore.
 */
export async function deleteAccount(confirmation: string): Promise<SimpleResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Your session has ended. Sign in again." };
  const creator = session.creator;
  if (creator && confirmation.trim().toLowerCase() !== creator.username) {
    return { ok: false, error: `Type ${creator.username} to confirm.` };
  }
  const now = new Date();
  const purgeAt = new Date(now.getTime() + DELETE_GRACE_DAYS * 86_400_000);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: session.userId }, data: { deletedAt: now, purgeAt } });
    await tx.creator.updateMany({ where: { userId: session.userId }, data: { deletedAt: now, purgeAt, discoverable: false } });
    await audit("account.deleted", { userId: session.userId, creatorId: creator?.id, metadata: { purgeAt: purgeAt.toISOString() } }, tx);
  });
  if (creator) invalidateKit(creator.id);
  await endAllSessions(session.userId);
  redirect("/?deleted=1");
}

export async function restoreAccount(): Promise<SimpleResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Your session has ended. Sign in again." };
  if (!session.deletedAt) return { ok: true };
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: session.userId }, data: { deletedAt: null, purgeAt: null } });
    await tx.creator.updateMany({ where: { userId: session.userId }, data: { deletedAt: null, purgeAt: null } });
    await audit("account.restored", { userId: session.userId, creatorId: session.creator?.id }, tx);
  });
  if (session.creator) invalidateKit(session.creator.id);
  return { ok: true };
}
