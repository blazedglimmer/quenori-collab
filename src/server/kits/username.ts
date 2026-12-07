import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { validateUsername } from "@/lib/usernames";
import { db } from "../db";

type Client = Pick<Prisma.TransactionClient, "creator" | "slugReservation">;

export type UsernameAvailability = { ok: true; username: string; key: string } | { ok: false; error: string };

export interface AvailabilityContext {
  /** A guest draft may re-use its own pending hold. */
  guestDraftId?: string | null;
  /** A creator may keep their username or reclaim one they renamed away from. */
  creatorId?: string | null;
}

export const PENDING_HOLD_MS = 45 * 60_000;
export const RENAMED_HOLD_DAYS = 90;

/**
 * Whether a username can be used. Look-alikes share a key, so "mr.beast" is
 * unavailable when "mrbeast" exists. Holds keep renamed and deleted creators'
 * old links from being taken over.
 */
export async function checkUsernameAvailability(
  input: string,
  ctx: AvailabilityContext = {},
  client: Client = db,
): Promise<UsernameAvailability> {
  const valid = validateUsername(input);
  if (!valid.ok) return { ok: false, error: valid.error };

  const owner = await client.creator.findUnique({ where: { usernameKey: valid.key }, select: { id: true, username: true } });
  if (owner && owner.id !== ctx.creatorId) {
    return {
      ok: false,
      error: owner.username === valid.username ? "That username is taken." : "That's too similar to an existing username. Try another.",
    };
  }

  const hold = await client.slugReservation.findUnique({
    where: { usernameKey: valid.key },
    select: { reason: true, heldUntil: true, guestDraftId: true, creatorId: true },
  });
  if (hold && holdBlocks(hold, ctx)) {
    return {
      ok: false,
      error: hold.reason === "SYSTEM" ? "That username is reserved." : "That username isn't available right now. Try another.",
    };
  }
  return { ok: true, username: valid.username, key: valid.key };
}

function holdBlocks(
  hold: { reason: string; heldUntil: Date | null; guestDraftId: string | null; creatorId: string | null },
  ctx: AvailabilityContext,
): boolean {
  if (hold.reason === "SYSTEM") return true;
  if (hold.heldUntil && hold.heldUntil.getTime() <= Date.now()) return false;
  if (hold.reason === "PENDING_PUBLISH" && ctx.guestDraftId && hold.guestDraftId === ctx.guestDraftId) return false;
  if (hold.reason === "RENAMED" && ctx.creatorId && hold.creatorId === ctx.creatorId) return false;
  return true;
}

/** Holds a username for a guest draft while its email is being verified. */
export async function holdForPublishing(
  tx: Prisma.TransactionClient,
  args: { username: string; key: string; guestDraftId: string },
): Promise<void> {
  await tx.slugReservation.deleteMany({
    where: { guestDraftId: args.guestDraftId, reason: "PENDING_PUBLISH", usernameKey: { not: args.key } },
  });
  const heldUntil = new Date(Date.now() + PENDING_HOLD_MS);
  await tx.slugReservation.upsert({
    where: { usernameKey: args.key },
    create: { usernameKey: args.key, username: args.username, reason: "PENDING_PUBLISH", guestDraftId: args.guestDraftId, heldUntil },
    update: { username: args.username, reason: "PENDING_PUBLISH", guestDraftId: args.guestDraftId, creatorId: null, heldUntil },
  });
}
