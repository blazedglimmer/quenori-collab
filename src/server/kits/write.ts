import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { AssetRef, NormalizedKit, NormalizedSnapshot } from "@/features/draft/validate";
import { DIMENSION_FROM_DB, DIMENSION_TO_DB, PLATFORM_TO_DB, UNIT_TO_DB, dayToDate, isoDay } from "./mappings";

type Tx = Prisma.TransactionClient;

export type AssetOwner = { guestDraftId: string } | { userId: string };

/** Interactive transactions on a remote database need more than Prisma's 5s default. */
export const KIT_TRANSACTION = { maxWait: 10_000, timeout: 30_000 } as const;

/**
 * Every image the kit references must exist, have the kind it is used as, and
 * belong to the caller (the guest draft before publishing, the account after).
 * IDs in the submitted draft are never trusted on their own.
 */
export async function assetsBelongTo(tx: Tx, refs: AssetRef[], owner: AssetOwner): Promise<boolean> {
  if (refs.length === 0) return true;
  const ids = [...new Set(refs.map((r) => r.assetId))];
  const rows = await tx.mediaAsset.findMany({
    where: { id: { in: ids } },
    select: { id: true, kind: true, ownerUserId: true, guestDraftId: true },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return refs.every((ref) => {
    const row = byId.get(ref.assetId);
    if (!row || row.kind !== ref.kind) return false;
    return "guestDraftId" in owner
      ? row.guestDraftId === owner.guestDraftId && row.ownerUserId === null
      : row.ownerUserId === owner.userId;
  });
}

/** Writes everything below Creator. Used for first publication and every save. */
export async function writeKitContent(
  tx: Tx,
  args: { creatorId: string; userId: string; kit: NormalizedKit; now: Date },
): Promise<void> {
  const { creatorId, userId, kit, now } = args;
  await writeProfile(tx, creatorId, kit);
  await writePlatforms(tx, creatorId, kit, now);
  await writeCollaborations(tx, creatorId, kit);
  await settleAssets(tx, userId, kit.assets);
}

async function writeProfile(tx: Tx, creatorId: string, kit: NormalizedKit) {
  const p = kit.profile;
  const data = {
    displayName: p.displayName,
    headline: p.headline,
    bio: p.bio,
    location: p.location,
    categories: p.categories,
    languages: p.languages,
    avatarAssetId: p.avatarAssetId,
    contactEmail: p.contactEmail,
    websiteUrl: p.websiteUrl,
    xDmEnabled: p.xDmEnabled,
    showPricing: p.showPricing,
    pricingNote: p.pricingNote,
    theme: kit.appearance.theme,
    accent: kit.appearance.accent,
    headlineFont: kit.appearance.headlineFont,
  };
  await tx.creatorProfile.upsert({ where: { creatorId }, create: { creatorId, ...data }, update: data });
}

async function writePlatforms(tx: Tx, creatorId: string, kit: NormalizedKit, now: Date) {
  const keep = kit.platforms.map((p) => PLATFORM_TO_DB[p.platform]);
  // Removing a platform removes its account, profile, history and rates.
  await tx.socialAccount.deleteMany({ where: { creatorId, platform: { notIn: keep } } });

  for (const p of kit.platforms) {
    const platform = PLATFORM_TO_DB[p.platform];
    const account = await tx.socialAccount.upsert({
      where: { creatorId_platform: { creatorId, platform } },
      create: { creatorId, platform, handle: p.handle, handleNormalized: p.handleNormalized, profileUrl: p.profileUrl },
      update: { handle: p.handle, handleNormalized: p.handleNormalized, profileUrl: p.profileUrl },
      select: { id: true },
    });
    const profile = await tx.platformProfile.upsert({
      where: { creatorId_platform: { creatorId, platform } },
      create: {
        creatorId,
        platform,
        socialAccountId: account.id,
        intro: p.intro,
        sortOrder: p.sortOrder,
        pricingVisibility: p.pricingVisibility,
      },
      update: { intro: p.intro, sortOrder: p.sortOrder, pricingVisibility: p.pricingVisibility },
      select: { id: true },
    });

    await writeSnapshot(tx, profile.id, p.snapshot, now);

    await tx.pricingPackage.deleteMany({ where: { platformProfileId: profile.id } });
    if (p.rateCard) {
      const currency = p.rateCard.currency;
      await tx.pricingPackage.create({
        data: {
          platformProfileId: profile.id,
          name: "Rate card",
          currency,
          items: {
            create: p.rateCard.items.map((i) => ({
              deliverable: i.deliverable,
              customLabel: i.customLabel,
              description: i.description,
              amountMinor: i.amountMinor === null ? null : BigInt(i.amountMinor),
              currency,
              quantity: i.quantity,
              discountPercent: i.discountPercent,
              availability: i.availability,
              isPublic: i.isPublic,
              sortOrder: i.sortOrder,
            })),
          },
        },
      });
    }
  }
}

// ─── Analytics history ───────────────────────────────────────────────────────

interface Comparable {
  periodLabel: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  metrics: { key: string; value: number; source: string; edited: boolean }[];
  demographics: { dimension: string; label: string; code: string | null; share: number; sortOrder: number }[];
  evidence: { assetId: string; isPublic: boolean; sourceContext: string | null }[];
}

const EMPTY: Comparable = { periodLabel: null, periodStart: null, periodEnd: null, metrics: [], demographics: [], evidence: [] };

function fingerprint(c: Comparable): string {
  return JSON.stringify([
    c.periodLabel,
    c.periodStart,
    c.periodEnd,
    [...c.metrics].sort((a, b) => a.key.localeCompare(b.key)).map((m) => [m.key, m.value, m.source, m.edited]),
    [...c.demographics]
      .sort((a, b) => a.dimension.localeCompare(b.dimension) || a.sortOrder - b.sortOrder)
      .map((d) => [d.dimension, d.label, d.code, d.share]),
    [...c.evidence].sort((a, b) => a.assetId.localeCompare(b.assetId)).map((e) => [e.assetId, e.isPublic, e.sourceContext]),
  ]);
}

/**
 * Appends a snapshot only when what the creator confirmed actually changed, so
 * history stays meaningful and the original confirmation date is kept. Removing
 * a platform's numbers appends an empty snapshot rather than deleting history.
 */
async function writeSnapshot(tx: Tx, platformProfileId: string, s: NormalizedSnapshot | null, now: Date) {
  const latest = await tx.analyticsSnapshot.findFirst({
    where: { platformProfileId },
    orderBy: { createdAt: "desc" },
    select: {
      periodLabel: true,
      periodStart: true,
      periodEnd: true,
      metrics: { select: { key: true, value: true, source: true, edited: true } },
      demographics: { select: { dimension: true, label: true, code: true, share: true, sortOrder: true } },
      evidence: { select: { mediaAssetId: true, isPublic: true, sourceContext: true } },
    },
  });

  const previous: Comparable = latest
    ? {
        periodLabel: latest.periodLabel,
        periodStart: isoDay(latest.periodStart),
        periodEnd: isoDay(latest.periodEnd),
        metrics: latest.metrics,
        demographics: latest.demographics.map((d) => ({ ...d, dimension: DIMENSION_FROM_DB[d.dimension] })),
        evidence: latest.evidence.map((e) => ({ assetId: e.mediaAssetId, isPublic: e.isPublic, sourceContext: e.sourceContext })),
      }
    : EMPTY;
  const next: Comparable = s
    ? {
        periodLabel: s.periodLabel,
        periodStart: s.periodStart,
        periodEnd: s.periodEnd,
        metrics: s.metrics,
        demographics: s.demographics,
        evidence: s.evidence.map((e) => ({ assetId: e.assetId, isPublic: e.isPublic, sourceContext: e.sourceContext })),
      }
    : EMPTY;

  if (fingerprint(previous) === fingerprint(next)) return;

  if (!s) {
    await tx.analyticsSnapshot.create({ data: { platformProfileId, confirmedAt: now } });
    return;
  }

  await tx.analyticsSnapshot.create({
    data: {
      platformProfileId,
      periodLabel: s.periodLabel,
      periodStart: dayToDate(s.periodStart),
      periodEnd: dayToDate(s.periodEnd),
      // Trust is derived here, never taken from the client.
      trustLevel: s.evidence.length > 0 ? "SCREENSHOT_SUPPORTED" : "SELF_REPORTED",
      confirmedAt: now,
      extractedAt: s.extractedAt ? new Date(s.extractedAt) : null,
      metrics: {
        create: s.metrics.map((m) => ({
          key: m.key,
          value: m.value,
          unit: UNIT_TO_DB[m.unit],
          source: m.source,
          confidence: m.confidence,
          edited: m.edited,
        })),
      },
      demographics: {
        create: s.demographics.map((d) => ({
          dimension: DIMENSION_TO_DB[d.dimension],
          label: d.label,
          code: d.code,
          share: d.share,
          sortOrder: d.sortOrder,
        })),
      },
      evidence: {
        create: s.evidence.map((e) => ({
          mediaAssetId: e.assetId,
          isPublic: e.isPublic,
          sourceContext: e.sourceContext,
          extractionMethod: e.method,
          extractedAt: e.extractedAt ? new Date(e.extractedAt) : null,
          confidence: e.confidence,
        })),
      },
    },
  });
}

// ─── Collaborations ──────────────────────────────────────────────────────────

const big = (v: number | null) => (v === null ? null : BigInt(v));

async function writeCollaborations(tx: Tx, creatorId: string, kit: NormalizedKit) {
  await tx.collaboration.deleteMany({ where: { creatorId } });
  await tx.brand.deleteMany({ where: { creatorId } });

  const brands = new Map<string, { id: string; hasLogo: boolean; hasWebsite: boolean }>();
  for (const c of kit.collaborations) {
    let brand = brands.get(c.brand.normalizedName);
    if (!brand) {
      const row = await tx.brand.create({
        data: {
          creatorId,
          name: c.brand.name,
          normalizedName: c.brand.normalizedName,
          websiteUrl: c.brand.websiteUrl,
          domain: c.brand.domain,
          logoAssetId: c.brand.logoAssetId,
        },
        select: { id: true },
      });
      brand = { id: row.id, hasLogo: Boolean(c.brand.logoAssetId), hasWebsite: Boolean(c.brand.websiteUrl) };
      brands.set(c.brand.normalizedName, brand);
    } else if ((!brand.hasLogo && c.brand.logoAssetId) || (!brand.hasWebsite && c.brand.websiteUrl)) {
      // Several campaigns with one brand: fill in details the first one lacked.
      await tx.brand.update({
        where: { id: brand.id },
        data: {
          ...(!brand.hasLogo && c.brand.logoAssetId ? { logoAssetId: c.brand.logoAssetId } : {}),
          ...(!brand.hasWebsite && c.brand.websiteUrl ? { websiteUrl: c.brand.websiteUrl, domain: c.brand.domain } : {}),
        },
      });
      brand.hasLogo ||= Boolean(c.brand.logoAssetId);
      brand.hasWebsite ||= Boolean(c.brand.websiteUrl);
    }

    const platform = PLATFORM_TO_DB[c.platform];
    await tx.collaboration.create({
      data: {
        creatorId,
        brandId: brand.id,
        platform,
        format: c.format,
        disclosure: c.disclosure,
        title: c.title,
        description: c.description,
        campaignDate: dayToDate(c.campaignDate),
        feeAmountMinor: c.fee ? BigInt(c.fee.amountMinor) : null,
        feeCurrency: c.fee?.currency ?? null,
        feeIsPublic: c.fee?.isPublic ?? false,
        sortOrder: c.sortOrder,
        posts: {
          create: c.posts.map((p) => ({
            url: p.url,
            platform,
            label: p.label,
            views: big(p.views),
            likes: big(p.likes),
            comments: big(p.comments),
            shares: big(p.shares),
            saves: big(p.saves),
            engagementRate: p.engagementRate,
            mediaAssetId: p.mediaAssetId,
            availability: p.removed ? "UNAVAILABLE" : "UNCHECKED",
            sortOrder: p.sortOrder,
          })),
        },
      },
    });
  }
}

// ─── Media ───────────────────────────────────────────────────────────────────

/**
 * Transfers referenced uploads to the account and sets what the public may
 * see. Screenshots stay private unless the creator opted in per screenshot.
 */
async function settleAssets(tx: Tx, userId: string, refs: AssetRef[]) {
  const publicIds = [...new Set(refs.filter((r) => r.isPublic).map((r) => r.assetId))];
  const privateIds = [...new Set(refs.filter((r) => !r.isPublic).map((r) => r.assetId))].filter((id) => !publicIds.includes(id));
  if (publicIds.length) {
    await tx.mediaAsset.updateMany({ where: { id: { in: publicIds } }, data: { ownerUserId: userId, visibility: "PUBLIC" } });
  }
  if (privateIds.length) {
    await tx.mediaAsset.updateMany({ where: { id: { in: privateIds } }, data: { ownerUserId: userId, visibility: "PRIVATE" } });
  }
  await tx.mediaAsset.updateMany({
    where: { ownerUserId: userId, visibility: "PUBLIC", id: { notIn: publicIds } },
    data: { visibility: "PRIVATE" },
  });
}

/** Once published, the guest draft keeps no content or email. */
export function clearedDraftData() {
  return { data: Prisma.DbNull, stagedKit: Prisma.DbNull, email: null, requestedUsername: null } as const;
}
