import {
  PLATFORM_KEYS,
  PLATFORM_SLUGS,
  type DemographicDimension,
  type MetricDefinition,
  type PlatformDefinition,
  type PlatformKey,
} from "./types";

const followers = (ocr: readonly string[] = ["followers", "total followers"]): MetricDefinition => ({
  key: "followers",
  label: "Followers",
  short: "Followers",
  unit: "count",
  ocr,
});

const engagementRate: MetricDefinition = {
  key: "engagement_rate",
  label: "Engagement rate",
  short: "Eng. rate",
  unit: "percent",
  help: "Engagements divided by impressions or reach, as your analytics reports it.",
  ocr: ["engagement rate", "eng. rate", "engagement rate (%)"],
};

const x: PlatformDefinition = {
  key: "x",
  slug: PLATFORM_SLUGS.x,
  name: "X",
  longName: "X (Twitter)",
  handlePrefix: "@",
  handlePattern: /^[A-Za-z0-9_]{1,15}$/,
  handleHint: "Up to 15 letters, numbers or underscores.",
  handlePlaceholder: "yourhandle",
  profileUrl: (h) => `https://x.com/${h}`,
  postHosts: ["x.com", "twitter.com", "mobile.twitter.com", "mobile.x.com"],
  profileHosts: ["x.com", "twitter.com", "mobile.twitter.com", "mobile.x.com"],
  metrics: [
    followers(["followers", "total followers"]),
    {
      key: "median_impressions",
      label: "Median impressions per post",
      short: "Median impr.",
      unit: "count",
      help: "The middle value of impressions across your recent posts.",
      ocr: ["median impressions", "median views", "median post impressions"],
    },
    {
      key: "impressions",
      label: "Impressions (period)",
      short: "Impressions",
      unit: "count",
      ocr: ["impressions", "total impressions", "post impressions"],
    },
    engagementRate,
    {
      key: "engagements",
      label: "Engagements (period)",
      short: "Engagements",
      unit: "count",
      ocr: ["engagements", "total engagements"],
    },
    {
      key: "profile_visits",
      label: "Profile visits",
      short: "Profile visits",
      unit: "count",
      ocr: ["profile visits"],
    },
    {
      key: "verified_followers",
      label: "Verified followers",
      short: "Verified",
      unit: "count",
      ocr: ["verified followers"],
    },
  ],
  primaryMetrics: ["median_impressions", "followers", "engagement_rate", "impressions"],
  demographics: ["country", "age", "gender", "interest"],
  formats: [
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "sponsored_quote", label: "Sponsored quote" },
    { key: "repost", label: "Repost" },
    { key: "thread", label: "Thread" },
    { key: "video", label: "Video" },
    { key: "banner", label: "Banner placement" },
    { key: "link_in_bio", label: "Link in bio" },
  ],
  deliverables: [
    { key: "repost", label: "Repost" },
    { key: "sponsored_quote", label: "Sponsored quote" },
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "thread", label: "Thread" },
    { key: "video_integration", label: "Video integration" },
    { key: "banner_placement", label: "Banner placement", help: "Priced per week." },
    { key: "link_in_bio", label: "Link in bio", help: "Priced per week." },
  ],
  layout: { name: "dispatch", title: "The Dispatch", tagline: "Reach, in real time." },
  ocrContext: ["analytics", "impressions", "engagement rate", "posts", "verified followers"],
};

