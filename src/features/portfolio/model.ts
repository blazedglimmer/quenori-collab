// The media kit as rendered. Built on the server from the database for public
// pages, and in the browser from the draft for the builder preview, so both
// show exactly the same thing.

import { PLATFORMS } from "@/features/platforms/registry";
import type { DemographicDimension, PlatformKey } from "@/features/platforms/types";
import type { AvailabilityKey, DisclosureKey } from "@/features/draft/types";
import type { CurrencyCode } from "@/lib/currency";
import type { Appearance } from "./appearance";

export type TrustLevel = "SELF_REPORTED" | "SCREENSHOT_SUPPORTED" | "PLATFORM_CONNECTED";

export const TRUST: Record<TrustLevel, { label: string; description: string }> = {
  SELF_REPORTED: {
    label: "Self-reported",
    description: "Entered and confirmed by the creator. No supporting screenshots were attached.",
  },
  SCREENSHOT_SUPPORTED: {
    label: "Screenshot-supported",
    description:
      "The creator attached analytics screenshots when confirming these numbers. Quenori doesn't independently verify what a screenshot shows.",
  },
  PLATFORM_CONNECTED: {
    label: "Platform-connected",
    description: "Synced directly from the platform through an official connection.",
  },
};

export interface KitImage {
  url: string;
  width: number;
  height: number;
}

export interface KitSegment {
  label: string;
  code: string | null;
  share: number;
}

export interface KitAnalytics {
  trust: TrustLevel;
  periodLabel: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  confirmedAt: string | null;
  /** Registry order; only metrics the creator provided. */
  metrics: { key: string; value: number }[];
  demographics: Partial<Record<DemographicDimension, KitSegment[]>>;
  /** Screenshots the creator chose to show publicly. */
  publicEvidence: (KitImage & { context: string | null })[];
  /** All screenshots attached, public or not. */
  evidenceCount: number;
}

export interface KitRateItem {
  label: string;
  description: string | null;
  /** Null when prices are on request. */
  amountMinor: number | null;
  quantity: number;
  discountPercent: number | null;
  availability: AvailabilityKey;
}

export interface KitRateCard {
  visibility: "PUBLIC" | "ON_REQUEST";
  currency: CurrencyCode;
  items: KitRateItem[];
}

export interface KitPlatform {
  key: PlatformKey;
  handle: string;
  profileUrl: string;
  intro: string | null;
  analytics: KitAnalytics | null;
  rateCard: KitRateCard | null;
}

export interface KitPost {
  url: string;
  label: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  engagementRate: number | null;
  media: KitImage | null;
  removed: boolean;
}

export interface KitCollaboration {
  id: string;
  brand: { name: string; websiteUrl: string | null; domain: string | null; logo: KitImage | null };
  platform: PlatformKey;
  formatLabel: string;
  disclosure: DisclosureKey;
  title: string | null;
  description: string | null;
  campaignDate: string | null;
  fee: { amountMinor: number; currency: CurrencyCode } | null;
  posts: KitPost[];
}

export interface KitModel {
  /** Empty in the builder until the creator picks one. */
  username: string;
  isDemo: boolean;
  /** Rendering inside the builder: links are inert and a preview banner is shown. */
  isPreview: boolean;
  appearance: Appearance;
  profile: {
    displayName: string;
    headline: string | null;
    bio: string | null;
    location: string | null;
    categories: string[];
    languages: string[];
    avatar: KitImage | null;
    contactEmail: string | null;
    websiteUrl: string | null;
    xDmUrl: string | null;
  };
  platforms: KitPlatform[];
  collaborations: KitCollaboration[];
  pricing: { show: boolean; note: string | null };
  publishedAt: string | null;
  updatedAt: string | null;
}

// ─── Derived values ──────────────────────────────────────────────────────────

export function metricValue(analytics: KitAnalytics | null | undefined, key: string): number | null {
  return analytics?.metrics.find((m) => m.key === key)?.value ?? null;
}

/** The first primary metric the creator actually provided, for hero numbers. */
export function heroMetric(platform: KitPlatform): { key: string; value: number } | null {
  if (!platform.analytics) return null;
  for (const key of PLATFORMS[platform.key].primaryMetrics) {
    const value = metricValue(platform.analytics, key);
    if (value !== null) return { key, value };
  }
  return platform.analytics.metrics[0] ?? null;
}

/** Sum of follower counts across platforms that report them (audiences may overlap). */
export function combinedFollowers(model: KitModel): { total: number; platforms: number } | null {
  let total = 0;
  let platforms = 0;
  for (const p of model.platforms) {
    const v = metricValue(p.analytics, "followers");
    if (v !== null) {
      total += v;
      platforms += 1;
    }
  }
  return platforms > 0 ? { total, platforms } : null;
}

