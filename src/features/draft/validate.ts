// Validates and normalises a draft. The same function runs in the browser (to
// show the creator what to fix) and on the server (authoritatively, before
// anything is stored). The server never trusts the client's own checks.

import { z } from "zod";
import { resolveAppearance, type Appearance } from "@/features/portfolio/appearance";
import { parseHandle, validatePostUrl } from "@/features/platforms/handles";
import { getMetric, isPlatformKey, PLATFORMS, supportsDimension } from "@/features/platforms/registry";
import {
  DEMOGRAPHIC_DIMENSIONS,
  PLATFORM_KEYS,
  type DemographicDimension,
  type MetricUnit,
  type PlatformKey,
} from "@/features/platforms/types";
import { isCurrency, toMinorUnits, type CurrencyCode } from "@/lib/currency";
import { normalizeUrl, websiteDomain } from "@/lib/urls";
import { validateUsername } from "@/lib/usernames";
import {
  DISCLOSURE_KEYS,
  DRAFT_VERSION,
  hasAnalyticsContent,
  LIMITS,
  type Draft,
  type DisclosureKey,
  type MetricSource,
} from "./types";

// ─── Structure (untrusted JSON → typed draft) ────────────────────────────────

const text = (max = 4000) => z.string().max(max);
const optNumber = z.number().finite().nullable();
const assetId = z.string().regex(/^[a-z0-9]{20,40}$/i, "Invalid asset");
const isoish = z.string().max(40);
const metricSource = z.enum(["MANUAL", "OCR", "AI_VISION"]);

const imageSchema = z.object({
  assetId,
  url: text(200),
  width: z.number().int().min(0).max(20_000),
  height: z.number().int().min(0).max(20_000),
});

const metricSchema = z.object({
  value: optNumber,
  source: metricSource,
  confidence: z.number().min(0).max(1).nullable(),
  edited: z.boolean(),
  evidence: text(500).nullable().optional().default(null),
});

const segmentSchema = z.object({
  id: text(64),
  label: text(200),
  code: z.string().max(8).nullable(),
  share: optNumber,
});

const evidenceSchema = imageSchema.extend({
  fileName: text(260),
  isPublic: z.boolean(),
  sourceContext: text(400).nullable(),
  method: metricSource,
  extractedAt: isoish.nullable(),
  confidence: z.number().min(0).max(1).nullable(),
  fieldsFound: z.number().int().min(0).max(1000),
});

const analyticsSchema = z.object({
  periodLabel: text(200),
  periodStart: text(10),
  periodEnd: text(10),
  metrics: z.record(text(64), metricSchema),
  demographics: z.partialRecord(z.enum(DEMOGRAPHIC_DIMENSIONS), z.array(segmentSchema).max(60)),
  evidence: z.array(evidenceSchema).max(30),
  confirmed: z.boolean(),
  confirmedAt: isoish.nullable(),
});

const postSchema = z.object({
  id: text(64),
  url: text(2100),
  label: text(400),
  views: optNumber,
  likes: optNumber,
  comments: optNumber,
  shares: optNumber,
  saves: optNumber,
  engagementRate: optNumber,
  media: imageSchema.nullable(),
  removed: z.boolean(),
});

const collaborationSchema = z.object({
  id: text(64),
  brandName: text(300),
  brandWebsite: text(2100),
  brandLogo: imageSchema.nullable(),
  platform: z.enum(PLATFORM_KEYS),
  format: text(48),
  disclosure: z.enum(DISCLOSURE_KEYS as [DisclosureKey, ...DisclosureKey[]]),
  title: text(400),
  description: text(4000),
  campaignMonth: text(10),
  feeAmount: optNumber,
  feeCurrency: text(3),
  feePublic: z.boolean(),
  posts: z.array(postSchema).max(30),
});

