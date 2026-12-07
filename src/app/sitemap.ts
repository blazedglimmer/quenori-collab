import type { MetadataRoute } from "next";
import { absoluteUrl, kitUrl } from "@/lib/site";
import { getSitemapEntries } from "@/server/kits/load";

/** Site pages plus kits whose creators opted in to discovery. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const kits = await getSitemapEntries();
  return [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/create"), changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/explore"), changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms"), changeFrequency: "yearly", priority: 0.2 },
    ...kits.flatMap((kit) => [
      { url: kitUrl(kit.username), lastModified: kit.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 },
      ...kit.platforms.map((platform) => ({
        url: kitUrl(kit.username, platform),
        lastModified: kit.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ]),
  ];
}
