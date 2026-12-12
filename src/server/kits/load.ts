import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { mediaUrl } from "@/features/draft/types";
import { deliverableLabel, formatLabel, PLATFORMS, supportsDimension } from "@/features/platforms/registry";
import type { DemographicDimension, PlatformKey } from "@/features/platforms/types";
import { resolveAppearance } from "@/features/portfolio/appearance";
import { xMessageUrl, type KitAnalytics, type KitImage, type KitModel, type KitPlatform, type KitSegment } from "@/features/portfolio/model";
import { isCurrency } from "@/lib/currency";
import { normalizeUsername, usernameKey } from "@/lib/usernames";
import { db } from "../db";
import { rethrowDatabaseError } from "../db-errors";
import { DIMENSION_FROM_DB, isoDay, moneyNumber, PLATFORM_FROM_DB, PLATFORM_TO_DB } from "./mappings";

// ─── Cache tags ──────────────────────────────────────────────────────────────

export const tags = {
  kit: (creatorId: string) => `kit:${creatorId}`,
  username: (key: string) => `username:${key}`,
  directory: "directory",
  sitemap: "sitemap",
} as const;

// ─── Query shape ─────────────────────────────────────────────────────────────

const image = { select: { id: true, width: true, height: true, visibility: true } } as const;

export const kitInclude = {
  user: { select: { deletedAt: true } },
  profile: { include: { avatar: image } },
  platformProfiles: {
    orderBy: { sortOrder: "asc" },
    include: {
      socialAccount: { select: { handle: true, profileUrl: true, connection: true } },
      snapshots: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          metrics: true,
          demographics: { orderBy: { sortOrder: "asc" } },
          evidence: { orderBy: { createdAt: "asc" }, include: { mediaAsset: image } },
        },
      },
      pricingPackages: { orderBy: { sortOrder: "asc" }, include: { items: { orderBy: { sortOrder: "asc" } } } },
    },
  },
  collaborations: {
    orderBy: { sortOrder: "asc" },
    include: {
      brand: { include: { logo: image } },
      posts: { orderBy: { sortOrder: "asc" }, include: { media: image } },
    },
  },
} as const satisfies Prisma.CreatorInclude;

export type CreatorWithKit = Prisma.CreatorGetPayload<{ include: typeof kitInclude }>;

export function isLive(c: { status: string; deletedAt: Date | null; user: { deletedAt: Date | null } }): boolean {
  return c.status === "PUBLISHED" && !c.deletedAt && !c.user.deletedAt;
}

// ─── DB → KitModel ───────────────────────────────────────────────────────────

function img(asset: { id: string; width: number; height: number; visibility: string } | null, requirePublic: boolean): KitImage | null {
  if (!asset) return null;
  if (requirePublic && asset.visibility !== "PUBLIC") return null;
  return { url: mediaUrl(asset.id), width: asset.width, height: asset.height };
}

type PlatformRow = CreatorWithKit["platformProfiles"][number];

function analyticsFromRow(key: PlatformKey, row: PlatformRow, requirePublic: boolean): KitAnalytics | null {
  const s = row.snapshots[0];
  if (!s) return null;
  const def = PLATFORMS[key];
  const metrics = def.metrics.flatMap((m) => {
    const found = s.metrics.find((x) => x.key === m.key);
    return found ? [{ key: m.key, value: found.value }] : [];
  });
  const demographics: Partial<Record<DemographicDimension, KitSegment[]>> = {};
  for (const d of s.demographics) {
    const dimension = DIMENSION_FROM_DB[d.dimension];
    if (!supportsDimension(key, dimension)) continue;
    (demographics[dimension] ??= []).push({ label: d.label, code: d.code, share: d.share });
  }
  if (metrics.length === 0 && Object.keys(demographics).length === 0) return null;

  return {
    // Platform-connected requires a live official connection, which isn't implemented.
    trust: s.trustLevel === "PLATFORM_CONNECTED" && row.socialAccount.connection !== "CONNECTED" ? "SELF_REPORTED" : s.trustLevel,
    periodLabel: s.periodLabel,
    periodStart: isoDay(s.periodStart),
    periodEnd: isoDay(s.periodEnd),
    confirmedAt: s.confirmedAt.toISOString(),
    metrics,
    demographics,
    publicEvidence: s.evidence.flatMap((e) => {
      if (!e.isPublic) return [];
      const image = img(e.mediaAsset, requirePublic);
      return image ? [{ ...image, context: e.sourceContext }] : [];
    }),
    evidenceCount: s.evidence.length,
  };
}

