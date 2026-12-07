import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { VerificationPurpose } from "@/generated/prisma/enums";
import { hmacHex, randomCode, randomToken, safeEqualHex, sha256Hex } from "./crypto";
import { db } from "./db";

/**
 * Email verification for publishing and sign-in. Each request issues a magic
 * link token and a six-digit code; both are stored only as hashes. Issuing a new
 * one expires earlier ones for the same draft or email.
 */

export const VERIFICATION_TTL_MS: Record<VerificationPurpose, number> = {
  PUBLISH: 30 * 60_000,
  SIGN_IN: 15 * 60_000,
};
export const MAX_CODE_ATTEMPTS = 5;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{40,64}$/;

function codeHash(code: string, tokenHash: string): string {
  return hmacHex(`${tokenHash}:${code}`, "verification-code");
}

export async function issueVerification(args: {
  email: string;
  purpose: VerificationPurpose;
  guestDraftId?: string | null;
}): Promise<{ id: string; token: string; code: string; expiresAt: Date }> {
  const now = new Date();
  await db.emailVerification.updateMany({
    where: args.guestDraftId
      ? { guestDraftId: args.guestDraftId, consumedAt: null, expiresAt: { gt: now } }
      : { email: args.email, purpose: args.purpose, consumedAt: null, expiresAt: { gt: now } },
    data: { expiresAt: now },
  });

  const token = randomToken(32);
  const code = randomCode();
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS[args.purpose]);
  const row = await db.emailVerification.create({
    data: {
      email: args.email,
      purpose: args.purpose,
      tokenHash,
      codeHash: codeHash(code, tokenHash),
      guestDraftId: args.guestDraftId ?? null,
      expiresAt,
    },
    select: { id: true },
  });
  return { id: row.id, token, code, expiresAt };
}

export type VerificationRow = Prisma.EmailVerificationGetPayload<{
  select: { id: true; email: true; purpose: true; guestDraftId: true; expiresAt: true; consumedAt: true };
}>;

const rowSelect = { id: true, email: true, purpose: true, guestDraftId: true, expiresAt: true, consumedAt: true } as const;

export type LookupResult =
  | { ok: true; verification: VerificationRow }
  | { ok: false; reason: "invalid" | "expired" | "used" | "locked" | "wrong" };

/** Finds a verification by its magic-link token without consuming it. */
export async function findByToken(token: string): Promise<LookupResult> {
  if (!TOKEN_PATTERN.test(token)) return { ok: false, reason: "invalid" };
  const row = await db.emailVerification.findUnique({ where: { tokenHash: sha256Hex(token) }, select: rowSelect });
  if (!row) return { ok: false, reason: "invalid" };
  if (row.consumedAt) return { ok: false, reason: "used" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };
  return { ok: true, verification: row };
}

/**
 * Checks a six-digit code against a specific verification. The attempt is
 * counted atomically before comparing, so concurrent guesses can't exceed the cap.
 */
export async function checkCode(verificationId: string, code: string): Promise<LookupResult> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return { ok: false, reason: "wrong" };
  const now = new Date();
  const counted = await db.emailVerification.updateMany({
    where: { id: verificationId, consumedAt: null, expiresAt: { gt: now }, attempts: { lt: MAX_CODE_ATTEMPTS } },
    data: { attempts: { increment: 1 } },
  });
  const row = await db.emailVerification.findUnique({
    where: { id: verificationId },
    select: { ...rowSelect, attempts: true, tokenHash: true, codeHash: true },
  });
  if (!row) return { ok: false, reason: "invalid" };
  if (counted.count === 0) {
    if (row.consumedAt) return { ok: false, reason: "used" };
    if (row.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: "expired" };
    return { ok: false, reason: "locked" };
  }
  if (!safeEqualHex(codeHash(clean, row.tokenHash), row.codeHash)) {
    return { ok: false, reason: row.attempts >= MAX_CODE_ATTEMPTS ? "locked" : "wrong" };
  }
  return {
    ok: true,
    verification: {
      id: row.id,
      email: row.email,
      purpose: row.purpose,
      guestDraftId: row.guestDraftId,
      expiresAt: row.expiresAt,
      consumedAt: row.consumedAt,
    },
  };
}

/** Marks a verification used, inside the transaction that acts on it. */
export async function consumeVerification(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
  const result = await tx.emailVerification.updateMany({
    where: { id, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() },
  });
  return result.count === 1;
}

export function verificationMessage(reason: Exclude<LookupResult, { ok: true }>["reason"]): string {
  switch (reason) {
    case "wrong":
      return "That code isn't right. Check the email and try again.";
    case "locked":
      return "Too many wrong codes. Request a new email to try again.";
    case "expired":
      return "This link or code has expired. Request a new one.";
    case "used":
      return "This link or code has already been used.";
    case "invalid":
      return "This link isn't valid. Request a new one.";
  }
}
