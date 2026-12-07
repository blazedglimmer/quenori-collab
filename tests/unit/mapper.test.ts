import { describe, expect, it } from "vitest";
import { extractFromText } from "@/features/extraction/mapper";

const valueOf = (result: ReturnType<typeof extractFromText>, key: string) =>
  result.metrics.find((m) => m.key === key)?.value;

// Label above value, deltas below the value.
const X_OVERVIEW = `
Account overview
Last 28 days
Impressions
1.2M
+12.4%
Engagement rate
2.8%
Engagements
33.6K
Profile visits
4,210
New follows
1,032
Verified followers
5,402
Followers
84.3K
`;

// Value above label (Instagram Insights overview + audience).
const INSTAGRAM_INSIGHTS = `
Insights
Last 30 days
Oct 6 - Nov 4
Overview
48,213
Accounts reached
+18.2%
3,902
Accounts engaged
-2.1%
62.4K
Total followers
+1.1%
Audience
Top locations
Cities | Countries
United States 31.4%
India 18.2%
United Kingdom 9.8%
Brazil 6.1%
Age range
18-24 22.1%
25-34 41.5%
35-44 19.8%
Gender
Women 63.2%
Men 36.8%
`;

const TIKTOK_ANALYTICS = `
Analytics
Overview
Last 7 days
Video views
182.4K
Profile views
3,212
Likes
21.9K
Comments
804
Followers
45.6K
Average watch time
12.4s
Gender
Female
58%
Male
42%
Age
18 - 24 47%
25 - 34 31%
Top countries/regions
United States 41%
Canada 9%
`;

const LINKEDIN_DEMOGRAPHICS = `
Followers
3,412
Impressions
24,512
Job titles
Software Engineer 12.1%
Product Manager 8.4%
Seniority
Senior 41%
Entry 22%
Industries
Software Development 38%
IT Services and IT Consulting 14%
Company size
10,001+ employees 27%
Locations
India 44%
United States 21%
`;

describe("extractFromText", () => {
  it("maps an X overview with values below labels", () => {
    const r = extractFromText("x", X_OVERVIEW);
    expect(valueOf(r, "impressions")).toBe(1_200_000);
    expect(valueOf(r, "engagement_rate")).toBe(2.8);
    expect(valueOf(r, "engagements")).toBe(33_600);
    expect(valueOf(r, "profile_visits")).toBe(4210);
    expect(valueOf(r, "verified_followers")).toBe(5402);
    expect(valueOf(r, "followers")).toBe(84_300);
    expect(r.period?.label).toBe("Last 28 days");
    expect(r.suspectedPlatform).toBeUndefined();
  });

  it("maps Instagram insights with values above labels and audience splits", () => {
    const r = extractFromText("instagram", INSTAGRAM_INSIGHTS);
    expect(valueOf(r, "accounts_reached")).toBe(48_213);
    expect(valueOf(r, "accounts_engaged")).toBe(3902);
    expect(valueOf(r, "followers")).toBe(62_400);
    expect(r.demographics.country?.map((c) => [c.code, c.share])).toEqual([
      ["US", 31.4],
      ["IN", 18.2],
      ["GB", 9.8],
      ["BR", 6.1],
    ]);
    expect(r.demographics.age?.map((a) => a.label)).toEqual(["25–34", "18–24", "35–44"]);
    expect(r.demographics.gender).toEqual([
      expect.objectContaining({ label: "Women", share: 63.2 }),
      expect.objectContaining({ label: "Men", share: 36.8 }),
    ]);
    expect(r.context).toContain("Insights");
  });

  it("maps TikTok analytics including watch time and split label/percent lines", () => {
    const r = extractFromText("tiktok", TIKTOK_ANALYTICS);
    expect(valueOf(r, "video_views")).toBe(182_400);
    expect(valueOf(r, "profile_views")).toBe(3212);
    expect(valueOf(r, "likes")).toBe(21_900);
    expect(valueOf(r, "followers")).toBe(45_600);
    expect(valueOf(r, "avg_watch_time")).toBe(12.4);
    expect(r.demographics.gender?.map((g) => [g.label, g.share])).toEqual([
      ["Women", 58],
      ["Men", 42],
    ]);
    expect(r.demographics.age?.map((a) => a.label)).toEqual(["18–24", "25–34"]);
    expect(r.demographics.country?.map((c) => c.code)).toEqual(["US", "CA"]);
  });

  it("maps LinkedIn professional demographics into their own dimensions", () => {
    const r = extractFromText("linkedin", LINKEDIN_DEMOGRAPHICS);
    expect(valueOf(r, "followers")).toBe(3412);
    expect(valueOf(r, "impressions")).toBe(24_512);
    expect(r.demographics.job_function?.map((j) => j.label)).toEqual(["Software Engineer", "Product Manager"]);
    expect(r.demographics.seniority?.map((s) => s.label)).toEqual(["Senior", "Entry"]);
    expect(r.demographics.industry?.[0]?.label).toBe("Software Development");
    expect(r.demographics.company_size?.[0]?.label).toBe("10,001+ employees");
    expect(r.demographics.country?.map((c) => c.code)).toEqual(["IN", "US"]);
  });

  it("only returns dimensions the platform supports", () => {
    const r = extractFromText("x", INSTAGRAM_INSIGHTS);
    expect(r.demographics.city).toBeUndefined();
    expect(r.suspectedPlatform).toBe("instagram");
  });

  it("ignores day numbers in date ranges", () => {
    const r = extractFromText("facebook", "Reach\nNov 1 - Nov 28\n12.9K");
    expect(valueOf(r, "reach")).toBe(12_900);
  });

  it("returns nothing rather than guessing on unrelated text", () => {
    const r = extractFromText("instagram", "Hello world\nThis is a photo of a cat");
    expect(r.metrics).toEqual([]);
    expect(r.demographics).toEqual({});
  });
});
