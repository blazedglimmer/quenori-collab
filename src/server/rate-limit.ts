import "server-only";
import { hmacHex } from "./crypto";
import { db } from "./db";

/**
 * Fixed-window rate limits stored in Postgres (one atomic upsert per check).
 * Keys are HMAC'd so the table never holds raw emails or IP addresses.
 */
export const RATE_LIMITS = {
  upload: { limit: 60, windowSeconds: 3600 },
  uploadIp: { limit: 150, windowSeconds: 3600 },
  publishIp: { limit: 8, windowSeconds: 3600 },
  publishEmail: { limit: 4, windowSeconds: 3600 },
  verifyIp: { limit: 30, windowSeconds: 3600 },
  signInIp: { limit: 8, windowSeconds: 3600 },
  signInEmail: { limit: 4, windowSeconds: 900 },
  usernameCheck: { limit: 60, windowSeconds: 60 },
  report: { limit: 5, windowSeconds: 3600 },
  views: { limit: 300, windowSeconds: 3600 },
  ai: { limit: 10, windowSeconds: 3600 },
  aiDaily: { limit: 30, windowSeconds: 86_400 },
  save: { limit: 60, windowSeconds: 3600 },
  autosave: { limit: 360, windowSeconds: 3600 },
  /** New guest drafts per IP: a browser needs one; scripts without cookies would need many. */
  draftCreate: { limit: 60, windowSeconds: 3600 },
  studio: { limit: 30, windowSeconds: 3600 },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

export async function rateLimit(name: RateLimitName, subject: string): Promise<RateLimitResult> {
  const { limit, windowSeconds } = RATE_LIMITS[name];
  const key = `${name}:${hmacHex(subject, "rate-limit").slice(0, 48)}`;
  // Prisma stores DateTime as UTC wall time in `timestamp(3)` columns, so compare
  // against timezone('UTC', now()) rather than the session-zone now().
  const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
    VALUES (${key}, 1, timezone('UTC', now()) + make_interval(secs => ${windowSeconds}::int))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimitBucket"."resetAt" <= timezone('UTC', now()) THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= timezone('UTC', now()) THEN EXCLUDED."resetAt" ELSE "RateLimitBucket"."resetAt" END
    RETURNING "count", "resetAt"
  `;
  const row = rows[0];
  const count = Number(row?.count ?? 1);
  const resetAt = row?.resetAt ?? new Date(Date.now() + windowSeconds * 1000);
  return {
    ok: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)),
  };
}

export function retryMessage(result: RateLimitResult): string {
  const minutes = Math.ceil(result.retryAfterSeconds / 60);
  return minutes <= 1 ? "Too many attempts. Try again in a minute." : `Too many attempts. Try again in ${minutes} minutes.`;
}