const instagram: PlatformDefinition = {
  key: "instagram",
  slug: PLATFORM_SLUGS.instagram,
  name: "Instagram",
  longName: "Instagram",
  handlePrefix: "@",
  handlePattern: /^(?!.*\.\.)(?!\.)(?!.*\.$)[A-Za-z0-9._]{1,30}$/,
  handleHint: "Up to 30 letters, numbers, periods or underscores.",
  handlePlaceholder: "yourhandle",
  profileUrl: (h) => `https://www.instagram.com/${h}/`,
  postHosts: ["instagram.com", "instagr.am"],
  profileHosts: ["instagram.com", "instagr.am"],
  metrics: [
    followers(["followers", "total followers"]),
    {
      key: "accounts_reached",
      label: "Accounts reached",
      short: "Reached",
      unit: "count",
      ocr: ["accounts reached", "reach"],
    },
    {
      key: "accounts_engaged",
      label: "Accounts engaged",
      short: "Engaged",
      unit: "count",
      ocr: ["accounts engaged"],
    },
    {
      key: "reel_views",
      label: "Average Reel views",
      short: "Reel views",
      unit: "count",
      ocr: ["average reel views", "avg. reel views", "reel views", "reels plays", "plays"],
    },
    {
      key: "views",
      label: "Views (period)",
      short: "Views",
      unit: "count",
      ocr: ["views", "total views", "impressions"],
    },
    engagementRate,
    {
      key: "profile_visits",
      label: "Profile visits",
      short: "Profile visits",
      unit: "count",
      ocr: ["profile visits", "profile activity"],
    },
    {
      key: "story_reach",
      label: "Average Story reach",
      short: "Story reach",
      unit: "count",
      ocr: ["average story reach", "story reach", "stories reach"],
    },
  ],
  primaryMetrics: ["accounts_reached", "followers", "reel_views", "engagement_rate"],
  demographics: ["country", "city", "age", "gender"],
  formats: [
    { key: "reel", label: "Reel" },
    { key: "story", label: "Story" },
    { key: "carousel", label: "Carousel" },
    { key: "feed_post", label: "Feed post" },
    { key: "collab_post", label: "Collab post" },
    { key: "live", label: "Live" },
  ],
  deliverables: [
    { key: "reel", label: "Reel" },
    { key: "story", label: "Story" },
    { key: "carousel", label: "Carousel" },
    { key: "feed_post", label: "Feed post" },
    { key: "story_package", label: "Story package", quantity: 3 },
  ],
  layout: { name: "gallery", title: "The Gallery", tagline: "Seen, saved, shared." },
  ocrContext: ["insights", "accounts reached", "accounts engaged", "reels", "stories", "professional dashboard"],
};

const linkedin: PlatformDefinition = {
  key: "linkedin",
  slug: PLATFORM_SLUGS.linkedin,
  name: "LinkedIn",
  longName: "LinkedIn",
  handlePrefix: "",
  handlePattern: /^[A-Za-z0-9-]{3,100}$/,
  handleHint: "Your public profile name from linkedin.com/in/…",
  handlePlaceholder: "your-name",
  profileUrl: (h) => `https://www.linkedin.com/in/${h}/`,
  postHosts: ["linkedin.com", "lnkd.in"],
  profileHosts: ["linkedin.com"],
  metrics: [
    followers(["followers", "total followers"]),
    {
      key: "impressions",
      label: "Impressions (period)",
      short: "Impressions",
      unit: "count",
      ocr: ["impressions", "post impressions"],
    },
    {
      key: "members_reached",
      label: "Members reached",
      short: "Reached",
      unit: "count",
      ocr: ["members reached", "unique viewers"],
    },
    engagementRate,
    {
      key: "reactions",
      label: "Reactions (period)",
      short: "Reactions",
      unit: "count",
      ocr: ["reactions"],
    },
    {
      key: "profile_views",
      label: "Profile views",
      short: "Profile views",
      unit: "count",
      ocr: ["profile viewers", "profile views"],
    },
    {
      key: "newsletter_subscribers",
      label: "Newsletter subscribers",
      short: "Subscribers",
      unit: "count",
      ocr: ["newsletter subscribers", "subscribers"],
    },
  ],
  primaryMetrics: ["impressions", "followers", "engagement_rate", "members_reached"],
  demographics: ["country", "job_function", "seniority", "industry", "company_size"],
  formats: [
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "article", label: "Article" },
    { key: "newsletter", label: "Newsletter" },
    { key: "video", label: "Video" },
    { key: "document", label: "Document carousel" },
    { key: "event", label: "Event or live" },
  ],
  deliverables: [
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "article", label: "Article" },
    { key: "newsletter", label: "Newsletter feature" },
    { key: "video", label: "Video" },
  ],
  layout: { name: "report", title: "The Report", tagline: "Attention from the people who decide." },
  ocrContext: ["linkedin", "impressions", "members reached", "job titles", "seniority", "industries"],
};

