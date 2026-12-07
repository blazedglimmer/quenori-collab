import { PLATFORM_SLUGS, type PlatformKey } from "@/features/platforms/types";

const rawUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const SITE = {
  name: "Quenori Collab",
  url: rawUrl.replace(/\/+$/, ""),
  parentName: "Quenori",
  parentUrl: "https://quenori.com",
  tagline: "Your audience is your portfolio.",
  description:
    "Turn your audience insights, brand collaborations and social presence into one professional media kit. Free to create. Easy to share.",
} as const;

export function absoluteUrl(path = "/"): string {
  return `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Public path of a kit: the unified page, or one platform's page. */
export function kitPath(username: string, platform?: PlatformKey): string {
  return platform ? `/${PLATFORM_SLUGS[platform]}/${username}` : `/@${username}`;
}

export function kitUrl(username: string, platform?: PlatformKey): string {
  return absoluteUrl(kitPath(username, platform));
}

/** Host + path without protocol, for display ("collab.quenori.com/@maya"). */
export function displayKitUrl(username: string, platform?: PlatformKey): string {
  return `${SITE.url.replace(/^https?:\/\//, "")}${kitPath(username, platform)}`;
}
