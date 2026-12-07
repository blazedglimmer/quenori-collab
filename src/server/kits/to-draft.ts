import "server-only";
import {
  DRAFT_VERSION,
  emptyAnalytics,
  mediaUrl,
  type Draft,
  type DraftAnalytics,
  type DraftImage,
  type DraftRateCard,
  type MetricSource,
} from "@/features/draft/types";
import type { DemographicDimension } from "@/features/platforms/types";
import { resolveAppearance } from "@/features/portfolio/appearance";
import { fromMinorUnits, isCurrency } from "@/lib/currency";
import type { CreatorWithKit } from "./load";
import { DIMENSION_FROM_DB, isoDay, moneyNumber, PLATFORM_FROM_DB } from "./mappings";

function draftImage(asset: { id: string; width: number; height: number } | null): DraftImage | null {
  return asset ? { assetId: asset.id, url: mediaUrl(asset.id), width: asset.width, height: asset.height } : null;
}

function source(value: string): MetricSource {
  return value === "OCR" || value === "AI_VISION" ? value : "MANUAL";
}

function money(minor: bigint | null, currency: string | null): number | null {
  const n = moneyNumber(minor);
  return n === null || !currency || !isCurrency(currency) ? null : fromMinorUnits(n, currency);
}

/** Rebuilds an editable draft from the stored kit, for the studio editor. */
export function draftFromCreator(c: CreatorWithKit): Draft {
  const profile = c.profile;
  const draft: Draft = {
    version: DRAFT_VERSION,
    platforms: c.platformProfiles.map((p) => PLATFORM_FROM_DB[p.platform]),
    accounts: {},
    profile: {
      displayName: profile?.displayName ?? "",
      username: c.username,
      headline: profile?.headline ?? "",
      bio: profile?.bio ?? "",
      location: profile?.location ?? "",
      categories: profile?.categories ?? [],
      languages: profile?.languages ?? [],
      avatar: draftImage(profile?.avatar ?? null),
      contactEmail: profile?.contactEmail ?? "",
      websiteUrl: profile?.websiteUrl ?? "",
      xDmEnabled: profile?.xDmEnabled ?? false,
    },
    analytics: {},
    collaborations: [],
    pricing: { enabled: profile?.showPricing ?? false, note: profile?.pricingNote ?? "", cards: {} },
    appearance: resolveAppearance({ theme: profile?.theme, accent: profile?.accent, headlineFont: profile?.headlineFont }),
    updatedAt: (profile?.updatedAt ?? c.updatedAt).toISOString(),
  };

  for (const row of c.platformProfiles) {
    const key = PLATFORM_FROM_DB[row.platform];
    draft.accounts[key] = { handle: row.socialAccount.handle, intro: row.intro ?? "" };

    const s = row.snapshots[0];
    if (s && (s.metrics.length > 0 || s.demographics.length > 0)) {
      const analytics: DraftAnalytics = {
        ...emptyAnalytics(),
        periodLabel: s.periodLabel ?? "",
        periodStart: isoDay(s.periodStart) ?? "",
        periodEnd: isoDay(s.periodEnd) ?? "",
        confirmed: true,
        confirmedAt: s.confirmedAt.toISOString(),
      };
      for (const m of s.metrics) {
        analytics.metrics[m.key] = { value: m.value, source: source(m.source), confidence: m.confidence, edited: m.edited, evidence: null };
      }
      for (const d of s.demographics) {
        const dimension: DemographicDimension = DIMENSION_FROM_DB[d.dimension];
        (analytics.demographics[dimension] ??= []).push({ id: d.id, label: d.label, code: d.code, share: d.share });
      }
      analytics.evidence = s.evidence.map((e) => ({
        assetId: e.mediaAsset.id,
        url: mediaUrl(e.mediaAsset.id),
        width: e.mediaAsset.width,
        height: e.mediaAsset.height,
        fileName: e.sourceContext ?? "Analytics screenshot",
        isPublic: e.isPublic,
        sourceContext: e.sourceContext,
        method: source(e.extractionMethod),
        extractedAt: e.extractedAt?.toISOString() ?? null,
        confidence: e.confidence,
        fieldsFound: 0,
      }));
      draft.analytics[key] = analytics;
    }

    const pkg = row.pricingPackages[0];
    if (pkg && isCurrency(pkg.currency)) {
      const card: DraftRateCard = {
        visibility: row.pricingVisibility,
        currency: pkg.currency,
        items: pkg.items.map((i) => ({
          id: i.id,
          deliverable: i.deliverable,
          customLabel: i.customLabel ?? "",
          description: i.description ?? "",
          amount: money(i.amountMinor, pkg.currency),
          quantity: i.quantity,
          discountPercent: i.discountPercent,
          availability: i.availability,
          isPublic: i.isPublic,
        })),
      };
      draft.pricing.cards[key] = card;
    }
  }

  draft.collaborations = c.collaborations.map((col) => ({
    id: col.id,
    brandName: col.brand.name,
    brandWebsite: col.brand.websiteUrl ?? "",
    brandLogo: draftImage(col.brand.logo),
    platform: PLATFORM_FROM_DB[col.platform],
    format: col.format,
    disclosure: col.disclosure,
    title: col.title ?? "",
    description: col.description ?? "",
    campaignMonth: isoDay(col.campaignDate)?.slice(0, 7) ?? "",
    feeAmount: money(col.feeAmountMinor, col.feeCurrency),
    feeCurrency: col.feeCurrency ?? "",
    feePublic: col.feeIsPublic,
    posts: col.posts.map((p) => ({
      id: p.id,
      url: p.url,
      label: p.label ?? "",
      views: moneyNumber(p.views),
      likes: moneyNumber(p.likes),
      comments: moneyNumber(p.comments),
      shares: moneyNumber(p.shares),
      saves: moneyNumber(p.saves),
      engagementRate: p.engagementRate,
      media: draftImage(p.media),
      removed: p.availability === "UNAVAILABLE",
    })),
  }));

  return draft;
}