function rateCardFromRow(key: PlatformKey, row: PlatformRow): KitPlatform["rateCard"] {
  if (row.pricingVisibility === "HIDDEN") return null;
  const pkg = row.pricingPackages[0];
  if (!pkg || !isCurrency(pkg.currency)) return null;
  const visibility = row.pricingVisibility;
  const items = pkg.items
    .filter((i) => i.isPublic)
    .map((i) => ({
      label: deliverableLabel(key, i.deliverable, i.customLabel),
      description: i.description,
      amountMinor: visibility === "PUBLIC" ? moneyNumber(i.amountMinor) : null,
      quantity: i.quantity,
      discountPercent: i.discountPercent,
      availability: i.availability,
    }));
  if (items.length === 0) return null;
  return { visibility, currency: pkg.currency, items };
}

/**
 * @param requirePublic  true for public pages: only images marked public are
 *   referenced. The owner's studio preview passes false.
 */
export function toKitModel(c: CreatorWithKit, { requirePublic = true, isPreview = false } = {}): KitModel | null {
  const profile = c.profile;
  if (!profile) return null;

  const platforms: KitPlatform[] = c.platformProfiles.map((row) => {
    const key = PLATFORM_FROM_DB[row.platform];
    return {
      key,
      handle: row.socialAccount.handle,
      profileUrl: row.socialAccount.profileUrl,
      intro: row.intro,
      analytics: analyticsFromRow(key, row, requirePublic),
      rateCard: rateCardFromRow(key, row),
    };
  });
  const x = platforms.find((p) => p.key === "x");

  return {
    username: c.username,
    isDemo: c.isDemo,
    isPreview,
    appearance: resolveAppearance({ theme: profile.theme, accent: profile.accent, headlineFont: profile.headlineFont }),
    profile: {
      displayName: profile.displayName,
      headline: profile.headline,
      bio: profile.bio,
      location: profile.location,
      categories: profile.categories,
      languages: profile.languages,
      avatar: img(profile.avatar, requirePublic),
      contactEmail: profile.contactEmail,
      websiteUrl: profile.websiteUrl,
      xDmUrl: profile.xDmEnabled && x ? xMessageUrl(x.handle) : null,
    },
    platforms,
    collaborations: c.collaborations.map((col) => {
      const key = PLATFORM_FROM_DB[col.platform];
      return {
        id: col.id,
        brand: {
          name: col.brand.name,
          websiteUrl: col.brand.websiteUrl,
          domain: col.brand.domain,
          logo: img(col.brand.logo, requirePublic),
        },
        platform: key,
        formatLabel: formatLabel(key, col.format),
        disclosure: col.disclosure,
        title: col.title,
        description: col.description,
        campaignDate: isoDay(col.campaignDate),
        fee:
          col.feeIsPublic && col.feeAmountMinor !== null && col.feeCurrency && isCurrency(col.feeCurrency)
            ? { amountMinor: Number(col.feeAmountMinor), currency: col.feeCurrency }
            : null,
        posts: col.posts.map((p) => ({
          url: p.url,
          label: p.label,
          views: moneyNumber(p.views),
          likes: moneyNumber(p.likes),
          comments: moneyNumber(p.comments),
          shares: moneyNumber(p.shares),
          saves: moneyNumber(p.saves),
          engagementRate: p.engagementRate,
          media: img(p.media, requirePublic),
          removed: p.availability === "UNAVAILABLE",
        })),
      };
    }),
    pricing: { show: profile.showPricing, note: profile.pricingNote },
    publishedAt: c.publishedAt?.toISOString() ?? null,
    updatedAt: profile.updatedAt.toISOString(),
  };
}

// ─── Public loaders (cached, tag-invalidated) ────────────────────────────────

export type PublicKitResult =
  | { status: "found"; model: KitModel; creatorId: string; discoverable: boolean }
  | { status: "redirect"; username: string }
  | { status: "missing" };

/**
 * The public kit for a username. Cached until the creator changes it (tagged by
 * creator) or the username is claimed or released (tagged by username key).
 */