const rateItemSchema = z.object({
  id: text(64),
  deliverable: text(48),
  customLabel: text(200),
  description: text(1000),
  amount: optNumber,
  quantity: z.number().int().min(0).max(1000),
  discountPercent: optNumber,
  availability: z.enum(["AVAILABLE", "LIMITED", "UNAVAILABLE"]),
  isPublic: z.boolean(),
});

const rateCardSchema = z.object({
  visibility: z.enum(["PUBLIC", "ON_REQUEST", "HIDDEN"]),
  currency: text(3),
  items: z.array(rateItemSchema).max(60),
});

export const draftSchema = z.object({
  version: z.literal(DRAFT_VERSION),
  platforms: z.array(z.enum(PLATFORM_KEYS)).max(PLATFORM_KEYS.length),
  accounts: z.partialRecord(z.enum(PLATFORM_KEYS), z.object({ handle: text(400), intro: text(3000) })),
  profile: z.object({
    displayName: text(400),
    username: text(100),
    headline: text(600),
    bio: text(5000),
    location: text(400),
    categories: z.array(text(100)).max(30),
    languages: z.array(text(100)).max(30),
    avatar: imageSchema.nullable(),
    contactEmail: text(400),
    websiteUrl: text(2100),
    xDmEnabled: z.boolean(),
  }),
  analytics: z.partialRecord(z.enum(PLATFORM_KEYS), analyticsSchema),
  collaborations: z.array(collaborationSchema).max(80),
  pricing: z.object({
    enabled: z.boolean(),
    note: text(1500),
    cards: z.partialRecord(z.enum(PLATFORM_KEYS), rateCardSchema),
  }),
  appearance: z.object({ theme: text(32), accent: text(32), headlineFont: text(32) }),
  updatedAt: isoish,
});

/** Parses persisted or submitted JSON into a Draft, or null when it doesn't fit. */
export function parseDraft(input: unknown): Draft | null {
  const result = draftSchema.safeParse(input);
  if (!result.success) return null;
  const draft = result.data as unknown as Draft;
  draft.appearance = resolveAppearance(draft.appearance);
  return draft;
}

// ─── Normalised output ───────────────────────────────────────────────────────

export type DraftStepKey =
  | "platforms"
  | "profile"
  | "screenshots"
  | "analytics"
  | "collaborations"
  | "pricing"
  | "appearance"
  | "preview"
  | "publish";

export interface DraftIssue {
  step: DraftStepKey;
  /** Dotted path into the draft, for focusing the right field. */
  path: string;
  message: string;
  platform?: PlatformKey;
}

export type AssetKind = "AVATAR" | "SCREENSHOT" | "BRAND_LOGO" | "CAMPAIGN_MEDIA";

export interface AssetRef {
  assetId: string;
  kind: AssetKind;
  /** Whether the image appears on the public kit. */
  isPublic: boolean;
}

export interface NormalizedMetric {
  key: string;
  value: number;
  unit: MetricUnit;
  source: MetricSource;
  confidence: number | null;
  edited: boolean;
}

export interface NormalizedSegment {
  dimension: DemographicDimension;
  label: string;
  code: string | null;
  share: number;
  sortOrder: number;
}

export interface NormalizedEvidence {
  assetId: string;
  isPublic: boolean;
  sourceContext: string | null;
  method: MetricSource;
  extractedAt: string | null;
  confidence: number | null;
}

export interface NormalizedSnapshot {
  periodLabel: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  confirmedAt: string;
  extractedAt: string | null;
  metrics: NormalizedMetric[];
  demographics: NormalizedSegment[];
  evidence: NormalizedEvidence[];
}

export interface NormalizedRateItem {
  deliverable: string;
  customLabel: string | null;
  description: string | null;
  amountMinor: number | null;
  quantity: number;
  discountPercent: number | null;
  availability: "AVAILABLE" | "LIMITED" | "UNAVAILABLE";
  isPublic: boolean;
  sortOrder: number;
}