export interface CampaignTotals {
  views: number | null;
  engagements: number | null;
  /** Engagements ÷ views across posts that report both, or the mean of stated rates. */
  engagementRate: number | null;
  rateIsComputed: boolean;
}

export function campaignTotals(posts: KitPost[]): CampaignTotals {
  let views = 0;
  let engagements = 0;
  let hasViews = false;
  let hasEngagements = false;
  let viewsWithEngagement = 0;
  let engagementsWithViews = 0;
  const statedRates: number[] = [];

  for (const p of posts) {
    const e = [p.likes, p.comments, p.shares, p.saves].reduce<number | null>(
      (sum, v) => (v === null ? sum : (sum ?? 0) + v),
      null,
    );
    if (p.views !== null) {
      views += p.views;
      hasViews = true;
    }
    if (e !== null) {
      engagements += e;
      hasEngagements = true;
    }
    if (p.views !== null && p.views > 0 && e !== null) {
      viewsWithEngagement += p.views;
      engagementsWithViews += e;
    }
    if (p.engagementRate !== null) statedRates.push(p.engagementRate);
  }

  let engagementRate: number | null = null;
  let rateIsComputed = false;
  if (statedRates.length > 0) {
    engagementRate = statedRates.reduce((a, b) => a + b, 0) / statedRates.length;
  } else if (viewsWithEngagement > 0) {
    engagementRate = (engagementsWithViews / viewsWithEngagement) * 100;
    rateIsComputed = true;
  }

  return {
    views: hasViews ? views : null,
    engagements: hasEngagements ? engagements : null,
    engagementRate,
    rateIsComputed,
  };
}

export interface BrandSummary {
  name: string;
  domain: string | null;
  websiteUrl: string | null;
  logo: KitImage | null;
  collaborations: number;
  platforms: PlatformKey[];
  latest: string | null;
}

/** Unique brands in the order of their most recent collaboration. */
export function brandRoster(collaborations: KitCollaboration[]): BrandSummary[] {
  const byName = new Map<string, BrandSummary>();
  for (const c of collaborations) {
    const key = c.brand.name.toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, {
        name: c.brand.name,
        domain: c.brand.domain,
        websiteUrl: c.brand.websiteUrl,
        logo: c.brand.logo,
        collaborations: 1,
        platforms: [c.platform],
        latest: c.campaignDate,
      });
    } else {
      existing.collaborations += 1;
      existing.logo ??= c.brand.logo;
      existing.domain ??= c.brand.domain;
      existing.websiteUrl ??= c.brand.websiteUrl;
      if (!existing.platforms.includes(c.platform)) existing.platforms.push(c.platform);
      if (c.campaignDate && (!existing.latest || c.campaignDate > existing.latest)) existing.latest = c.campaignDate;
    }
  }
  return [...byName.values()].sort((a, b) => (b.latest ?? "").localeCompare(a.latest ?? ""));
}

/** Collaborations newest first; undated ones keep their order at the end. */
export function sortedCollaborations(collaborations: KitCollaboration[]): KitCollaboration[] {
  return collaborations
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      if (a.c.campaignDate && b.c.campaignDate) return b.c.campaignDate.localeCompare(a.c.campaignDate) || a.i - b.i;
      if (a.c.campaignDate) return -1;
      if (b.c.campaignDate) return 1;
      return a.i - b.i;
    })
    .map(({ c }) => c);
}

export function platformOf(model: KitModel, key: PlatformKey): KitPlatform | undefined {
  return model.platforms.find((p) => p.key === key);
}

export function hasAnyAnalytics(model: KitModel): boolean {
  return model.platforms.some((p) => p.analytics && (p.analytics.metrics.length > 0 || Object.keys(p.analytics.demographics).length > 0));
}

export function visibleRateCards(model: KitModel, only?: PlatformKey): { platform: PlatformKey; card: KitRateCard }[] {
  if (!model.pricing.show) return [];
  return model.platforms
    .filter((p) => (only ? p.key === only : true))
    .flatMap((p) => (p.rateCard && p.rateCard.items.length > 0 ? [{ platform: p.key, card: p.rateCard }] : []));
}

/**
 * X only deep-links a DM by numeric account id, which we don't collect, so the
 * "Message on X" action opens the profile, where the Message button lives.
 */
export function xMessageUrl(handle: string): string {
  return `https://x.com/${encodeURIComponent(handle)}`;
}
