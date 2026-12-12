// Seeds clearly labelled demo kits: fictional creators with illustrative numbers.
// Every demo is stored with isDemo = true, so its pages carry a "Demo profile"
// banner, stay out of search engines and the sitemap, and are listed separately
// in Explore. Demo usernames use the reserved "demo." prefix that real creators
// can't register, and their account emails use the reserved .invalid domain, so
// nobody can sign in as them.
//
// Run with `npm run db:seed` (idempotent: existing demo kits are replaced).

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  emptyAnalytics,
  emptyDraft,
  newId,
  type Draft,
  type DraftAnalytics,
  type DraftCollaboration,
  type DraftRateCard,
  type DraftRateItem,
} from "../src/features/draft/types";
import { normalizeDraft } from "../src/features/draft/validate";
import type { DemographicDimension, PlatformKey } from "../src/features/platforms/types";
import { usernameKey } from "../src/lib/usernames";
import { PLATFORM_TO_DB } from "../src/server/kits/mappings";
import { KIT_TRANSACTION, writeKitContent } from "../src/server/kits/write";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set.");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

// ─── Draft builders ──────────────────────────────────────────────────────────

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const monthsAgo = (n: number) => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d.toISOString().slice(0, 7);
};

function analytics(
  periodLabel: string,
  days: number,
  metrics: Record<string, number>,
  demographics: Partial<Record<DemographicDimension, [label: string, share: number, code?: string][]>> = {},
): DraftAnalytics {
  return {
    ...emptyAnalytics(),
    periodLabel,
    periodStart: daysAgo(days + 2),
    periodEnd: daysAgo(2),
    metrics: Object.fromEntries(
      Object.entries(metrics).map(([key, value]) => [key, { value, source: "MANUAL" as const, confidence: null, edited: false, evidence: null }]),
    ),
    demographics: Object.fromEntries(
      Object.entries(demographics).map(([dimension, rows]) => [
        dimension,
        (rows ?? []).map(([label, share, code]) => ({ id: newId(), label, share, code: code ?? null })),
      ]),
    ),
    confirmed: true,
    confirmedAt: new Date().toISOString(),
  };
}

function rate(deliverable: string, amount: number | null, extra: Partial<DraftRateItem> = {}): DraftRateItem {
  return {
    id: newId(),
    deliverable,
    customLabel: "",
    description: "",
    amount,
    quantity: 1,
    discountPercent: null,
    availability: "AVAILABLE",
    isPublic: true,
    ...extra,
  };
}

function card(currency: string, items: DraftRateItem[], visibility: DraftRateCard["visibility"] = "PUBLIC"): DraftRateCard {
  return { visibility, currency, items };
}

function collab(
  platform: PlatformKey,
  c: Omit<DraftCollaboration, "id" | "platform" | "brandWebsite" | "brandLogo" | "feeAmount" | "feeCurrency" | "feePublic" | "posts"> & {
    posts: { label?: string; views?: number; likes?: number; comments?: number; shares?: number; saves?: number; removed?: boolean }[];
  },
): DraftCollaboration {
  const host = { x: "https://x.com/qc_demo/status/1", instagram: "https://www.instagram.com/p/qcdemo/", linkedin: "https://www.linkedin.com/posts/qc-demo", tiktok: "https://www.tiktok.com/@qc.demo/video/1", facebook: "https://www.facebook.com/qcdemo/posts/1", youtube: "https://www.youtube.com/watch?v=qcdemo00001" }[platform];
  return {
    ...c,
    id: newId(),
    platform,
    brandWebsite: "",
    brandLogo: null,
    feeAmount: null,
    feeCurrency: "",
    feePublic: false,
    posts: c.posts.map((p, i) => ({
      id: newId(),
      url: `${host}${i}`,
      label: p.label ?? "",
      views: p.views ?? null,
      likes: p.likes ?? null,
      comments: p.comments ?? null,
      shares: p.shares ?? null,
      saves: p.saves ?? null,
      engagementRate: null,
      media: null,
      removed: p.removed ?? false,
    })),
  };
}