export async function getPublicKit(rawUsername: string): Promise<PublicKitResult> {
  "use cache";
  cacheLife("days");

  let decoded = rawUsername;
  try {
    decoded = decodeURIComponent(rawUsername);
  } catch {
    return { status: "missing" };
  }
  const username = normalizeUsername(decoded);
  if (username.length < 1 || username.length > 40 || !/^[a-z0-9._-]+$/.test(username)) return { status: "missing" };
  const key = usernameKey(username);
  cacheTag(tags.username(key));

  const creator = await db.creator.findUnique({ where: { username }, include: kitInclude });
  if (creator) {
    cacheTag(tags.kit(creator.id));
    if (!isLive(creator)) return { status: "missing" };
    const model = toKitModel(creator);
    return model ? { status: "found", model, creatorId: creator.id, discoverable: creator.discoverable } : { status: "missing" };
  }

  // A look-alike spelling of a live username points to the real one.
  const similar = await db.creator.findUnique({
    where: { usernameKey: key },
    select: { id: true, username: true, status: true, deletedAt: true, user: { select: { deletedAt: true } } },
  });
  if (similar) {
    cacheTag(tags.kit(similar.id));
    return isLive(similar) ? { status: "redirect", username: similar.username } : { status: "missing" };
  }

  // A username the creator renamed away from keeps redirecting while it's held.
  const hold = await db.slugReservation.findUnique({
    where: { usernameKey: key },
    select: {
      reason: true,
      heldUntil: true,
      creator: { select: { id: true, username: true, status: true, deletedAt: true, user: { select: { deletedAt: true } } } },
    },
  });
  if (hold?.reason === "RENAMED" && hold.creator && (!hold.heldUntil || hold.heldUntil.getTime() > Date.now())) {
    cacheTag(tags.kit(hold.creator.id));
    if (isLive(hold.creator)) return { status: "redirect", username: hold.creator.username };
  }
  return { status: "missing" };
}

/**
 * Usernames to prerender at build time: demo kits and recent discoverable kits,
 * optionally only those with a page for one platform.
 */
export async function getPrerenderUsernames(platform?: PlatformKey): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.directory);
  const rows = await db.creator.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      user: { deletedAt: null },
      OR: [{ isDemo: true }, { discoverable: true }],
      ...(platform ? { platformProfiles: { some: { platform: PLATFORM_TO_DB[platform] } } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: 24,
    select: { username: true },
  });
  return rows.map((r) => r.username);
}

export interface DirectoryEntry {
  username: string;
  displayName: string;
  headline: string | null;
  location: string | null;
  categories: string[];
  avatar: KitImage | null;
  isDemo: boolean;
  platforms: { key: PlatformKey; followers: number | null }[];
  brands: number;
  updatedAt: string;
}

/** Creators who opted in to the directory, plus clearly labelled demo kits. */
export async function getDirectory(): Promise<DirectoryEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.directory);
  const rows = await db.creator.findMany({
    where: { status: "PUBLISHED", deletedAt: null, user: { deletedAt: null }, OR: [{ discoverable: true }, { isDemo: true }] },
    orderBy: [{ isDemo: "asc" }, { publishedAt: "desc" }],
    take: 200,
    select: {
      username: true,
      isDemo: true,
      profile: {
        select: { displayName: true, headline: true, location: true, categories: true, updatedAt: true, avatar: image },
      },
      platformProfiles: {
        orderBy: { sortOrder: "asc" },
        select: {
          platform: true,
          snapshots: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { metrics: { where: { key: "followers" }, select: { value: true } } },
          },
        },
      },
      _count: { select: { brands: true } },
    },
  })
    // Classify outages here: once an error leaves this cached scope its code is gone.
    .catch(rethrowDatabaseError);
  return rows.flatMap((r) =>
    r.profile
      ? [
          {
            username: r.username,
            displayName: r.profile.displayName,
            headline: r.profile.headline,
            location: r.profile.location,
            categories: r.profile.categories,
            avatar: img(r.profile.avatar, true),
            isDemo: r.isDemo,
            platforms: r.platformProfiles.map((p) => ({
              key: PLATFORM_FROM_DB[p.platform],
              followers: p.snapshots[0]?.metrics[0]?.value ?? null,
            })),
            brands: r._count.brands,
            updatedAt: r.profile.updatedAt.toISOString(),
          },
        ]
      : [],
  );
}

/**
 * Live kits for the sitemap: only creators who opted in to discovery. Demo kits
 * describe fictional people, so they're kept out of search engines.
 */
export async function getSitemapEntries(): Promise<{ username: string; platforms: PlatformKey[]; updatedAt: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(tags.sitemap);
  const rows = await db.creator.findMany({
    where: { status: "PUBLISHED", deletedAt: null, user: { deletedAt: null }, discoverable: true, isDemo: false },
    take: 5000,
    select: { username: true, updatedAt: true, platformProfiles: { select: { platform: true } }, profile: { select: { updatedAt: true } } },
  });
  return rows.map((r) => ({
    username: r.username,
    platforms: r.platformProfiles.map((p) => PLATFORM_FROM_DB[p.platform]),
    updatedAt: (r.profile?.updatedAt ?? r.updatedAt).toISOString(),
  }));
}
