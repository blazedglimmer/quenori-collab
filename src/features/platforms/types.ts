export const PLATFORM_KEYS = ["x", "instagram", "linkedin", "tiktok", "facebook", "youtube"] as const;
export type PlatformKey = (typeof PLATFORM_KEYS)[number];

/** URL segment used for platform-specific pages, e.g. collab.quenori.com/insta/username */
export const PLATFORM_SLUGS = {
  x: "x",
  instagram: "insta",
  linkedin: "linkedin",
  tiktok: "tiktok",
  facebook: "fb",
  youtube: "youtube",
} as const satisfies Record<PlatformKey, string>;
export type PlatformSlug = (typeof PLATFORM_SLUGS)[PlatformKey];

export type MetricUnit = "count" | "percent" | "seconds";

export const DEMOGRAPHIC_DIMENSIONS = [
  "country",
  "city",
  "age",
  "gender",
  "interest",
  "job_function",
  "seniority",
  "industry",
  "company_size",
] as const;
export type DemographicDimension = (typeof DEMOGRAPHIC_DIMENSIONS)[number];

export interface MetricDefinition {
  key: string;
  label: string;
  /** Short label used in dense layouts */
  short: string;
  unit: MetricUnit;
  help?: string;
  /**
   * Lower-case label phrases as they appear in the platform's own analytics UI.
   * Used by the OCR mapper; longer phrases win over shorter ones.
   */
  ocr: readonly string[];
}

export interface DeliverableDefinition {
  key: string;
  label: string;
  /** Default quantity for package-style deliverables (e.g. a story package). */
  quantity?: number;
  help?: string;
}

export interface FormatDefinition {
  key: string;
  label: string;
}

export type LayoutName = "dispatch" | "gallery" | "report" | "reel" | "page" | "channel";

export interface PlatformDefinition {
  key: PlatformKey;
  slug: PlatformSlug;
  name: string;
  /** Name used in prose, e.g. "X (Twitter)" */
  longName: string;
  handlePrefix: "@" | "";
  handlePattern: RegExp;
  handleHint: string;
  handlePlaceholder: string;
  /** Builds the canonical public profile URL for a validated handle. */
  profileUrl: (handle: string) => string;
  /** Hosts accepted for campaign post URLs (lower-case, without "www."). */
  postHosts: readonly string[];
  /** Hosts accepted when a creator pastes a profile URL instead of a handle. */
  profileHosts: readonly string[];
  metrics: readonly MetricDefinition[];
  /** Ordered metric keys shown prominently; the first available one is the hero number. */
  primaryMetrics: readonly string[];
  demographics: readonly DemographicDimension[];
  formats: readonly FormatDefinition[];
  deliverables: readonly DeliverableDefinition[];
  layout: { name: LayoutName; title: string; tagline: string };
  /** Words that identify an analytics screen of this platform in OCR text. */
  ocrContext: readonly string[];
}
