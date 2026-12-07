// The guest draft: everything a creator enters before publishing. It lives in
// the browser (localStorage) and is validated and normalised on the server
// (see validate.ts) before anything is written to the database.

import { DEFAULT_APPEARANCE, type Appearance } from "@/features/portfolio/appearance";
import type { DemographicDimension, PlatformKey } from "@/features/platforms/types";

export const DRAFT_VERSION = 1;

export const DISCLOSURES = {
  SPONSORED: { label: "Paid partnership", short: "Paid" },
  GIFTED: { label: "Gifted", short: "Gifted" },
  AFFILIATE: { label: "Affiliate", short: "Affiliate" },
  ORGANIC: { label: "Organic mention", short: "Organic" },
  OTHER: { label: "Other", short: "Other" },
} as const;
export type DisclosureKey = keyof typeof DISCLOSURES;
export const DISCLOSURE_KEYS = Object.keys(DISCLOSURES) as DisclosureKey[];

export const AVAILABILITY = {
  AVAILABLE: "Available",
  LIMITED: "Limited availability",
  UNAVAILABLE: "Not available right now",
} as const;
export type AvailabilityKey = keyof typeof AVAILABILITY;

export const PRICING_VISIBILITY = {
  PUBLIC: { label: "Show prices", description: "Brands see your rates on your kit." },
  ON_REQUEST: { label: "On request", description: "List deliverables; brands ask you for rates." },
  HIDDEN: { label: "Hide", description: "Nothing about pricing is shown for this platform." },
} as const;
export type PricingVisibilityKey = keyof typeof PRICING_VISIBILITY;

export type MetricSource = "MANUAL" | "OCR" | "AI_VISION";

/** Limits shared by the editor (to guide) and the server (to enforce). */
export const LIMITS = {
  displayName: 80,
  headline: 140,
  bio: 1200,
  location: 80,
  categories: 6,
  categoryLength: 32,
  languages: 6,
  intro: 600,
  collaborations: 40,
  postsPerCollaboration: 12,
  brandName: 80,
  collabTitle: 120,
  collabDescription: 1000,
  postLabel: 120,
  evidencePerPlatform: 10,
  segmentsPerDimension: 12,
  segmentLabel: 60,
  rateItemsPerPlatform: 20,
  rateDescription: 300,
  customDeliverable: 60,
  pricingNote: 300,
  periodLabel: 80,
  sourceContext: 120,
  maxCount: 100_000_000_000,
  maxSeconds: 86_400,
  maxMoneyMajor: 1_000_000_000,
} as const;

export interface DraftImage {
  assetId: string;
  /** Always /api/media/{assetId}: authorised by the draft cookie or session. */
  url: string;
  width: number;
  height: number;
}

export interface DraftMetric {
  value: number | null;
  source: MetricSource;
  /** 0–1 for values read by OCR or AI; null for typed values. */
  confidence: number | null;
  /** The creator changed a value that was read automatically. */
  edited: boolean;
  /** The text a value was read from; editor-only, never sent to the server. */
  evidence: string | null;
}

export interface DraftSegment {
  id: string;
  label: string;
  /** ISO country code when the label is a country. */
  code: string | null;
  /** Percentage of the audience, 0–100. */
  share: number | null;
}

export interface DraftEvidence extends DraftImage {
  fileName: string;
  /** The creator chose to show this screenshot on the public kit. */
  isPublic: boolean;
  /** e.g. "Instagram · Insights, Audience" */
  sourceContext: string | null;
  method: MetricSource;
  extractedAt: string | null;
  /** Mean confidence of values read from this screenshot, 0–1. */
  confidence: number | null;
  /** Number of fields read from this screenshot. */
  fieldsFound: number;
}

export interface DraftAnalytics {
  periodLabel: string;
  /** YYYY-MM-DD or "" */
  periodStart: string;
  periodEnd: string;
  metrics: Record<string, DraftMetric>;
  demographics: Partial<Record<DemographicDimension, DraftSegment[]>>;
  evidence: DraftEvidence[];
  /** The creator confirmed these numbers are accurate for the period. */
  confirmed: boolean;
  confirmedAt: string | null;
}

export interface DraftAccount {
  /** As typed: @handle, handle or profile URL. Normalised on validation. */
  handle: string;
  intro: string;
}

