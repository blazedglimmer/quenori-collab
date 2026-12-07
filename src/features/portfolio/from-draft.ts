// Builds the preview model from the in-progress draft (browser side). Mirrors
// the server's mapping so the preview matches the published kit.

import { hasAnalyticsContent, type Draft } from "@/features/draft/types";
import { cleanLine, cleanText } from "@/features/draft/validate";
import { parseHandle } from "@/features/platforms/handles";
import { deliverableLabel, formatLabel, getMetric, PLATFORMS, supportsDimension } from "@/features/platforms/registry";
import { DEMOGRAPHIC_DIMENSIONS, type DemographicDimension } from "@/features/platforms/types";
import { isCurrency, toMinorUnits } from "@/lib/currency";
import { normalizeUrl, websiteDomain } from "@/lib/urls";
import { normalizeUsername } from "@/lib/usernames";
import { resolveAppearance } from "./appearance";
import { xMessageUrl, type KitAnalytics, type KitModel, type KitPlatform, type KitSegment } from "./model";

export function kitFromDraft(draft: Draft): KitModel {
  const xAccount = draft.platforms.includes("x") ? parseHandle("x", draft.accounts.x?.handle ?? "") : null;

  const platforms: KitPlatform[] = draft.platforms.map((key) => {
    const account = draft.accounts[key];
    const handle = parseHandle(key, account?.handle ?? "");
    return {
      key,
      handle: handle.ok ? handle.handle : cleanLine(account?.handle ?? "").replace(/^@+/, ""),
      profileUrl: handle.ok ? handle.profileUrl : "",
      intro: cleanText(account?.intro ?? "") || null,
      analytics: analyticsFromDraft(draft, key),
      rateCard: rateCardFromDraft(draft, key),
    };
  });

  return {
    username: normalizeUsername(draft.profile.username),
    isDemo: false,
    isPreview: true,
    appearance: resolveAppearance(draft.appearance),
    profile: {
      displayName: cleanLine(draft.profile.displayName),
      headline: cleanLine(draft.profile.headline) || null,
      bio: cleanText(draft.profile.bio) || null,
      location: cleanLine(draft.profile.location) || null,
      categories: draft.profile.categories.map(cleanLine).filter(Boolean),
      languages: draft.profile.languages.map(cleanLine).filter(Boolean),
      avatar: draft.profile.avatar,
      contactEmail: cleanLine(draft.profile.contactEmail) || null,
      websiteUrl: normalizeUrl(draft.profile.websiteUrl),
      xDmUrl: draft.profile.xDmEnabled && xAccount?.ok ? xMessageUrl(xAccount.handle) : null,
    },
    platforms,
    collaborations: draft.collaborations
      .filter((c) => cleanLine(c.brandName))
      .map((c) => ({
        id: c.id,
        brand: {
          name: cleanLine(c.brandName),
          websiteUrl: normalizeUrl(c.brandWebsite),
          domain: websiteDomain(c.brandWebsite),
          logo: c.brandLogo,
        },
        platform: c.platform,
        formatLabel: formatLabel(c.platform, c.format),
        disclosure: c.disclosure,
        title: cleanLine(c.title) || null,
        description: cleanText(c.description) || null,
        campaignDate: /^\d{4}-\d{2}$/.test(c.campaignMonth) ? `${c.campaignMonth}-01` : null,
        fee:
          c.feePublic && c.feeAmount !== null && isCurrency(c.feeCurrency)
            ? { amountMinor: toMinorUnits(c.feeAmount, c.feeCurrency), currency: c.feeCurrency }
            : null,
        posts: c.posts
          .filter((p) => cleanLine(p.url))
          .map((p) => ({
            url: p.url.trim(),
            label: cleanLine(p.label) || null,
            views: p.views,
            likes: p.likes,
            comments: p.comments,
            shares: p.shares,
            saves: p.saves,
            engagementRate: p.engagementRate,
            media: p.media,
            removed: p.removed,
          })),
      })),
    pricing: { show: draft.pricing.enabled, note: cleanText(draft.pricing.note) || null },
    publishedAt: null,
    updatedAt: draft.updatedAt,
  };
}

function analyticsFromDraft(draft: Draft, key: Draft["platforms"][number]): KitAnalytics | null {
  const a = draft.analytics[key];
  if (!a || !hasAnalyticsContent(a)) return null;
  const def = PLATFORMS[key];

  const metrics = def.metrics.flatMap((m) => {
    const v = a.metrics[m.key]?.value;
    return v !== null && v !== undefined && Number.isFinite(v) && getMetric(key, m.key) ? [{ key: m.key, value: v }] : [];
  });

  const demographics: Partial<Record<DemographicDimension, KitSegment[]>> = {};
  for (const dimension of DEMOGRAPHIC_DIMENSIONS) {
    if (!supportsDimension(key, dimension)) continue;
    const rows = (a.demographics[dimension] ?? [])
      .filter((r) => cleanLine(r.label) && r.share !== null && r.share >= 0)
      .map((r) => ({ label: cleanLine(r.label), code: r.code, share: r.share as number }));
    if (rows.length) demographics[dimension] = rows;
  }

  return {
    trust: a.evidence.length > 0 ? "SCREENSHOT_SUPPORTED" : "SELF_REPORTED",
    periodLabel: cleanLine(a.periodLabel) || null,
    periodStart: a.periodStart || null,
    periodEnd: a.periodEnd || null,
    confirmedAt: a.confirmedAt,
    metrics,
    demographics,
    publicEvidence: a.evidence
      .filter((e) => e.isPublic)
      .map((e) => ({ url: e.url, width: e.width, height: e.height, context: e.sourceContext })),
    evidenceCount: a.evidence.length,
  };
}

function rateCardFromDraft(draft: Draft, key: Draft["platforms"][number]): KitPlatform["rateCard"] {
  const card = draft.pricing.cards[key];
  if (!draft.pricing.enabled || !card || card.visibility === "HIDDEN" || !isCurrency(card.currency)) return null;
  const currency = card.currency;
  const items = card.items
    .filter((i) => i.isPublic && (i.deliverable !== "custom" || cleanLine(i.customLabel)))
    .map((i) => ({
      label: deliverableLabel(key, i.deliverable, i.customLabel),
      description: cleanText(i.description) || null,
      amountMinor: card.visibility === "PUBLIC" && i.amount !== null && i.amount > 0 ? toMinorUnits(i.amount, currency) : null,
      quantity: Math.max(1, Math.round(i.quantity || 1)),
      discountPercent: i.discountPercent && i.discountPercent > 0 ? i.discountPercent : null,
      availability: i.availability,
    }));
  if (items.length === 0) return null;
  return { visibility: card.visibility, currency, items };
}