const tiktok: PlatformDefinition = {
  key: "tiktok",
  slug: PLATFORM_SLUGS.tiktok,
  name: "TikTok",
  longName: "TikTok",
  handlePrefix: "@",
  handlePattern: /^(?!.*\.$)[A-Za-z0-9._]{2,24}$/,
  handleHint: "2–24 letters, numbers, periods or underscores.",
  handlePlaceholder: "yourhandle",
  profileUrl: (h) => `https://www.tiktok.com/@${h}`,
  postHosts: ["tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
  profileHosts: ["tiktok.com"],
  metrics: [
    followers(["followers", "total followers"]),
    {
      key: "video_views",
      label: "Video views (period)",
      short: "Video views",
      unit: "count",
      ocr: ["video views", "post views", "views"],
    },
    {
      key: "avg_views",
      label: "Average views per video",
      short: "Avg. views",
      unit: "count",
      ocr: ["average views", "avg. views", "average views per video"],
    },
    engagementRate,
    {
      key: "likes",
      label: "Likes (period)",
      short: "Likes",
      unit: "count",
      ocr: ["likes"],
    },
    {
      key: "profile_views",
      label: "Profile views",
      short: "Profile views",
      unit: "count",
      ocr: ["profile views"],
    },
    {
      key: "avg_watch_time",
      label: "Average watch time",
      short: "Watch time",
      unit: "seconds",
      ocr: ["average watch time", "avg. watch time"],
    },
  ],
  primaryMetrics: ["avg_views", "followers", "video_views", "engagement_rate"],
  demographics: ["country", "age", "gender"],
  formats: [
    { key: "sponsored_video", label: "Sponsored video" },
    { key: "product_integration", label: "Product integration" },
    { key: "live", label: "Live" },
    { key: "series", label: "Series" },
  ],
  deliverables: [
    { key: "sponsored_video", label: "Sponsored video" },
    { key: "product_integration", label: "Product integration" },
    { key: "video_package", label: "Video package", quantity: 3 },
  ],
  layout: { name: "reel", title: "The Reel", tagline: "Watched to the end." },
  ocrContext: ["tiktok", "video views", "profile views", "watch time", "for you"],
};

const facebook: PlatformDefinition = {
  key: "facebook",
  slug: PLATFORM_SLUGS.facebook,
  name: "Facebook",
  longName: "Facebook",
  handlePrefix: "",
  handlePattern: /^[A-Za-z0-9.]{5,50}$/,
  handleHint: "Your Page username from facebook.com/…",
  handlePlaceholder: "yourpage",
  profileUrl: (h) => `https://www.facebook.com/${h}`,
  postHosts: ["facebook.com", "fb.com", "fb.watch", "m.facebook.com"],
  profileHosts: ["facebook.com", "fb.com", "m.facebook.com"],
  metrics: [
    followers(["page followers", "followers", "total followers"]),
    {
      key: "reach",
      label: "Reach (period)",
      short: "Reach",
      unit: "count",
      ocr: ["reach", "post reach", "accounts reached"],
    },
    {
      key: "impressions",
      label: "Impressions / views (period)",
      short: "Impressions",
      unit: "count",
      ocr: ["impressions", "views"],
    },
    {
      key: "engagement",
      label: "Engagement (period)",
      short: "Engagement",
      unit: "count",
      ocr: ["content interactions", "post engagement", "engagement", "interactions"],
    },
    engagementRate,
    {
      key: "reels_plays",
      label: "Average Reel plays",
      short: "Reel plays",
      unit: "count",
      ocr: ["reels plays", "reel plays", "average reel plays"],
    },
    {
      key: "link_clicks",
      label: "Link clicks (period)",
      short: "Link clicks",
      unit: "count",
      ocr: ["link clicks"],
    },
  ],
  primaryMetrics: ["reach", "followers", "engagement", "engagement_rate"],
  demographics: ["country", "city", "age", "gender"],
  formats: [
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "reel", label: "Reel" },
    { key: "story", label: "Story" },
    { key: "video", label: "Video" },
    { key: "live", label: "Live" },
  ],
  deliverables: [
    { key: "sponsored_post", label: "Sponsored post" },
    { key: "reel", label: "Reel" },
    { key: "story", label: "Story" },
  ],
  layout: { name: "page", title: "The Page", tagline: "Communities that show up." },
  ocrContext: ["meta business suite", "professional dashboard", "page", "content interactions", "reach"],
};

