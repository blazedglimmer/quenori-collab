import "server-only";
import { audit } from "./audit";
import { db } from "./db";
import { deleteStoredObjects } from "./media";

const DAY = 86_400_000;

/** How long things are kept. The privacy notice states these; keep them in sync. */
export const RETENTION = {
  /** Unreferenced images owned by an account (removed from the kit, or an abandoned edit). */
  unusedAssetDays: 30,
  /** Uploads that lost both their draft and their owner. */
  orphanAssetDays: 1,
  /** Username held after a purged account, so shared links can't be taken over. */
  releasedUsernameDays: 90,
  /** Kit view events. */
  viewEventDays: 395,
  /** Used or expired verification codes, kept briefly for clear error messages. */
  verificationDays: 1,
} as const;

const BATCH = { drafts: 200, assets: 500, accounts: 25 } as const;

export interface CleanupReport {
  expiredDrafts: number;
  draftAssets: number;
  orphanAssets: number;
  unusedAssets: number;
  purgedAccounts: number;
  sessions: number;
  verifications: number;
  rateLimitBuckets: number;
  reservations: number;
  viewEvents: number;
}

/**
 * Deletes stored files, then the rows of the files that are gone. A file that
 * couldn't be deleted keeps its row, so the next run retries it.
 */
async function deleteAssets(assets: { id: string; storageKey: string }[]): Promise<number> {
  if (assets.length === 0) return 0;
  const gone = await deleteStoredObjects(assets.map((a) => a.storageKey));
  const ids = assets.filter((a) => gone.has(a.storageKey)).map((a) => a.id);
  if (ids.length === 0) return 0;
  const { count } = await db.mediaAsset.deleteMany({ where: { id: { in: ids } } });
  return count;
}

/** Guest drafts past their expiry, with uploads nobody claimed by publishing. */
async function expiredDrafts(now: Date): Promise<{ drafts: number; assets: number }> {
  const drafts = await db.guestDraft.findMany({
    where: { expiresAt: { lt: now } },
    select: { id: true },
    take: BATCH.drafts,
  });
  if (drafts.length === 0) return { drafts: 0, assets: 0 };
  const ids = drafts.map((d) => d.id);
  const assets = await db.mediaAsset.findMany({
    where: { guestDraftId: { in: ids }, ownerUserId: null },
    select: { id: true, storageKey: true, guestDraftId: true },
  });
  const deletedAssets = await deleteAssets(assets);
  // A draft whose files couldn't all be deleted waits for the next run.
  const remaining = await db.mediaAsset.findMany({
    where: { guestDraftId: { in: ids }, ownerUserId: null },
    select: { guestDraftId: true },
    distinct: ["guestDraftId"],
  });
  const blocked = new Set(remaining.map((a) => a.guestDraftId));
  const { count } = await db.guestDraft.deleteMany({ where: { id: { in: ids.filter((id) => !blocked.has(id)) } } });
  return { drafts: count, assets: deletedAssets };
}

async function orphanAssets(now: Date): Promise<number> {
  const assets = await db.mediaAsset.findMany({
    where: { ownerUserId: null, guestDraftId: null, createdAt: { lt: new Date(now.getTime() - RETENTION.orphanAssetDays * DAY) } },
    select: { id: true, storageKey: true },
    take: BATCH.assets,
  });
  return deleteAssets(assets);
}

/** Images an account uploaded but no longer uses anywhere on its kit. */
async function unusedAssets(now: Date): Promise<number> {
  const assets = await db.mediaAsset.findMany({
    where: {
      ownerUserId: { not: null },
      createdAt: { lt: new Date(now.getTime() - RETENTION.unusedAssetDays * DAY) },
      avatarFor: { none: {} },
      brandLogos: { none: {} },
      campaignPosts: { none: {} },
      evidence: { none: {} },
    },
    select: { id: true, storageKey: true },
    take: BATCH.assets,
  });
  return deleteAssets(assets);
}

/**
 * Permanently deletes accounts whose deletion grace period has ended. Their
 * usernames (current and recently renamed-from) stay reserved for a while so
 * nobody can take over links that are still being shared.
 */
async function purgeAccounts(now: Date): Promise<number> {
  const users = await db.user.findMany({
    where: { deletedAt: { not: null }, purgeAt: { lt: now } },
    select: { id: true, creators: { select: { id: true, username: true, usernameKey: true } } },
    take: BATCH.accounts,
  });
  let purged = 0;
  for (const user of users) {
    try {
      const assets = await db.mediaAsset.findMany({ where: { ownerUserId: user.id }, select: { storageKey: true } });
      const gone = await deleteStoredObjects(assets.map((a) => a.storageKey));
      if (gone.size < assets.length) {
        console.error("[cleanup] purge postponed: some files couldn't be deleted", user.id);
        continue;
      }

      const heldUntil = new Date(now.getTime() + RETENTION.releasedUsernameDays * DAY);
      await db.$transaction(async (tx) => {
        for (const creator of user.creators) {
          // Detach holds that point at this creator before the cascade removes them.
          await tx.slugReservation.updateMany({
            where: { creatorId: creator.id },
            data: { reason: "RELEASED", creatorId: null, guestDraftId: null, heldUntil },
          });
          await tx.slugReservation.upsert({
            where: { usernameKey: creator.usernameKey },
            create: { usernameKey: creator.usernameKey, username: creator.username, reason: "RELEASED", heldUntil },
            update: { username: creator.username, reason: "RELEASED", creatorId: null, guestDraftId: null, heldUntil },
          });
        }
        // Cascades to sessions, creators (and everything on their kits) and asset rows.
        await tx.user.delete({ where: { id: user.id } });
        for (const creator of user.creators) {
          await audit("account.purged", { creatorId: creator.id }, tx);
        }
      });
      purged++;
    } catch (error) {
      console.error("[cleanup] purge failed", user.id, error instanceof Error ? error.message : error);
    }
  }
  return purged;
}

export async function runCleanup(now = new Date()): Promise<CleanupReport> {
  const drafts = await expiredDrafts(now);
  const orphans = await orphanAssets(now);
  const unused = await unusedAssets(now);
  const purgedAccounts = await purgeAccounts(now);

  const [sessions, verifications, rateLimitBuckets, reservations, viewEvents] = await Promise.all([
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.emailVerification.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - RETENTION.verificationDays * DAY) } } }),
    db.rateLimitBucket.deleteMany({ where: { resetAt: { lt: now } } }),
    db.slugReservation.deleteMany({ where: { reason: { not: "SYSTEM" }, heldUntil: { lt: now } } }),
    db.profileViewEvent.deleteMany({ where: { day: { lt: new Date(now.getTime() - RETENTION.viewEventDays * DAY) } } }),
  ]);

  return {
    expiredDrafts: drafts.drafts,
    draftAssets: drafts.assets,
    orphanAssets: orphans,
    unusedAssets: unused,
    purgedAccounts,
    sessions: sessions.count,
    verifications: verifications.count,
    rateLimitBuckets: rateLimitBuckets.count,
    reservations: reservations.count,
    viewEvents: viewEvents.count,
  };
}
