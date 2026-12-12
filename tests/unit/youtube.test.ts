import { describe, expect, it } from "vitest";
import { extractFromText } from "@/features/extraction/mapper";
import { parseHandle, validatePostUrl } from "@/features/platforms/handles";
import { getMetric, PLATFORMS, platformFromSlug } from "@/features/platforms/registry";
import { PLATFORM_KEYS, PLATFORM_SLUGS } from "@/features/platforms/types";
import { normalizeDraft } from "@/features/draft/validate";
import { emptyDraft } from "@/features/draft/types";
import { isReservedUsername } from "@/lib/usernames";
import { kitPath } from "@/lib/site";

const valueOf = (result: ReturnType<typeof extractFromText>, key: string) =>
  result.metrics.find((m) => m.key === key)?.value;

// YouTube Studio: the overview shows *net* subscribers gained ("+1.2K"), and the
// sidebar shows the current total. Only the total is the audience size.
const YOUTUBE_STUDIO = `
Channel analytics
Last 28 days
Views
248.6K
Watch time (hours)
12.4K
Subscribers
+1.2K
Average view duration
4:12
Current subscribers
86,400
Audience
Geography
United States 38%
India 12%
Age
18-24 29%
25-34 41%
Gender
Female 34%
Male 66%
`;

describe("YouTube platform", () => {
  it("is registered as the sixth platform with its own route and layout", () => {
    expect(PLATFORM_KEYS).toEqual(["x", "instagram", "linkedin", "tiktok", "facebook", "youtube"]);
    expect(PLATFORM_SLUGS.youtube).toBe("youtube");
    expect(platformFromSlug("youtube")?.key).toBe("youtube");
    expect(PLATFORMS.youtube.layout).toMatchObject({ name: "channel", title: "The Channel" });
    expect(kitPath("ada", "youtube")).toBe("/youtube/ada");
    expect(isReservedUsername("youtube")).toBe(true);
  });

  it("labels the shared audience metric as subscribers and defines the requested metrics", () => {
    expect(getMetric("youtube", "followers")?.label).toBe("Subscribers");
    expect(getMetric("youtube", "avg_views")?.unit).toBe("count");
    expect(getMetric("youtube", "watch_time_hours")?.unit).toBe("count");
    expect(getMetric("youtube", "avg_view_duration")?.unit).toBe("seconds");
    expect(getMetric("youtube", "engagement_rate")?.unit).toBe("percent");
    // Layout titles stay unique so each platform keeps a distinct page.
    const titles = PLATFORM_KEYS.map((k) => PLATFORMS[k].layout.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("accepts YouTube handles and @handle links, and rejects channel IDs and foreign links", () => {
    expect(parseHandle("youtube", "@Ada.Makes")).toMatchObject({
      ok: true,
      handle: "Ada.Makes",
      normalized: "ada.makes",
      profileUrl: "https://www.youtube.com/@Ada.Makes",
    });
    expect(parseHandle("youtube", "https://www.youtube.com/@ada-makes/videos")).toMatchObject({ ok: true, handle: "ada-makes" });
    expect(parseHandle("youtube", "m.youtube.com/@ada_makes")).toMatchObject({ ok: true, handle: "ada_makes" });
    expect(parseHandle("youtube", "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv").ok).toBe(false);
    expect(parseHandle("youtube", "https://www.youtube.com/c/AdaMakes").ok).toBe(false);
    expect(parseHandle("youtube", "https://www.tiktok.com/@ada").ok).toBe(false);
    expect(parseHandle("youtube", "ab").ok).toBe(false);
    expect(parseHandle("youtube", "has space").ok).toBe(false);
    expect(parseHandle("youtube", "a".repeat(31)).ok).toBe(false);
  });

  it("validates campaign links on youtube.com and youtu.be only", () => {
    expect(validatePostUrl("youtube", "https://youtu.be/dQw4w9WgXcQ#t=1")).toEqual({ ok: true, url: "https://youtu.be/dQw4w9WgXcQ" });
    expect(validatePostUrl("youtube", "https://www.youtube.com/watch?v=abc")).toMatchObject({ ok: true });
    expect(validatePostUrl("youtube", "https://www.youtube.com/shorts/abc")).toMatchObject({ ok: true });
    expect(validatePostUrl("youtube", "https://vimeo.com/123").ok).toBe(false);
    expect(validatePostUrl("youtube", "https://youtube.com.evil.example/watch").ok).toBe(false);
  });

  it("reads YouTube Studio screenshots, ignoring net subscriber deltas", () => {
    const r = extractFromText("youtube", YOUTUBE_STUDIO);
    expect(valueOf(r, "followers")).toBe(86_400);
    expect(valueOf(r, "views")).toBe(248_600);
    expect(valueOf(r, "watch_time_hours")).toBe(12_400);
    expect(valueOf(r, "avg_view_duration")).toBe(252);
    expect(r.demographics.country?.map((c) => c.code)).toEqual(["US", "IN"]);
    expect(r.demographics.gender?.map((g) => [g.label, g.share])).toEqual([
      ["Men", 66],
      ["Women", 34],
    ]);
    expect(r.suspectedPlatform).toBeUndefined();
  });

  it("reads average views per video and flags a YouTube screenshot uploaded under another platform", () => {
    expect(valueOf(extractFromText("youtube", "Content\nAverage views per video\n18.2K"), "avg_views")).toBe(18_200);
    expect(extractFromText("tiktok", "YouTube Studio\nChannel analytics\nWatch time (hours)\n12.4K\nSubscribers\n86K").suspectedPlatform).toBe(
      "youtube",
    );
  });

  it("validates a YouTube draft with the same rules as other platforms", () => {
    const draft = emptyDraft();
    draft.platforms = ["youtube"];
    draft.accounts = { youtube: { handle: "@ada.makes", intro: "" } };
    draft.profile.displayName = "Ada";
    draft.profile.username = "ada.makes";
    const ok = normalizeDraft(draft);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.kit.platforms).toHaveLength(1);
      expect(ok.kit.platforms[0]).toMatchObject({ platform: "youtube", handle: "ada.makes", profileUrl: "https://www.youtube.com/@ada.makes" });
    }

    draft.accounts = { youtube: { handle: "https://www.youtube.com/channel/UC123", intro: "" } };
    expect(normalizeDraft(draft).ok).toBe(false);
  });
});
