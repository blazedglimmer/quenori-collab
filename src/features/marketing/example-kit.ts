// A fictional creator used to demonstrate the product on the landing page.
// Every name, brand and number here is invented and is always labelled as an
// example wherever it is shown.

import type { KitModel } from "@/features/portfolio/model";

export const EXAMPLE_KIT: KitModel = {
  username: "noor.draws",
  isDemo: true,
  isPreview: true,
  appearance: { theme: "newsprint", accent: "vermilion", headlineFont: "serif" },
  profile: {
    displayName: "Noor Rahman",
    headline: "Illustrated explainers about design, cities and the tools we use every day.",
    bio: "I turn complicated ideas into drawings people save and share. Six years of visual essays for readers who like to understand how things work.",
    location: "Dubai, UAE",
    categories: ["Design", "Illustration", "Urbanism"],
    languages: ["English", "Arabic"],
    avatar: null,
    contactEmail: "partnerships@example.com",
    websiteUrl: "https://example.com",
    xDmUrl: null,
  },
  platforms: [
    {
      key: "instagram",
      handle: "noor.draws",
      profileUrl: "https://www.instagram.com/",
      intro: null,
      analytics: {
        trust: "SCREENSHOT_SUPPORTED",
        periodLabel: "Last 30 days",
        periodStart: "2026-10-20",
        periodEnd: "2026-11-18",
        confirmedAt: "2026-11-19T10:00:00.000Z",
        metrics: [
          { key: "followers", value: 86_400 },
          { key: "accounts_reached", value: 412_000 },
          { key: "accounts_engaged", value: 31_800 },
          { key: "reel_views", value: 58_300 },
          { key: "engagement_rate", value: 4.6 },
          { key: "story_reach", value: 9_400 },
        ],
        demographics: {
          country: [
            { label: "United Arab Emirates", code: "AE", share: 24 },
            { label: "India", code: "IN", share: 18 },
            { label: "United Kingdom", code: "GB", share: 12 },
            { label: "United States", code: "US", share: 11 },
            { label: "Saudi Arabia", code: "SA", share: 8 },
          ],
          age: [
            { label: "18–24", code: null, share: 22 },
            { label: "25–34", code: null, share: 41 },
            { label: "35–44", code: null, share: 21 },
            { label: "45–54", code: null, share: 9 },
            { label: "55–64", code: null, share: 4 },
            { label: "65+", code: null, share: 2 },
          ],
          gender: [
            { label: "Women", code: null, share: 54 },
            { label: "Men", code: null, share: 44 },
            { label: "Another gender", code: null, share: 2 },
          ],
        },
        publicEvidence: [],
        evidenceCount: 2,
      },
      rateCard: {
        visibility: "PUBLIC",
        currency: "AED",
        items: [
          { label: "Reel", description: "Concept, illustration and edit. One round of revisions.", amountMinor: 650_000, quantity: 1, discountPercent: null, availability: "AVAILABLE" },
          { label: "Story package", description: "Three frames with link sticker.", amountMinor: 120_000, quantity: 3, discountPercent: 15, availability: "AVAILABLE" },
          { label: "Carousel", description: null, amountMinor: 420_000, quantity: 1, discountPercent: null, availability: "LIMITED" },
        ],
      },
    },
    {
      key: "x",
      handle: "noor_draws",
      profileUrl: "https://x.com/",
      intro: null,
      analytics: {
        trust: "SELF_REPORTED",
        periodLabel: "Last 28 days",
        periodStart: "2026-10-22",
        periodEnd: "2026-11-18",
        confirmedAt: "2026-11-19T10:00:00.000Z",
        metrics: [
          { key: "followers", value: 48_200 },
          { key: "median_impressions", value: 31_400 },
          { key: "impressions", value: 2_640_000 },
          { key: "engagement_rate", value: 3.1 },
          { key: "profile_visits", value: 18_400 },
        ],
        demographics: {},
        publicEvidence: [],
        evidenceCount: 0,
      },
      rateCard: {
        visibility: "PUBLIC",
        currency: "AED",
        items: [
          { label: "Sponsored post", description: null, amountMinor: 250_000, quantity: 1, discountPercent: null, availability: "AVAILABLE" },
          { label: "Thread", description: "Five to eight illustrated posts.", amountMinor: 400_000, quantity: 1, discountPercent: null, availability: "AVAILABLE" },
        ],
      },
    },
    {
      key: "linkedin",
      handle: "noor-rahman",
      profileUrl: "https://www.linkedin.com/",
      intro: null,
      analytics: {
        trust: "SCREENSHOT_SUPPORTED",
        periodLabel: "Last 90 days",
        periodStart: null,
        periodEnd: "2026-11-18",
        confirmedAt: "2026-11-19T10:00:00.000Z",
        metrics: [
          { key: "followers", value: 12_800 },
          { key: "impressions", value: 380_000 },
          { key: "members_reached", value: 96_000 },
          { key: "engagement_rate", value: 2.4 },
        ],
        demographics: {
          job_function: [
            { label: "Design", code: null, share: 31 },
            { label: "Product management", code: null, share: 17 },
            { label: "Engineering", code: null, share: 14 },
            { label: "Marketing", code: null, share: 12 },
          ],
        },
        publicEvidence: [],
        evidenceCount: 1,
      },
      rateCard: null,
    },
  ],
  collaborations: [
    {
      id: "ex-1",
      brand: { name: "Fieldnote Coffee", websiteUrl: null, domain: null, logo: null },
      platform: "instagram",
      formatLabel: "Reel",
      disclosure: "SPONSORED",
      title: "Morning rituals, drawn",
      description: "A three-part illustrated series on how a cup of coffee gets from farm to desk.",
      campaignDate: "2026-09-01",
      fee: null,
      posts: [
        { url: "https://www.instagram.com/", label: "Part one", views: 214_000, likes: 18_200, comments: 640, shares: 2_100, saves: 3_900, engagementRate: null, media: null, removed: false },
      ],
    },
    {
      id: "ex-2",
      brand: { name: "Orbit Cycles", websiteUrl: null, domain: null, logo: null },
      platform: "x",
      formatLabel: "Thread",
      disclosure: "SPONSORED",
      title: "Commuting by design",
      description: null,
      campaignDate: "2026-07-01",
      fee: null,
      posts: [
        { url: "https://x.com/", label: null, views: 182_000, likes: 4_100, comments: 310, shares: 920, saves: null, engagementRate: null, media: null, removed: false },
      ],
    },
    {
      id: "ex-3",
      brand: { name: "Kettle & Kiln", websiteUrl: null, domain: null, logo: null },
      platform: "instagram",
      formatLabel: "Carousel",
      disclosure: "GIFTED",
      title: "A studio tour in ten frames",
      description: null,
      campaignDate: "2026-05-01",
      fee: null,
      posts: [
        { url: "https://www.instagram.com/", label: null, views: 96_000, likes: 7_600, comments: 280, shares: 540, saves: 1_800, engagementRate: null, media: null, removed: false },
      ],
    },
    {
      id: "ex-4",
      brand: { name: "Lumen Labs", websiteUrl: null, domain: null, logo: null },
      platform: "linkedin",
      formatLabel: "Sponsored post",
      disclosure: "SPONSORED",
      title: "What good onboarding looks like",
      description: null,
      campaignDate: "2026-03-01",
      fee: null,
      posts: [
        { url: "https://www.linkedin.com/", label: null, views: 64_000, likes: 1_900, comments: 210, shares: 140, saves: null, engagementRate: null, media: null, removed: true },
      ],
    },
  ],
  pricing: { show: true, note: "Usage rights beyond 30 days are quoted separately." },
  publishedAt: "2026-11-19T10:00:00.000Z",
  updatedAt: "2026-11-19T10:00:00.000Z",
};

/** Rate examples in different currencies for the landing page (all fictional). */
export const EXAMPLE_RATES = [
  { creator: "A food creator in Mumbai", platform: "instagram" as const, deliverable: "Reel", currency: "INR" as const, amount: 45_000 },
  { creator: "A tech writer in Berlin", platform: "linkedin" as const, deliverable: "Newsletter feature", currency: "EUR" as const, amount: 900 },
  { creator: "A gaming streamer in Austin", platform: "tiktok" as const, deliverable: "Sponsored video", currency: "USD" as const, amount: 1_800 },
  { creator: "A designer in Dubai", platform: "x" as const, deliverable: "Thread", currency: "AED" as const, amount: 4_000 },
  { creator: "A travel creator in Lagos", platform: "facebook" as const, deliverable: "Reel", currency: "NGN" as const, amount: 350_000 },
];
