import { hostMatches, safeHttpUrl } from "@/lib/urls";
import { PLATFORMS } from "./registry";
import type { PlatformKey } from "./types";

export type HandleResult =
  | { ok: true; handle: string; normalized: string; profileUrl: string }
  | { ok: false; error: string };

/**
 * Accepts "@handle", "handle" or a pasted profile URL and returns the validated handle.
 * The stored display form keeps the creator's capitalisation; `normalized` is lower-case.
 */
export function parseHandle(platform: PlatformKey, input: string): HandleResult {
  const def = PLATFORMS[platform];
  const raw = input.normalize("NFKC").trim();
  if (!raw) return { ok: false, error: `Enter your ${def.name} handle.` };

  let candidate = raw;
  const looksLikeUrl = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}\//i.test(raw) || /^https?:\/\//i.test(raw);
  if (looksLikeUrl) {
    const url = safeHttpUrl(raw);
    if (!url || !hostMatches(url, def.profileHosts)) {
      return { ok: false, error: `That doesn't look like a ${def.name} profile link.` };
    }
    const segments = url.pathname.split("/").filter(Boolean);
    candidate = extractFromPath(platform, segments) ?? "";
    if (!candidate) return { ok: false, error: `We couldn't find a handle in that ${def.name} link.` };
  }

  candidate = candidate.replace(/^@+/, "");
  if (!def.handlePattern.test(candidate)) {
    return { ok: false, error: def.handleHint };
  }
  return {
    ok: true,
    handle: candidate,
    normalized: candidate.toLowerCase(),
    profileUrl: def.profileUrl(candidate),
  };
}

function extractFromPath(platform: PlatformKey, segments: string[]): string | null {
  const [first, second] = segments;
  switch (platform) {
    case "linkedin":
      return first === "in" && second ? second : null;
    case "tiktok":
      return first?.startsWith("@") ? first.slice(1) : null;
    case "facebook":
      if (!first || first === "profile.php" || first === "pages" || first === "groups") return null;
      return first;
    case "youtube":
      // Only the @handle form names a handle; /channel/UC…, /c/… and /user/… don't.
      return first?.startsWith("@") ? first.slice(1) : null;
    default:
      return first ?? null;
  }
}

export type PostUrlResult = { ok: true; url: string } | { ok: false; error: string };

/** Validates a campaign post link: must be http(s) and belong to the campaign's platform. */
export function validatePostUrl(platform: PlatformKey, input: string): PostUrlResult {
  const def = PLATFORMS[platform];
  const url = safeHttpUrl(input);
  if (!url) return { ok: false, error: "Enter a full link that starts with https://" };
  if (!hostMatches(url, def.postHosts)) {
    return { ok: false, error: `Use a link to the original ${def.name} post.` };
  }
  url.hash = "";
  return { ok: true, url: url.toString() };
}