interface DemoSpec {
  username: string;
  draft: Draft;
}

function draftOf(partial: Omit<Draft, "version" | "updatedAt" | "pricing"> & { pricing: Omit<Draft["pricing"], "enabled"> & { enabled?: boolean } }): Draft {
  return {
    ...emptyDraft(),
    ...partial,
    pricing: { enabled: partial.pricing.enabled ?? true, note: partial.pricing.note, cards: partial.pricing.cards },
    updatedAt: new Date().toISOString(),
  };
}

const DEMOS: DemoSpec[] = [
  {
    username: "demo.noor",
    draft: draftOf({
      platforms: ["instagram", "x", "linkedin"],
      accounts: {
        instagram: { handle: "qc.demo.noor", intro: "Illustrated explainers, posted twice a week. Reels do the heavy lifting; carousels get saved." },
        x: { handle: "qc_demo_noor", intro: "Threads that break a big idea into ten drawings." },
        linkedin: { handle: "qc-demo-noor", intro: "Visual essays for designers and product teams." },
      },
      profile: {
        displayName: "Noor Rahman",
        username: "noor-rahman-demo",
        headline: "Illustrated explainers about design, cities and the tools we use every day.",
        bio: "I turn complicated ideas into drawings people save and share. Six years of visual essays for readers who like to understand how things work.",
        location: "Dubai, UAE",
        categories: ["Design", "Illustration", "Urbanism"],
        languages: ["English", "Arabic"],
        avatar: null,
        contactEmail: "partnerships@example.com",
        websiteUrl: "https://example.com",
        xDmEnabled: false,
      },
      analytics: {
        instagram: analytics(
          "Last 30 days",
          30,
          { followers: 86_400, accounts_reached: 412_000, accounts_engaged: 31_800, reel_views: 58_300, engagement_rate: 4.6, story_reach: 9_400 },
          {
            country: [["United Arab Emirates", 24, "AE"], ["India", 18, "IN"], ["United Kingdom", 12, "GB"], ["United States", 11, "US"], ["Saudi Arabia", 8, "SA"]],
            age: [["18–24", 22], ["25–34", 41], ["35–44", 21], ["45–54", 9], ["55–64", 4], ["65+", 2]],
            gender: [["Women", 54], ["Men", 44], ["Another gender", 2]],
          },
        ),
        x: analytics("Last 28 days", 28, { followers: 48_200, median_impressions: 31_400, impressions: 2_640_000, engagement_rate: 3.1, profile_visits: 18_400 }),
        linkedin: analytics(
          "Last 90 days",
          90,
          { followers: 12_800, impressions: 380_000, members_reached: 96_000, engagement_rate: 2.4 },
          { job_function: [["Design", 31], ["Product management", 17], ["Engineering", 14], ["Marketing", 12]] },
        ),
      },
      collaborations: [
        collab("instagram", {
          brandName: "Fieldnote Coffee (demo)",
          format: "reel",
          disclosure: "SPONSORED",
          title: "Morning rituals, drawn",
          description: "A three-part illustrated series on how a cup of coffee gets from farm to desk.",
          campaignMonth: monthsAgo(3),
          posts: [{ label: "Part one", views: 214_000, likes: 18_200, comments: 640, shares: 2_100, saves: 3_900 }],
        }),
        collab("x", {
          brandName: "Orbit Cycles (demo)",
          format: "thread",
          disclosure: "SPONSORED",
          title: "Commuting by design",
          description: "",
          campaignMonth: monthsAgo(5),
          posts: [{ views: 182_000, likes: 4_100, comments: 310, shares: 920 }],
        }),
        collab("instagram", {
          brandName: "Kettle & Kiln (demo)",
          format: "carousel",
          disclosure: "GIFTED",
          title: "A studio tour in ten frames",
          description: "",
          campaignMonth: monthsAgo(7),
          posts: [{ views: 96_000, likes: 7_600, comments: 280, shares: 540, saves: 1_800 }],
        }),
        collab("linkedin", {
          brandName: "Lumen Labs (demo)",
          format: "sponsored_post",
          disclosure: "SPONSORED",
          title: "What good onboarding looks like",
          description: "",
          campaignMonth: monthsAgo(9),
          posts: [{ views: 64_000, likes: 1_900, comments: 210, shares: 140, removed: true }],
        }),
      ],
      pricing: {
        note: "Usage rights beyond 30 days are quoted separately.",
        cards: {
          instagram: card("AED", [
            rate("reel", 6_500, { description: "Concept, illustration and edit. One round of revisions." }),
            rate("story_package", 1_200, { quantity: 3, discountPercent: 15, description: "Three frames with link sticker." }),
            rate("carousel", 4_200, { availability: "LIMITED" }),
          ]),
          x: card("AED", [rate("sponsored_post", 2_500), rate("thread", 4_000, { description: "Five to eight illustrated posts." })]),
          linkedin: card("AED", [rate("sponsored_post", null), rate("newsletter", null)], "ON_REQUEST"),
        },
      },
      appearance: { theme: "newsprint", accent: "vermilion", headlineFont: "serif" },
    }),
  },
  {
    username: "demo.mira",
    draft: draftOf({
      platforms: ["tiktok", "instagram", "facebook", "youtube"],
      accounts: {
        tiktok: { handle: "qc.demo.mira", intro: "Street food, one stall at a time. Most videos run 40–60 seconds." },
        instagram: { handle: "qc.demo.mira", intro: "Recipes and market guides, saved more than they're liked." },
        facebook: { handle: "qcdemomira", intro: "Longer cooking videos for a family audience." },
        youtube: { handle: "qc.demo.mira", intro: "Twenty-minute market tours: one city, one morning, everything we ate." },
      },
      profile: {
        displayName: "Mira Okonkwo",
        username: "mira-okonkwo-demo",
        headline: "West African street food, markets and the cooks behind them.",
        bio: "I film market mornings and the people who feed a city. Recipes come with the story of where they're from.",
        location: "Lagos, Nigeria",
        categories: ["Food", "Travel", "Culture"],
        languages: ["English", "Yoruba"],
        avatar: null,
        contactEmail: "studio@example.com",
        websiteUrl: "",
        xDmEnabled: false,
      },
      analytics: {
        tiktok: analytics(
          "Last 60 days",
          60,
          { followers: 214_000, video_views: 8_900_000, avg_views: 96_000, likes: 1_140_000, engagement_rate: 7.8, avg_watch_time: 21.4 },
          {
            country: [["Nigeria", 46, "NG"], ["United Kingdom", 14, "GB"], ["United States", 12, "US"], ["Ghana", 7, "GH"], ["Canada", 4, "CA"]],
            age: [["18–24", 38], ["25–34", 36], ["35–44", 15], ["45–54", 7], ["55–64", 3], ["65+", 1]],
            gender: [["Women", 58], ["Men", 41], ["Another gender", 1]],
          },
        ),
        instagram: analytics("Last 30 days", 30, { followers: 61_500, accounts_reached: 288_000, reel_views: 41_200, engagement_rate: 5.2 }),
        facebook: analytics("Last 28 days", 28, { followers: 33_900, reach: 510_000, engagement: 24_600, reels_plays: 640_000 }),
        youtube: analytics(
          "Last 28 days",
          28,
          { followers: 128_000, avg_views: 74_000, watch_time_hours: 186_000, avg_view_duration: 497, views: 1_480_000, engagement_rate: 6.1 },
          {
            country: [["Nigeria", 31, "NG"], ["United Kingdom", 19, "GB"], ["United States", 17, "US"], ["Canada", 6, "CA"]],
            age: [["18–24", 21], ["25–34", 39], ["35–44", 24], ["45–54", 10], ["55–64", 5], ["65+", 1]],
            gender: [["Women", 52], ["Men", 47], ["Another gender", 1]],
          },
        ),
      },
      collaborations: [
        collab("tiktok", {
          brandName: "Palmgrove Spices (demo)",
          format: "sponsored_video",
          disclosure: "SPONSORED",
          title: "Three stews, one spice blend",
          description: "A short series cooked at three different market stalls.",
          campaignMonth: monthsAgo(2),
          posts: [
            { label: "Episode one", views: 1_240_000, likes: 96_000, comments: 2_400, shares: 8_100, saves: 12_300 },
            { label: "Episode two", views: 860_000, likes: 61_000, comments: 1_500, shares: 4_200, saves: 7_900 },
          ],
        }),
        collab("instagram", {
          brandName: "Harbour Line Ferries (demo)",
          format: "reel",
          disclosure: "AFFILIATE",
          title: "Eating along the water",
          description: "",
          campaignMonth: monthsAgo(6),
          posts: [{ views: 132_000, likes: 9_800, comments: 410, shares: 1_200, saves: 2_600 }],
        }),
        collab("youtube", {
          brandName: "Palmgrove Spices (demo)",
          format: "integration",
          disclosure: "SPONSORED",
          title: "A morning at Balogun market",
          description: "A 90-second sponsored segment inside a twenty-minute market tour.",
          campaignMonth: monthsAgo(3),
          posts: [{ views: 212_000, likes: 11_400, comments: 960 }],
        }),
      ],
      pricing: {
        note: "Rates include one round of edits. Travel outside Lagos is quoted separately.",
        cards: {
          tiktok: card("NGN", [
            rate("sponsored_video", 450_000),
            rate("video_package", 380_000, { quantity: 3, discountPercent: 10 }),
            rate("product_integration", 300_000),
          ]),
          instagram: card("NGN", [rate("reel", 350_000), rate("story", 90_000)]),
          facebook: card("NGN", [rate("sponsored_post", null), rate("reel", null)], "ON_REQUEST"),
          youtube: card("NGN", [rate("integration", 600_000), rate("dedicated_video", 1_400_000), rate("short", 180_000)]),
        },
      },
      appearance: { theme: "fern", accent: "saffron", headlineFont: "grotesk" },
    }),
  },
  {
    username: "demo.jonas",
    draft: draftOf({
      platforms: ["linkedin", "x"],
      accounts: {
        linkedin: { handle: "qc-demo-jonas", intro: "Weekly posts on how B2B software gets bought, and a newsletter for operators." },
        x: { handle: "qc_demo_jonas", intro: "Shorter takes and links to the long ones." },
      },
      profile: {
        displayName: "Jonas Lindqvist",
        username: "jonas-lindqvist-demo",
        headline: "Writing about how software gets bought, built and sold.",
        bio: "Former product lead, now writing full time for founders and operators. My readers run teams and sign contracts.",
        location: "Stockholm, Sweden",
        categories: ["B2B", "SaaS", "Product"],
        languages: ["English", "Swedish"],
        avatar: null,
        contactEmail: "jonas@example.com",
        websiteUrl: "https://example.com",
        xDmEnabled: false,
      },
      analytics: {
        linkedin: analytics(
          "Last 90 days",
          90,
          { followers: 38_600, impressions: 1_920_000, members_reached: 410_000, engagement_rate: 3.4, newsletter_subscribers: 21_400 },
          {
            seniority: [["Senior", 34], ["Manager", 22], ["Director", 14], ["Entry", 9], ["VP", 6]],
            industry: [["Software development", 38], ["IT services", 14], ["Financial services", 9], ["Venture capital", 6]],
            company_size: [["11–50", 21], ["51–200", 24], ["201–500", 14], ["1,001–5,000", 12]],
          },
        ),
        x: analytics("Last 28 days", 28, { followers: 15_100, median_impressions: 6_200, engagement_rate: 1.9 }),
      },
      collaborations: [
        collab("linkedin", {
          brandName: "Ledgerline (demo)",
          format: "newsletter",
          disclosure: "SPONSORED",
          title: "Closing the books in a day",
          description: "A sponsored deep dive on month-end close for finance teams.",
          campaignMonth: monthsAgo(1),
          posts: [{ views: 88_000, likes: 1_400, comments: 190, shares: 260 }],
        }),
      ],
      pricing: {
        enabled: true,
        note: "",
        cards: {
          linkedin: card("SEK", [rate("sponsored_post", 28_000), rate("newsletter", 45_000, { description: "Lead placement in the weekly issue." })]),
          x: card("SEK", [], "HIDDEN"),
        },
      },
      appearance: { theme: "cobalt", accent: "mono", headlineFont: "mono" },
    }),
  },
];