export interface DraftPost {
  id: string;
  url: string;
  label: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  engagementRate: number | null;
  media: DraftImage | null;
  /** The post was deleted or made private; keep the record, don't link it. */
  removed: boolean;
}

export interface DraftCollaboration {
  id: string;
  brandName: string;
  brandWebsite: string;
  brandLogo: DraftImage | null;
  platform: PlatformKey;
  /** Content format key from the platform registry. */
  format: string;
  disclosure: DisclosureKey;
  title: string;
  description: string;
  /** YYYY-MM or "" */
  campaignMonth: string;
  feeAmount: number | null;
  feeCurrency: string;
  feePublic: boolean;
  posts: DraftPost[];
}

export interface DraftRateItem {
  id: string;
  /** Deliverable key from the platform registry, or "custom". */
  deliverable: string;
  customLabel: string;
  description: string;
  amount: number | null;
  quantity: number;
  discountPercent: number | null;
  availability: AvailabilityKey;
  isPublic: boolean;
}

export interface DraftRateCard {
  visibility: PricingVisibilityKey;
  /** ISO 4217, chosen explicitly by the creator; "" until chosen. */
  currency: string;
  items: DraftRateItem[];
}

export interface DraftProfile {
  displayName: string;
  username: string;
  headline: string;
  bio: string;
  location: string;
  categories: string[];
  languages: string[];
  avatar: DraftImage | null;
  contactEmail: string;
  websiteUrl: string;
  xDmEnabled: boolean;
}

export interface Draft {
  version: typeof DRAFT_VERSION;
  /** Selected platforms in display order; the first is the primary one. */
  platforms: PlatformKey[];
  accounts: Partial<Record<PlatformKey, DraftAccount>>;
  profile: DraftProfile;
  analytics: Partial<Record<PlatformKey, DraftAnalytics>>;
  collaborations: DraftCollaboration[];
  pricing: {
    enabled: boolean;
    note: string;
    cards: Partial<Record<PlatformKey, DraftRateCard>>;
  };
  appearance: Appearance;
  updatedAt: string;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyDraft(): Draft {
  return {
    version: DRAFT_VERSION,
    platforms: [],
    accounts: {},
    profile: {
      displayName: "",
      username: "",
      headline: "",
      bio: "",
      location: "",
      categories: [],
      languages: [],
      avatar: null,
      contactEmail: "",
      websiteUrl: "",
      xDmEnabled: false,
    },
    analytics: {},
    collaborations: [],
    pricing: { enabled: false, note: "", cards: {} },
    appearance: { ...DEFAULT_APPEARANCE },
    updatedAt: new Date(0).toISOString(),
  };
}

export function emptyAnalytics(): DraftAnalytics {
  return {
    periodLabel: "",
    periodStart: "",
    periodEnd: "",
    metrics: {},
    demographics: {},
    evidence: [],
    confirmed: false,
    confirmedAt: null,
  };
}

export function emptyRateCard(currency = ""): DraftRateCard {
  return { visibility: "PUBLIC", currency, items: [] };
}

export function emptyPost(): DraftPost {
  return {
    id: newId(),
    url: "",
    label: "",
    views: null,
    likes: null,
    comments: null,
    shares: null,
    saves: null,
    engagementRate: null,
    media: null,
    removed: false,
  };
}

export function emptyCollaboration(platform: PlatformKey, format: string): DraftCollaboration {
  return {
    id: newId(),
    brandName: "",
    brandWebsite: "",
    brandLogo: null,
    platform,
    format,
    disclosure: "SPONSORED",
    title: "",
    description: "",
    campaignMonth: "",
    feeAmount: null,
    feeCurrency: "",
    feePublic: false,
    posts: [emptyPost()],
  };
}

export function mediaUrl(assetId: string): string {
  return `/api/media/${assetId}`;
}

/** True when the analytics block has any value worth publishing. */
export function hasAnalyticsContent(a: DraftAnalytics | undefined): boolean {
  if (!a) return false;
  const anyMetric = Object.values(a.metrics).some((m) => m.value !== null && Number.isFinite(m.value));
  const anySegment = Object.values(a.demographics).some((segs) => (segs ?? []).some((s) => s.label.trim() && s.share !== null));
  return anyMetric || anySegment;
}
