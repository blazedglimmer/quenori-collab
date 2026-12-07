import "server-only";
import { cookies } from "next/headers";
import { randomToken, safeEqualHex, sha256Hex } from "./crypto";
import { db } from "./db";
import { env } from "./env";
import { rateLimit } from "./rate-limit";
import { clientIp } from "./request";

/**
 * The server-side half of a guest draft. The browser keeps the draft itself;
 * this row owns its uploads and, during publishing, the validated snapshot.
 * Cookie format: "<draftId>.<secret>"; only SHA-256(secret) is stored.
 */

const DRAFT_DAYS = 7;
const DRAFT_COOKIE = env.isProduction ? "__Host-qc_draft" : "qc_draft";

export interface GuestDraftRef {
  id: string;
  expiresAt: Date;
}

function parseCookie(value: string | undefined): { id: string; secret: string } | null {
  if (!value) return null;
  const [id, secret, ...rest] = value.split(".");
  if (!id || !secret || rest.length || id.length > 40 || secret.length < 20 || secret.length > 100) return null;
  return { id, secret };
}

/** The draft identified by this browser's cookie, if valid. Never creates one. */
export async function currentGuestDraft(): Promise<GuestDraftRef | null> {
  const parsed = parseCookie((await cookies()).get(DRAFT_COOKIE)?.value);
  if (!parsed) return null;
  const row = await db.guestDraft.findUnique({
    where: { id: parsed.id },
    select: { id: true, tokenHash: true, expiresAt: true, claimedAt: true },
  });
  if (!row || row.claimedAt || row.expiresAt.getTime() <= Date.now()) return null;
  if (!safeEqualHex(row.tokenHash, sha256Hex(parsed.secret))) return null;
  return { id: row.id, expiresAt: row.expiresAt };
}

/**
 * Returns this browser's draft, extending its lifetime, or creates one. Returns
 * null when this IP has started too many drafts recently: requests without the
 * cookie would otherwise create rows without limit.
 * Server Actions and Route Handlers only (sets a cookie).
 */
export async function ensureGuestDraft(): Promise<GuestDraftRef | null> {
  const jar = await cookies();
  const existing = await currentGuestDraft();
  const expiresAt = new Date(Date.now() + DRAFT_DAYS * 86_400_000);

  if (existing) {
    // Extend on activity, at most once an hour.
    if (expiresAt.getTime() - existing.expiresAt.getTime() > 3_600_000) {
      await db.guestDraft.update({ where: { id: existing.id }, data: { expiresAt } });
      const value = jar.get(DRAFT_COOKIE)?.value;
      if (value) setCookie(jar, value, expiresAt);
      return { id: existing.id, expiresAt };
    }
    return existing;
  }

  if (!(await rateLimit("draftCreate", await clientIp())).ok) return null;
  const secret = randomToken(32);
  const row = await db.guestDraft.create({
    data: { tokenHash: sha256Hex(secret), expiresAt },
    select: { id: true, expiresAt: true },
  });
  setCookie(jar, `${row.id}.${secret}`, expiresAt);
  return row;
}

export async function clearGuestDraftCookie(): Promise<void> {
  (await cookies()).delete(DRAFT_COOKIE);
}

function setCookie(jar: Awaited<ReturnType<typeof cookies>>, value: string, expires: Date) {
  jar.set(DRAFT_COOKIE, value, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires,
  });
}