export interface NormalizedPlatform {
  platform: PlatformKey;
  handle: string;
  handleNormalized: string;
  profileUrl: string;
  intro: string | null;
  sortOrder: number;
  pricingVisibility: "PUBLIC" | "ON_REQUEST" | "HIDDEN";
  snapshot: NormalizedSnapshot | null;
  rateCard: { currency: CurrencyCode; items: NormalizedRateItem[] } | null;
}

export interface NormalizedPost {
  url: string;
  label: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  engagementRate: number | null;
  mediaAssetId: string | null;
  removed: boolean;
  sortOrder: number;
}

export interface NormalizedCollaboration {
  brand: {
    name: string;
    normalizedName: string;
    websiteUrl: string | null;
    domain: string | null;
    logoAssetId: string | null;
  };
  platform: PlatformKey;
  format: string;
  disclosure: DisclosureKey;
  title: string | null;
  description: string | null;
  campaignDate: string | null;
  fee: { amountMinor: number; currency: CurrencyCode; isPublic: boolean } | null;
  sortOrder: number;
  posts: NormalizedPost[];
}

export interface NormalizedKit {
  username: string;
  usernameKey: string;
  profile: {
    displayName: string;
    headline: string | null;
    bio: string | null;
    location: string | null;
    categories: string[];
    languages: string[];
    avatarAssetId: string | null;
    contactEmail: string | null;
    websiteUrl: string | null;
    xDmEnabled: boolean;
    showPricing: boolean;
    pricingNote: string | null;
  };
  appearance: Appearance;
  platforms: NormalizedPlatform[];
  collaborations: NormalizedCollaboration[];
  assets: AssetRef[];
}

export type NormalizeResult = { ok: true; kit: NormalizedKit } | { ok: false; issues: DraftIssue[] };

// ─── Helpers ─────────────────────────────────────────────────────────────────

// C0 controls (except tab/newline), DEL, and bidi overrides that can spoof text.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

export function cleanLine(input: string): string {
  return input.normalize("NFC").replace(UNSAFE_CHARS, "").replace(/\s+/g, " ").trim();
}

export function cleanText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(UNSAFE_CHARS, "")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeBrandName(name: string): string {
  return cleanLine(name)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, LIMITS.brandName);
}

const EMAIL = z.email();

export function isValidEmail(input: string): boolean {
  return input.length <= 254 && EMAIL.safeParse(input).success;
}

function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  const year = d.getUTCFullYear();
  return year >= 2000 && year <= 2100 && d.toISOString().startsWith(s);
}