// ─── Writing ─────────────────────────────────────────────────────────────────

const PLATFORM_HOME: Record<PlatformKey, string> = {
  x: "https://x.com/",
  instagram: "https://www.instagram.com/",
  linkedin: "https://www.linkedin.com/",
  tiktok: "https://www.tiktok.com/",
  facebook: "https://www.facebook.com/",
  youtube: "https://www.youtube.com/",
};

async function seedDemo(spec: DemoSpec): Promise<void> {
  const result = normalizeDraft(spec.draft);
  if (!result.ok) {
    throw new Error(`${spec.username}: demo draft doesn't validate:\n${result.issues.map((i) => `  ${i.path}: ${i.message}`).join("\n")}`);
  }
  // Demo names use a prefix reserved from sign-ups, so they're set after validation.
  const kit = { ...result.kit, username: spec.username, usernameKey: usernameKey(spec.username) };
  const email = `${spec.username.replace(/\./g, "-")}@demo.invalid`;

  const existing = await db.creator.findFirst({
    where: { OR: [{ username: kit.username }, { usernameKey: kit.usernameKey }] },
    select: { isDemo: true, userId: true },
  });
  if (existing && !existing.isDemo) {
    console.warn(`Skipping ${spec.username}: a real creator already uses that name.`);
    return;
  }

  await db.$transaction(async (tx) => {
    if (existing) await tx.user.delete({ where: { id: existing.userId } });
    await tx.user.deleteMany({ where: { email } });
    await tx.slugReservation.deleteMany({ where: { usernameKey: kit.usernameKey } });
    const now = new Date();
    const user = await tx.user.create({ data: { email, emailVerifiedAt: now }, select: { id: true } });
    const creator = await tx.creator.create({
      data: { userId: user.id, username: kit.username, usernameKey: kit.usernameKey, status: "PUBLISHED", isDemo: true, publishedAt: now },
      select: { id: true },
    });
    await writeKitContent(tx, { creatorId: creator.id, userId: user.id, kit, now });

    // Demo kits never link to real people's profiles or posts: links go to the platform's home page.
    for (const p of kit.platforms) {
      await tx.socialAccount.update({
        where: { creatorId_platform: { creatorId: creator.id, platform: PLATFORM_TO_DB[p.platform] } },
        data: { profileUrl: PLATFORM_HOME[p.platform] },
      });
    }
    for (const c of kit.collaborations) {
      await tx.campaignPost.updateMany({
        where: { collaboration: { creatorId: creator.id, platform: PLATFORM_TO_DB[c.platform] } },
        data: { url: PLATFORM_HOME[c.platform] },
      });
    }
  }, KIT_TRANSACTION);
  console.info(`Seeded demo kit /@${spec.username}`);
}

async function main() {
  for (const spec of DEMOS) await seedDemo(spec);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
