import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { normalizeDraft, parseDraft, type DraftIssue, type NormalizedKit } from "@/features/draft/validate";
import { audit } from "../audit";
import { db } from "../db";
import { env } from "../env";
import { consumeVerification, type VerificationRow } from "../verification";
import { checkUsernameAvailability, holdForPublishing } from "./username";
import { assetsBelongTo, clearedDraftData, KIT_TRANSACTION, writeKitContent } from "./write";

export type PrepareResult =
  | { ok: true; kit: NormalizedKit }
  | { ok: false; error: string; issues?: DraftIssue[] };

/**
 * Full server-side validation of a submitted draft before anything is stored:
 * structure, content rules, image ownership and username availability.
 */
export async function prepareKit(
  input: unknown,
  owner: { guestDraftId: string } | { userId: string; creatorId: string },
): Promise<PrepareResult> {
  const draft = parseDraft(input);
  if (!draft) return { ok: false, error: "Your draft couldn't be read. Refresh the page and try again." };
  const normalized = normalizeDraft(draft);
  if (!normalized.ok) return { ok: false, error: "A few things need fixing first.", issues: normalized.issues };
  const kit = normalized.kit;

  const assetOwner = "guestDraftId" in owner ? { guestDraftId: owner.guestDraftId } : { userId: owner.userId };
  if (!(await assetsBelongTo(db, kit.assets, assetOwner))) {
    return { ok: false, error: "Some images in your kit are no longer available. Remove them and upload them again." };
  }

  const availability = await checkUsernameAvailability(
    kit.username,
    "guestDraftId" in owner ? { guestDraftId: owner.guestDraftId } : { creatorId: owner.creatorId },
  );
  if (!availability.ok) {
    return { ok: false, error: availability.error, issues: [{ step: "profile", path: "profile.username", message: availability.error }] };
  }
  return { ok: true, kit };
}

/** Stores the validated kit on the guest draft and holds its username. */
export async function stagePublication(args: { guestDraftId: string; kit: NormalizedKit; email: string }): Promise<void> {
  await db.$transaction(async (tx) => {
    await holdForPublishing(tx, { username: args.kit.username, key: args.kit.usernameKey, guestDraftId: args.guestDraftId });
    await tx.guestDraft.update({
      where: { id: args.guestDraftId },
      data: { stagedKit: args.kit as unknown as Prisma.InputJsonValue, email: args.email, requestedUsername: args.kit.username },
    });
  });
}

function isNormalizedKit(value: unknown): value is NormalizedKit {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<NormalizedKit>;
  return typeof v.username === "string" && typeof v.usernameKey === "string" && Array.isArray(v.platforms) && Array.isArray(v.assets) && !!v.profile;
}

export type CompleteResult =
  | { ok: true; userId: string; creatorId: string; username: string; usernameKey: string }
  | { ok: false; error: string };

class PublishAbort extends Error {}

/**
 * Creates the account (if new), the creator and the whole kit in one
 * transaction, after the email has been proven. The verification is consumed in
 * the same transaction, so a failure leaves it usable.
 */
export async function completePublication(verification: VerificationRow, ip: string | null): Promise<CompleteResult> {
  if (verification.purpose !== "PUBLISH" || !verification.guestDraftId) return { ok: false, error: "This link isn't valid." };
  const guestDraftId = verification.guestDraftId;
  const email = verification.email;
  const now = new Date();

  try {
    return await db.$transaction(async (tx) => {
      const draft = await tx.guestDraft.findUnique({
        where: { id: guestDraftId },
        select: { id: true, stagedKit: true, email: true, claimedAt: true },
      });
      if (!draft || draft.claimedAt) throw new PublishAbort("This kit has already been published.");
      if (draft.email !== email || !isNormalizedKit(draft.stagedKit)) {
        throw new PublishAbort("This link no longer matches your draft. Request a new email.");
      }
      const kit = draft.stagedKit;

      const user = await tx.user.findUnique({
        where: { email },
        select: { id: true, deletedAt: true, creators: { select: { id: true }, take: 1 } },
      });
      if (user?.deletedAt) throw new PublishAbort("This email belongs to an account that is scheduled for deletion. Sign in to restore it first.");
      if (user && user.creators.length > 0) throw new PublishAbort("This email already has a media kit. Sign in to edit it instead.");

      const availability = await checkUsernameAvailability(kit.username, { guestDraftId }, tx);
      if (!availability.ok) throw new PublishAbort(`${availability.error} Choose another username and publish again.`);
      if (!(await assetsBelongTo(tx, kit.assets, { guestDraftId }))) {
        throw new PublishAbort("Some images in your kit are no longer available. Remove them and publish again.");
      }

      if (!(await consumeVerification(tx, verification.id))) throw new PublishAbort("This link or code has already been used.");

      const account = user
        ? await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: now }, select: { id: true } })
        : await tx.user.create({ data: { email, emailVerifiedAt: now }, select: { id: true } });

      await tx.slugReservation.deleteMany({ where: { usernameKey: kit.usernameKey } });
      const creator = await tx.creator.create({
        data: { userId: account.id, username: kit.username, usernameKey: kit.usernameKey, status: "PUBLISHED", publishedAt: now },
        select: { id: true },
      });
      await writeKitContent(tx, { creatorId: creator.id, userId: account.id, kit, now });
      await tx.guestDraft.update({
        where: { id: guestDraftId },
        data: { claimedAt: now, claimedByUserId: account.id, ...clearedDraftData() },
      });
      await audit("kit.published", { userId: account.id, creatorId: creator.id, metadata: { username: kit.username }, ip }, tx);
      return { ok: true as const, userId: account.id, creatorId: creator.id, username: kit.username, usernameKey: kit.usernameKey };
    }, KIT_TRANSACTION);
  } catch (error) {
    if (error instanceof PublishAbort) return { ok: false, error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "That username was just taken. Choose another one and publish again." };
    }
    throw error;
  }
}

/** Signs in with a verified email. Returns null when no account exists. */
export async function completeSignIn(verification: VerificationRow): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  if (verification.purpose !== "SIGN_IN") return { ok: false, error: "This link isn't valid." };
  return db.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email: verification.email }, select: { id: true } });
    // Moderators (ADMIN_EMAILS) get an account on first sign-in; nobody else does.
    if (!user && env.adminEmails().includes(verification.email)) {
      user = await tx.user.create({ data: { email: verification.email }, select: { id: true } });
    }
    if (!user) return { ok: false as const, error: "There's no account for this email." };
    if (!(await consumeVerification(tx, verification.id))) return { ok: false as const, error: "This link or code has already been used." };
    await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    return { ok: true as const, userId: user.id };
  });
}

/** Saves an edited kit for a signed-in owner. */
export async function saveKit(args: { userId: string; creatorId: string; kit: NormalizedKit; ip: string | null }): Promise<void> {
  const now = new Date();
  await db.$transaction(async (tx) => {
    await writeKitContent(tx, { creatorId: args.creatorId, userId: args.userId, kit: args.kit, now });
    await tx.creator.update({ where: { id: args.creatorId }, data: { updatedAt: now } });
    await audit("kit.updated", { userId: args.userId, creatorId: args.creatorId, ip: args.ip }, tx);
  }, KIT_TRANSACTION);
}