function todayIso(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function normalizeMetricValue(unit: MetricUnit, value: number): number | string {
  if (!Number.isFinite(value) || value < 0) return "must be zero or more";
  switch (unit) {
    case "count":
      if (value > LIMITS.maxCount) return "is too large";
      return Math.round(value);
    case "percent":
      if (value > 100) return "can't be more than 100%";
      return round(value, 2);
    case "seconds":
      if (value > LIMITS.maxSeconds) return "is too long";
      return round(value, 1);
  }
}

function countOrNull(value: number | null): number | null | "invalid" {
  if (value === null) return null;
  if (!Number.isFinite(value) || value < 0 || value > LIMITS.maxCount) return "invalid";
  return Math.round(value);
}

function dedupeList(values: string[], max: number, maxLength: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const v = cleanLine(raw).slice(0, maxLength);
    const k = v.toLowerCase();
    if (!v || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

// ─── Normalisation ───────────────────────────────────────────────────────────

export function normalizeDraft(draft: Draft): NormalizeResult {
  const issues: DraftIssue[] = [];
  const assets: AssetRef[] = [];
  const issue = (step: DraftStepKey, path: string, message: string, platform?: PlatformKey) =>
    issues.push({ step, path, message, platform });

  // Platforms
  const platforms = [...new Set(draft.platforms)].filter(isPlatformKey);
  if (platforms.length === 0) issue("platforms", "platforms", "Choose at least one platform.");

  // Profile
  const p = draft.profile;
  const displayName = cleanLine(p.displayName);
  if (!displayName) issue("profile", "profile.displayName", "Add your name as brands should see it.");
  else if (displayName.length > LIMITS.displayName) issue("profile", "profile.displayName", "Your name is too long.");

  const username = validateUsername(p.username);
  if (!username.ok) issue("profile", "profile.username", username.error);

  const headline = cleanLine(p.headline);
  if (headline.length > LIMITS.headline) issue("profile", "profile.headline", `Keep your headline under ${LIMITS.headline} characters.`);
  const bio = cleanText(p.bio);
  if (bio.length > LIMITS.bio) issue("profile", "profile.bio", `Keep your bio under ${LIMITS.bio} characters.`);
  const location = cleanLine(p.location);
  if (location.length > LIMITS.location) issue("profile", "profile.location", "Location is too long.");

  const contactEmail = cleanLine(p.contactEmail).toLowerCase();
  if (contactEmail && !isValidEmail(contactEmail)) issue("profile", "profile.contactEmail", "Enter a valid business email.");

  let websiteUrl: string | null = null;
  if (cleanLine(p.websiteUrl)) {
    websiteUrl = normalizeUrl(cleanLine(p.websiteUrl));
    if (!websiteUrl) issue("profile", "profile.websiteUrl", "Enter a full website address, like https://you.com");
  }

  if (p.avatar) assets.push({ assetId: p.avatar.assetId, kind: "AVATAR", isPublic: true });

  // Platform accounts, analytics and pricing
  const normalizedPlatforms: NormalizedPlatform[] = [];
  platforms.forEach((platform, index) => {
    const def = PLATFORMS[platform];
    const account = draft.accounts[platform];
    const handle = parseHandle(platform, account?.handle ?? "");
    if (!handle.ok) issue("profile", `accounts.${platform}.handle`, handle.error, platform);

    const intro = cleanText(account?.intro ?? "");
    if (intro.length > LIMITS.intro) issue("profile", `accounts.${platform}.intro`, `Keep your ${def.name} intro under ${LIMITS.intro} characters.`, platform);

    const snapshot = normalizeAnalytics(platform, draft.analytics[platform], issue, assets);
    const pricing = normalizePricing(platform, draft, issue);

    normalizedPlatforms.push({
      platform,
      handle: handle.ok ? handle.handle : "",
      handleNormalized: handle.ok ? handle.normalized : "",
      profileUrl: handle.ok ? handle.profileUrl : "",
      intro: intro || null,
      sortOrder: index,
      pricingVisibility: pricing.visibility,
      snapshot,
      rateCard: pricing.card,
    });
  });

  // Collaborations
  const collaborations: NormalizedCollaboration[] = [];
  if (draft.collaborations.length > LIMITS.collaborations) {
    issue("collaborations", "collaborations", `You can list up to ${LIMITS.collaborations} collaborations.`);
  }
  draft.collaborations.slice(0, LIMITS.collaborations).forEach((c, index) => {
    const n = normalizeCollaboration(c, index, issue, assets);
    if (n) collaborations.push(n);
  });

  const anyRates = normalizedPlatforms.some((np) => np.rateCard && np.pricingVisibility !== "HIDDEN");
  const pricingNote = cleanText(draft.pricing.note);
  if (pricingNote.length > LIMITS.pricingNote) issue("pricing", "pricing.note", `Keep the note under ${LIMITS.pricingNote} characters.`);

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    kit: {
      username: username.ok ? username.username : "",
      usernameKey: username.ok ? username.key : "",
      profile: {
        displayName,
        headline: headline || null,
        bio: bio || null,
        location: location || null,
        categories: dedupeList(p.categories, LIMITS.categories, LIMITS.categoryLength),
        languages: dedupeList(p.languages, LIMITS.languages, LIMITS.categoryLength),
        avatarAssetId: p.avatar?.assetId ?? null,
        contactEmail: contactEmail || null,
        websiteUrl,
        xDmEnabled: p.xDmEnabled && platforms.includes("x"),
        showPricing: draft.pricing.enabled && anyRates,
        pricingNote: pricingNote || null,
      },
      appearance: resolveAppearance(draft.appearance),
      platforms: normalizedPlatforms,
      collaborations,
      assets: dedupeAssets(assets),
    },
  };
}

type IssueFn = (step: DraftStepKey, path: string, message: string, platform?: PlatformKey) => void;

function normalizeAnalytics(
  platform: PlatformKey,
  a: Draft["analytics"][PlatformKey],
  issue: IssueFn,
  assets: AssetRef[],
): NormalizedSnapshot | null {
  const def = PLATFORMS[platform];
  if (!a) return null;

  // Evidence is kept even without numbers only if there is content to support.
  if (!hasAnalyticsContent(a)) return null;
  const base = `analytics.${platform}`;

  if (!a.confirmed) {
    issue("analytics", `${base}.confirmed`, `Confirm that your ${def.name} numbers are accurate.`, platform);
  }

  const metrics: NormalizedMetric[] = [];
  for (const [key, m] of Object.entries(a.metrics)) {
    if (m.value === null) continue;
    const metricDef = getMetric(platform, key);
    if (!metricDef) continue; // unknown keys (old drafts, tampering) are ignored
    const value = normalizeMetricValue(metricDef.unit, m.value);
    if (typeof value === "string") {
      issue("analytics", `${base}.metrics.${key}`, `${def.name} ${metricDef.label.toLowerCase()} ${value}.`, platform);
      continue;
    }
    metrics.push({
      key,
      value,
      unit: metricDef.unit,
      source: m.source,
      confidence: m.confidence === null ? null : round(m.confidence, 3),
      edited: m.edited,
    });
  }
  // Keep registry order so pages render consistently.
  metrics.sort((x, y) => def.metrics.findIndex((d) => d.key === x.key) - def.metrics.findIndex((d) => d.key === y.key));

  const demographics: NormalizedSegment[] = [];
  for (const dimension of DEMOGRAPHIC_DIMENSIONS) {
    const rows = a.demographics[dimension];
    if (!rows || rows.length === 0) continue;
    if (!supportsDimension(platform, dimension)) continue;
    const filled = rows.filter((r) => cleanLine(r.label) || r.share !== null);
    if (filled.length > LIMITS.segmentsPerDimension) {
      issue("analytics", `${base}.demographics.${dimension}`, `Keep ${dimension.replace("_", " ")} to ${LIMITS.segmentsPerDimension} rows.`, platform);
      continue;
    }
    let total = 0;
    filled.forEach((r, i) => {
      const label = cleanLine(r.label).slice(0, LIMITS.segmentLabel);
      if (!label) {
        issue("analytics", `${base}.demographics.${dimension}.${r.id}`, "Add a label or remove the empty row.", platform);
        return;
      }
      if (r.share === null || !Number.isFinite(r.share) || r.share < 0 || r.share > 100) {
        issue("analytics", `${base}.demographics.${dimension}.${r.id}`, `Add a percentage between 0 and 100 for “${label}”.`, platform);
        return;
      }
      total += r.share;
      const code = r.code && /^[A-Z]{2}$/.test(r.code) ? r.code : null;
      demographics.push({ dimension, label, code, share: round(r.share, 2), sortOrder: i });
    });
    if (total > 100.5) {
      issue(
        "analytics",
        `${base}.demographics.${dimension}`,
        `Your ${dimension.replace("_", " ")} shares add up to ${round(total, 1)}%. They should total 100% or less.`,
        platform,
      );
    }
  }

  let periodStart: string | null = null;
  let periodEnd: string | null = null;
  if (a.periodStart) {
    if (isIsoDate(a.periodStart)) periodStart = a.periodStart;
    else issue("analytics", `${base}.periodStart`, "Enter a valid start date.", platform);
  }
  if (a.periodEnd) {
    if (isIsoDate(a.periodEnd)) periodEnd = a.periodEnd;
    else issue("analytics", `${base}.periodEnd`, "Enter a valid end date.", platform);
  }
  if (periodStart && periodEnd && periodStart > periodEnd) {
    issue("analytics", `${base}.periodEnd`, "The period ends before it starts.", platform);
  }
  if (periodEnd && periodEnd > todayIso(1)) {
    issue("analytics", `${base}.periodEnd`, "The reporting period can't end in the future.", platform);
  }
  const periodLabel = cleanLine(a.periodLabel).slice(0, LIMITS.periodLabel);

  if (a.evidence.length > LIMITS.evidencePerPlatform) {
    issue("screenshots", `${base}.evidence`, `Attach up to ${LIMITS.evidencePerPlatform} screenshots per platform.`, platform);
  }
  const evidence: NormalizedEvidence[] = a.evidence.slice(0, LIMITS.evidencePerPlatform).map((e) => {
    assets.push({ assetId: e.assetId, kind: "SCREENSHOT", isPublic: e.isPublic });
    return {
      assetId: e.assetId,
      isPublic: e.isPublic,
      sourceContext: e.sourceContext ? cleanLine(e.sourceContext).slice(0, LIMITS.sourceContext) || null : null,
      method: e.method,
      extractedAt: e.extractedAt && !Number.isNaN(Date.parse(e.extractedAt)) ? new Date(e.extractedAt).toISOString() : null,
      confidence: e.confidence === null ? null : round(e.confidence, 3),
    };
  });

  const extractedTimes = evidence.map((e) => e.extractedAt).filter((t): t is string => Boolean(t));
  return {
    periodLabel: periodLabel || null,
    periodStart,
    periodEnd,
    // The server stamps confirmation time itself; this value is only a hint for previews.
    confirmedAt: a.confirmedAt && !Number.isNaN(Date.parse(a.confirmedAt)) ? new Date(a.confirmedAt).toISOString() : new Date().toISOString(),
    extractedAt: extractedTimes.length ? extractedTimes.sort().at(-1)! : null,
    metrics,
    demographics,
    evidence,
  };
}

function normalizePricing(
  platform: PlatformKey,
  draft: Draft,
  issue: IssueFn,
): { visibility: NormalizedPlatform["pricingVisibility"]; card: NormalizedPlatform["rateCard"] } {
  const def = PLATFORMS[platform];
  const card = draft.pricing.cards[platform];
  if (!card || card.items.length === 0) return { visibility: "HIDDEN", card: null };

  // With pricing switched off, keep valid rows silently so they can be shown later,
  // but never block publishing on hidden data.
  const strict = draft.pricing.enabled && card.visibility !== "HIDDEN";
  const report: IssueFn = strict ? issue : () => {};
  const base = `pricing.cards.${platform}`;

  if (!isCurrency(card.currency)) {
    report("pricing", `${base}.currency`, `Choose the currency for your ${def.name} rates.`, platform);
    return { visibility: "HIDDEN", card: null };
  }
  const currency = card.currency;

  if (card.items.length > LIMITS.rateItemsPerPlatform) {
    report("pricing", `${base}.items`, `List up to ${LIMITS.rateItemsPerPlatform} rates per platform.`, platform);
  }

  const items: NormalizedRateItem[] = [];
  card.items.slice(0, LIMITS.rateItemsPerPlatform).forEach((item, index) => {
    const path = `${base}.items.${item.id}`;
    const isCustom = item.deliverable === "custom";
    const known = def.deliverables.some((d) => d.key === item.deliverable);
    const customLabel = cleanLine(item.customLabel).slice(0, LIMITS.customDeliverable);
    if (!isCustom && !known) {
      report("pricing", path, "Choose a deliverable.", platform);
      return;
    }
    if (isCustom && !customLabel) {
      report("pricing", path, "Name your custom deliverable.", platform);
      return;
    }
    let amountMinor: number | null = null;
    if (item.amount !== null) {
      if (!Number.isFinite(item.amount) || item.amount <= 0 || item.amount > LIMITS.maxMoneyMajor) {
        report("pricing", path, "Enter a price greater than zero.", platform);
        return;
      }
      amountMinor = toMinorUnits(item.amount, currency);
    } else if (card.visibility === "PUBLIC") {
      report("pricing", path, "Add a price, or switch this platform to “On request”.", platform);
      return;
    }
    const quantity = Math.min(Math.max(Math.round(item.quantity || 1), 1), 50);
    let discountPercent: number | null = null;
    if (item.discountPercent !== null) {
      if (!Number.isFinite(item.discountPercent) || item.discountPercent < 0 || item.discountPercent > 90) {
        report("pricing", path, "Package discounts must be between 0 and 90%.", platform);
        return;
      }
      discountPercent = item.discountPercent > 0 ? round(item.discountPercent, 1) : null;
    }
    const description = cleanText(item.description).slice(0, LIMITS.rateDescription);
    items.push({
      deliverable: isCustom ? "custom" : item.deliverable,
      customLabel: isCustom ? customLabel : null,
      description: description || null,
      amountMinor,
      quantity,
      discountPercent,
      availability: item.availability,
      isPublic: item.isPublic,
      sortOrder: index,
    });
  });

  if (items.length === 0) return { visibility: "HIDDEN", card: null };
  return { visibility: card.visibility, card: { currency, items } };
}

function normalizeCollaboration(
  c: Draft["collaborations"][number],
  index: number,
  issue: IssueFn,
  assets: AssetRef[],
): NormalizedCollaboration | null {
  const base = `collaborations.${c.id}`;
  const def = PLATFORMS[c.platform];
  let valid = true;
  const fail = (field: string, message: string) => {
    valid = false;
    issue("collaborations", `${base}.${field}`, message);
  };

  const name = cleanLine(c.brandName);
  const label = name || `Collaboration ${index + 1}`;
  if (!name) fail("brandName", `${label}: add the brand's name.`);
  else if (name.length > LIMITS.brandName) fail("brandName", `${label}: the brand name is too long.`);

  let websiteUrl: string | null = null;
  if (cleanLine(c.brandWebsite)) {
    websiteUrl = normalizeUrl(cleanLine(c.brandWebsite));
    if (!websiteUrl) fail("brandWebsite", `${label}: enter the brand's full website address.`);
  }

  if (!def.formats.some((f) => f.key === c.format)) fail("format", `${label}: choose what you made.`);

  const title = cleanLine(c.title);
  if (title.length > LIMITS.collabTitle) fail("title", `${label}: the campaign title is too long.`);
  const description = cleanText(c.description);
  if (description.length > LIMITS.collabDescription) fail("description", `${label}: keep the description under ${LIMITS.collabDescription} characters.`);

  let campaignDate: string | null = null;
  if (c.campaignMonth) {
    const candidate = `${c.campaignMonth}-01`;
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(c.campaignMonth) && isIsoDate(candidate)) {
      if (candidate > todayIso(366)) fail("campaignMonth", `${label}: the date is too far in the future.`);
      else campaignDate = candidate;
    } else fail("campaignMonth", `${label}: enter a valid month.`);
  }

  let fee: NormalizedCollaboration["fee"] = null;
  if (c.feeAmount !== null) {
    if (!isCurrency(c.feeCurrency)) fail("feeCurrency", `${label}: choose the fee's currency.`);
    else if (!Number.isFinite(c.feeAmount) || c.feeAmount < 0 || c.feeAmount > LIMITS.maxMoneyMajor) {
      fail("feeAmount", `${label}: enter a valid fee.`);
    } else {
      fee = { amountMinor: toMinorUnits(c.feeAmount, c.feeCurrency), currency: c.feeCurrency, isPublic: c.feePublic };
    }
  }

  const posts: NormalizedPost[] = [];
  const nonEmpty = c.posts.filter(
    (post) =>
      cleanLine(post.url) ||
      post.media ||
      [post.views, post.likes, post.comments, post.shares, post.saves, post.engagementRate].some((v) => v !== null),
  );
  if (nonEmpty.length > LIMITS.postsPerCollaboration) {
    fail("posts", `${label}: link up to ${LIMITS.postsPerCollaboration} posts.`);
  }
  nonEmpty.slice(0, LIMITS.postsPerCollaboration).forEach((post, i) => {
    const pathBase = `posts.${post.id}`;
    const url = validatePostUrl(c.platform, cleanLine(post.url));
    if (!url.ok) {
      fail(`${pathBase}.url`, `${label}, post ${i + 1}: ${url.error}`);
      return;
    }
    const numbers = {
      views: countOrNull(post.views),
      likes: countOrNull(post.likes),
      comments: countOrNull(post.comments),
      shares: countOrNull(post.shares),
      saves: countOrNull(post.saves),
    };
    if (Object.values(numbers).includes("invalid")) {
      fail(`${pathBase}.numbers`, `${label}, post ${i + 1}: results must be whole numbers of zero or more.`);
      return;
    }
    let engagementRate: number | null = null;
    if (post.engagementRate !== null) {
      if (!Number.isFinite(post.engagementRate) || post.engagementRate < 0 || post.engagementRate > 100) {
        fail(`${pathBase}.engagementRate`, `${label}, post ${i + 1}: engagement rate must be between 0 and 100%.`);
        return;
      }
      engagementRate = round(post.engagementRate, 2);
    }
    if (post.media) assets.push({ assetId: post.media.assetId, kind: "CAMPAIGN_MEDIA", isPublic: true });
    posts.push({
      url: url.url,
      label: cleanLine(post.label).slice(0, LIMITS.postLabel) || null,
      views: numbers.views as number | null,
      likes: numbers.likes as number | null,
      comments: numbers.comments as number | null,
      shares: numbers.shares as number | null,
      saves: numbers.saves as number | null,
      engagementRate,
      mediaAssetId: post.media?.assetId ?? null,
      removed: post.removed,
      sortOrder: i,
    });
  });

  if (c.brandLogo) assets.push({ assetId: c.brandLogo.assetId, kind: "BRAND_LOGO", isPublic: true });
  if (!valid) return null;

  return {
    brand: {
      name,
      normalizedName: normalizeBrandName(name) || name.toLowerCase(),
      websiteUrl,
      domain: websiteDomain(websiteUrl),
      logoAssetId: c.brandLogo?.assetId ?? null,
    },
    platform: c.platform,
    format: c.format,
    disclosure: c.disclosure,
    title: title || null,
    description: description || null,
    campaignDate,
    fee,
    sortOrder: index,
    posts,
  };
}

/**
 * One entry per (asset, kind). An asset referenced under two different kinds
 * stays as two entries so the server's kind check rejects the mismatch.
 */
function dedupeAssets(refs: AssetRef[]): AssetRef[] {
  const byKey = new Map<string, AssetRef>();
  for (const ref of refs) {
    const key = `${ref.assetId}:${ref.kind}`;
    const existing = byKey.get(key);
    if (!existing) byKey.set(key, { ...ref });
    else existing.isPublic = existing.isPublic || ref.isPublic;
  }
  return [...byKey.values()];
}

/** Issues grouped by builder step, for step indicators. */
export function issuesByStep(issues: DraftIssue[]): Partial<Record<DraftStepKey, DraftIssue[]>> {
  const out: Partial<Record<DraftStepKey, DraftIssue[]>> = {};
  for (const i of issues) (out[i.step] ??= []).push(i);
  return out;
}