const youtube: PlatformDefinition = {
  key: "youtube",
  slug: PLATFORM_SLUGS.youtube,
  name: "YouTube",
  longName: "YouTube",
  handlePrefix: "@",
  // YouTube handles: 3–30 letters, numbers, underscores, hyphens or periods.
  handlePattern: /^[A-Za-z0-9_.-]{3,30}$/,
  handleHint: "Your channel handle from youtube.com/@… (3–30 letters, numbers, periods, hyphens or underscores).",
  handlePlaceholder: "yourchannel",
  profileUrl: (h) => `https://www.youtube.com/@${h}`,
  postHosts: ["youtube.com", "youtu.be"],
  profileHosts: ["youtube.com"],
  metrics: [
    // Stored under the shared "followers" key so directory cards and combined
    // audience totals treat subscribers like every other platform's audience size.
    {
      key: "followers",
      label: "Subscribers",
      short: "Subscribers",
      unit: "count",
      ocr: ["subscribers", "total subscribers", "current subscribers"],
    },
    {
      key: "avg_views",
      label: "Average views per video",
      short: "Avg. views",
      unit: "count",
      help: "Views divided by the number of long-form videos you published in the period.",
      ocr: ["average views per video", "avg. views per video", "average views"],
    },
    {
      key: "watch_time_hours",
      label: "Watch time (hours, period)",
      short: "Watch time",
      unit: "count",
      help: "Total watch time in hours for the period shown in YouTube Studio.",
      ocr: ["watch time (hours)", "watch time hours", "watch time"],
    },
    {
      key: "avg_view_duration",
      label: "Average view duration",
      short: "Avg. duration",
      unit: "seconds",
      ocr: ["average view duration", "avg. view duration", "avg view duration"],
    },
    {
      key: "views",
      label: "Views (period)",
      short: "Views",
      unit: "count",
      ocr: ["views", "total views"],
    },
    engagementRate,
  ],
  primaryMetrics: ["followers", "avg_views", "watch_time_hours", "avg_view_duration"],
  demographics: ["country", "city", "age", "gender"],
  formats: [
    { key: "dedicated_video", label: "Dedicated video" },
    { key: "integration", label: "Sponsored integration" },
    { key: "short", label: "Short" },
    { key: "live", label: "Live stream" },
    { key: "community_post", label: "Community post" },
  ],
  deliverables: [
    { key: "dedicated_video", label: "Dedicated video" },
    { key: "integration", label: "Sponsored integration", help: "A 60–90 second segment inside a regular video." },
    { key: "short", label: "Short" },
    { key: "live", label: "Live stream mention" },
    { key: "community_post", label: "Community post" },
    { key: "shorts_package", label: "Shorts package", quantity: 3 },
  ],
  layout: { name: "channel", title: "The Channel", tagline: "Time well watched." },
  ocrContext: ["youtube studio", "channel analytics", "watch time", "subscribers", "average view duration"],
};

/**
 * Every supported platform. Adding one means: a key in PLATFORM_KEYS, a definition
 * here, a value in the Prisma `Platform` enum (plus an additive migration), a mark
 * in components/icons, a layout in portfolio/kit-view, and an app/<slug>/[username]
 * route. Typed records make the compiler point at anything missed.
 */
export const PLATFORMS: Readonly<Record<PlatformKey, PlatformDefinition>> = {
  x,
  instagram,
  linkedin,
  tiktok,
  facebook,
  youtube,
};

export function getPlatform(key: PlatformKey): PlatformDefinition {
  return PLATFORMS[key];
}

export function isPlatformKey(value: unknown): value is PlatformKey {
  return typeof value === "string" && (PLATFORM_KEYS as readonly string[]).includes(value);
}

export function platformFromSlug(slug: string): PlatformDefinition | undefined {
  return PLATFORM_KEYS.map((k) => PLATFORMS[k]).find((p) => p.slug === slug);
}

export function getMetric(platform: PlatformKey, key: string): MetricDefinition | undefined {
  return PLATFORMS[platform].metrics.find((m) => m.key === key);
}

export function supportsDimension(platform: PlatformKey, dimension: DemographicDimension): boolean {
  return PLATFORMS[platform].demographics.includes(dimension);
}

export const DIMENSION_LABELS: Readonly<Record<DemographicDimension, string>> = {
  country: "Top countries",
  city: "Top cities",
  age: "Age",
  gender: "Gender",
  interest: "Interests",
  job_function: "Job functions",
  seniority: "Seniority",
  industry: "Industries",
  company_size: "Company size",
};

/** Default buckets offered in the editor; creators can type their own labels too. */
export const AGE_BUCKETS = ["13–17", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"] as const;
export const GENDER_LABELS = ["Women", "Men", "Another gender"] as const;

/** Every label used for a deliverable on any platform, for display of stored keys. */
export function deliverableLabel(platform: PlatformKey, key: string, customLabel?: string | null): string {
  if (key === "custom") return customLabel?.trim() || "Custom deliverable";
  return PLATFORMS[platform].deliverables.find((d) => d.key === key)?.label ?? customLabel ?? key;
}

export function formatLabel(platform: PlatformKey, key: string): string {
  return PLATFORMS[platform].formats.find((f) => f.key === key)?.label ?? key;
}
