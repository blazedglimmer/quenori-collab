/**
 * Quenori usernames are the single public namespace for creator URLs:
 *   collab.quenori.com/@username  and  /x|insta|linkedin|tiktok|fb/username
 *
 * - Stored lower-case, ASCII only: a–z, 0–9, ".", "_", "-".
 * - Must start and end with a letter or number; no repeated separators.
 * - A "key" (confusable skeleton) is unique across creators, so look-alikes such as
 *   "mr.beast" / "mrbeast" / "mrb3ast" cannot coexist.
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

/** Route segments and system words that can never be usernames. */
const RESERVED_WORDS = [
  // routes & infrastructure
  "api", "app", "apps", "admin", "administrator", "root", "system", "sys", "studio", "dashboard",
  "settings", "account", "accounts", "login", "logout", "signin", "signout", "signup", "register",
  "verify", "verification", "auth", "oauth", "callback", "create", "new", "edit", "explore",
  "discover", "search", "directory", "report", "reports", "media", "static", "assets", "public",
  "next", "_next", "www", "mail", "email", "smtp", "cdn", "img", "images", "files", "uploads",
  "robots", "sitemap", "favicon", "manifest", "og", "opengraph", "cron", "webhook", "webhooks",
  "health", "status", "legal", "terms", "privacy", "cookies", "security", "abuse", "help",
  "support", "contact", "about", "faq", "pricing", "blog", "press", "careers", "jobs", "docs",
  "home", "index", "u", "user", "users", "me", "you", "null", "undefined", "true", "false",
  // platform route segments
  "x", "insta", "instagram", "linkedin", "tiktok", "fb", "facebook", "twitter", "meta", "threads",
  "youtube",
  // brand & trust words
  "quenori", "collab", "quenoricollab", "official", "verified", "team", "staff", "moderator",
  "mod", "mods", "owner", "brand", "brands", "creator", "creators", "partner", "partners",
  "anonymous", "everyone", "nobody", "test", "testing", "example",
] as const;

export type UsernameCheck =
  | { ok: true; username: string; key: string }
  | { ok: false; username: string; error: string };

export function normalizeUsername(input: string): string {
  return input.normalize("NFKC").trim().replace(/^@+/, "").toLowerCase();
}

/**
 * Folds characters that are easily confused in a URL bar into one skeleton,
 * then drops separators. Used for uniqueness and reserved-word checks.
 */
export function usernameKey(username: string): string {
  return normalizeUsername(username)
    .replace(/[._-]/g, "")
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/cl/g, "d")
    .replace(/[0]/g, "o")
    .replace(/[1i|]/g, "l")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b")
    .replace(/9/g, "g");
}

const RESERVED_KEYS = new Set(RESERVED_WORDS.map((w) => usernameKey(w)));

export function isReservedUsername(username: string): boolean {
  const key = usernameKey(username);
  if (RESERVED_KEYS.has(key)) return true;
  // "demo." names belong to the clearly labelled example kits.
  if (/^demo[._-]/.test(normalizeUsername(username))) return true;
  // Block official-looking variants such as "quenori-support", "official_nike" or "admin2".
  return /quenorl|offlclal|verlfled|^admln|moderator/.test(key);
}

export function validateUsername(input: string): UsernameCheck {
  const username = normalizeUsername(input);
  if (username.length < USERNAME_MIN) {
    return { ok: false, username, error: `Use at least ${USERNAME_MIN} characters.` };
  }
  if (username.length > USERNAME_MAX) {
    return { ok: false, username, error: `Use at most ${USERNAME_MAX} characters.` };
  }
  if (!USERNAME_PATTERN.test(username)) {
    return {
      ok: false,
      username,
      error: "Use letters, numbers, dots, dashes or underscores, starting and ending with a letter or number.",
    };
  }
  if (/[._-]{2,}/.test(username)) {
    return { ok: false, username, error: "Avoid repeated dots, dashes or underscores." };
  }
  if (isReservedUsername(username)) {
    return { ok: false, username, error: "That username is reserved. Try another." };
  }
  return { ok: true, username, key: usernameKey(username) };
}

/** Suggests a username from a platform handle or display name. */
export function suggestUsername(source: string): string {
  const base = normalizeUsername(source)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9._-]+/g, "")
    .replace(/[._-]{2,}/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, USERNAME_MAX);
  return base.length >= USERNAME_MIN ? base : "";
}
