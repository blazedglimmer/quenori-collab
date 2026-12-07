/**
 * URL helpers. Every user-supplied URL that ends up in an href goes through
 * `safeHttpUrl`, which only accepts absolute http(s) URLs without credentials.
 */

const MAX_URL_LENGTH = 2048;

export function safeHttpUrl(input: string | null | undefined): URL | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  // Allow bare domains like "brand.com/campaign" by assuming https.
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname;
  // Require a dotted public-looking hostname; reject localhost and raw IPs.
  if (!host.includes(".") || host.endsWith(".") || /^[\d.]+$/.test(host) || host.startsWith("[")) {
    return null;
  }
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
  return url;
}

/** Normalises a URL for storage: https upgrade is NOT forced, but hash is dropped. */
export function normalizeUrl(input: string): string | null {
  const url = safeHttpUrl(input);
  if (!url) return null;
  url.hash = "";
  return url.toString();
}

export function hostWithoutWww(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

export function hostMatches(url: URL, hosts: readonly string[]): boolean {
  const host = hostWithoutWww(url);
  return hosts.some((h) => host === h || host.endsWith(`.${h}`));
}

/** Display form of a URL: host + path, without protocol and trailing slash. */
export function displayUrl(input: string): string {
  const url = safeHttpUrl(input);
  if (!url) return input;
  const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
  return `${hostWithoutWww(url)}${path}`;
}

/** Registrable-ish domain for a brand website (good enough for display/grouping). */
export function websiteDomain(input: string | null | undefined): string | null {
  const url = safeHttpUrl(input ?? "");
  return url ? hostWithoutWww(url) : null;
}
