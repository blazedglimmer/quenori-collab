import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { randomToken, sha256Hex } from "./crypto";
import { db } from "./db";
import { env } from "./env";

const SESSION_DAYS = 30;
const SESSION_COOKIE = env.isProduction ? "__Host-qc_session" : "qc_session";

export interface SessionCreator {
  id: string;
  username: string;
  status: "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  discoverable: boolean;
  deletedAt: Date | null;
  purgeAt: Date | null;
}

export interface Session {
  sessionId: string;
  userId: string;
  email: string;
  deletedAt: Date | null;
  purgeAt: Date | null;
  creator: SessionCreator | null;
}

/**
 * The signed-in user for this request, or null. Deduplicated per request.
 * Reads cookies, so callers render inside <Suspense> or run in actions/handlers.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length < 20 || token.length > 100) return null;

  const row = await db.session.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      user: {
        select: {
          id: true,
          email: true,
          deletedAt: true,
          purgeAt: true,
          creators: {
            take: 1,
            orderBy: { createdAt: "asc" },
            select: { id: true, username: true, status: true, discoverable: true, deletedAt: true, purgeAt: true },
          },
        },
      },
    },
  });
  if (!row || row.expiresAt.getTime() <= Date.now()) return null;

  // Touch at most hourly to avoid a write per request.
  if (Date.now() - row.lastSeenAt.getTime() > 3_600_000) {
    await db.session.update({ where: { id: row.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }

  return {
    sessionId: row.id,
    userId: row.user.id,
    email: row.user.email,
    deletedAt: row.user.deletedAt,
    purgeAt: row.user.purgeAt,
    creator: row.user.creators[0] ?? null,
  };
});

/** For pages that require sign-in. */
export async function requireSession(next = "/studio"): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
  return session;
}

/** Creates a session and sets its cookie. Server Actions and Route Handlers only. */
export async function startSession(userId: string): Promise<void> {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({ data: { userId, tokenHash: sha256Hex(token), expiresAt } });
  await db.user.update({ where: { id: userId }, data: { lastSignInAt: new Date() } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Ends the current session (this device). */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256Hex(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Signs the user out everywhere (used on account deletion). */
export async function endAllSessions(userId: string): Promise<void> {
  await db.session.deleteMany({ where: { userId } });
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export function isAdmin(session: Session | null): boolean {
  return Boolean(session && env.adminEmails().includes(session.email.toLowerCase()));
}
