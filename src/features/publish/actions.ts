"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isValidEmail, type DraftIssue } from "@/features/draft/validate";
import { safeNext } from "@/lib/safe-next";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { EmailDeliveryError, publishEmail, sendEmail, signInEmail } from "@/server/email";
import { env } from "@/server/env";
import { clearGuestDraftCookie, currentGuestDraft, ensureGuestDraft } from "@/server/guest-draft";
import { tags } from "@/server/kits/load";
import { completePublication, completeSignIn, prepareKit, stagePublication } from "@/server/kits/publish";
import { checkUsernameAvailability } from "@/server/kits/username";
import { rateLimit, retryMessage } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import { endSession, getSession, startSession } from "@/server/session";
import { checkCode, findByToken, issueVerification, verificationMessage, type VerificationRow } from "@/server/verification";

const SIGN_IN_COOKIE = env.isProduction ? "__Host-qc_signin" : "qc_signin";

export type DevDelivery = { link: string; code: string };

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase().slice(0, 254) : "";
}

function invalidateAfterPublish(usernameKey: string) {
  updateTag(tags.username(usernameKey));
  updateTag(tags.directory);
  updateTag(tags.sitemap);
}

// ─── Username ────────────────────────────────────────────────────────────────

export async function checkUsername(username: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const limit = await rateLimit("usernameCheck", await clientIp());
  if (!limit.ok) return { ok: false, error: "Too many checks. Wait a moment and try again." };
  if (typeof username !== "string") return { ok: false, error: "Enter a username." };
  const [draft, session] = await Promise.all([currentGuestDraft(), getSession()]);
  const result = await checkUsernameAvailability(username, { guestDraftId: draft?.id, creatorId: session?.creator?.id });
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

// ─── Publishing ──────────────────────────────────────────────────────────────

export type RequestPublishResult =
  | { ok: true; email: string; expiresAt: string; dev: DevDelivery | null }
  | { ok: false; error: string; issues?: DraftIssue[] };

/**
 * Validates the whole draft on the server, holds the username and emails a
 * link and code. Nothing becomes public until the email is verified.
 */
export async function requestPublish(input: { draft: unknown; email: string; attested: boolean }): Promise<RequestPublishResult> {
  if (input?.attested !== true) {
    return { ok: false, error: "Confirm that you're the creator behind these accounts, or authorised to represent them." };
  }
  const ip = await clientIp();
  const ipLimit = await rateLimit("publishIp", ip);
  if (!ipLimit.ok) return { ok: false, error: retryMessage(ipLimit) };

  const email = normalizeEmail(input?.email);
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const emailLimit = await rateLimit("publishEmail", email);
  if (!emailLimit.ok) return { ok: false, error: retryMessage(emailLimit) };

  const session = await getSession();
  if (session?.creator && !session.deletedAt) {
    return { ok: false, error: "You're signed in to an account that already has a kit. Edit it from your studio instead." };
  }

  const guestDraft = await ensureGuestDraft();
  if (!guestDraft) return { ok: false, error: "Too many new drafts from this network. Try again in an hour." };
  const prepared = await prepareKit(input?.draft, { guestDraftId: guestDraft.id });
  if (!prepared.ok) return prepared;

  await stagePublication({ guestDraftId: guestDraft.id, kit: prepared.kit, email });
  const verification = await issueVerification({ email, purpose: "PUBLISH", guestDraftId: guestDraft.id });
  const link = `${env.appUrl()}/verify?token=${verification.token}`;

  try {
    const sent = await sendEmail({
      to: email,
      ...publishEmail({ link, code: verification.code, username: prepared.kit.username }),
      idempotencyKey: `publish-${verification.id}`,
    });
    return {
      ok: true,
      email,
      expiresAt: verification.expiresAt.toISOString(),
      dev: sent.delivered ? null : { link, code: verification.code },
    };
  } catch (error) {
    if (error instanceof EmailDeliveryError) return { ok: false, error: error.message };
    throw error;
  }
}

export type VerifyResult = { ok: true; username: string } | { ok: false; error: string };

/** Same-device verification: the code from the email, bound to this browser's draft. */
export async function verifyPublishCode(code: string): Promise<VerifyResult> {
  const ip = await clientIp();
  const limit = await rateLimit("verifyIp", ip);
  if (!limit.ok) return { ok: false, error: retryMessage(limit) };

  const guestDraft = await currentGuestDraft();
  if (!guestDraft) return { ok: false, error: "Your draft session has expired. Send a new verification email." };
  const pending = await db.emailVerification.findFirst({
    where: { guestDraftId: guestDraft.id, purpose: "PUBLISH", consumedAt: null },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!pending) return { ok: false, error: "Send a verification email first." };

  const checked = await checkCode(pending.id, typeof code === "string" ? code : "");
  if (!checked.ok) return { ok: false, error: verificationMessage(checked.reason) };
  return finishPublication(checked.verification, ip);
}

async function finishPublication(verification: VerificationRow, ip: string): Promise<VerifyResult> {
  const result = await completePublication(verification, ip);
  if (!result.ok) return result;
  await startSession(result.userId);
  const guestDraft = await currentGuestDraft();
  if (!guestDraft || guestDraft.id === verification.guestDraftId) await clearGuestDraftCookie();
  invalidateAfterPublish(result.usernameKey);
  return { ok: true, username: result.username };
}

// ─── Magic links (both purposes) ─────────────────────────────────────────────

export type ConfirmLinkState = { error: string } | null;

/**
 * The /verify page posts here when the person presses the button, so link
 * scanners that merely open URLs can't consume a token.
 */
export async function confirmEmailLink(_prev: ConfirmLinkState, formData: FormData): Promise<ConfirmLinkState> {
  const ip = await clientIp();
  const limit = await rateLimit("verifyIp", ip);
  if (!limit.ok) return { error: retryMessage(limit) };

  const found = await findByToken(String(formData.get("token") ?? ""));
  if (!found.ok) return { error: verificationMessage(found.reason) };

  if (found.verification.purpose === "PUBLISH") {
    const result = await finishPublication(found.verification, ip);
    if (!result.ok) return { error: result.error };
    redirect("/studio?published=1");
  }

  const result = await completeSignIn(found.verification);
  if (!result.ok) return { error: result.error };
  await startSession(result.userId);
  await audit("account.signed_in", { userId: result.userId, metadata: { method: "link" }, ip });
  redirect(safeNext(formData.get("next")));
}

// ─── Sign-in ─────────────────────────────────────────────────────────────────

export type RequestSignInResult = { ok: true; email: string; dev: DevDelivery | null } | { ok: false; error: string };

/**
 * Sends a sign-in link and code if an account exists. The response is the same
 * either way, so the form can't be used to discover who has an account.
 */
export async function requestSignIn(input: { email: string; next?: string }): Promise<RequestSignInResult> {
  const ip = await clientIp();
  const ipLimit = await rateLimit("signInIp", ip);
  if (!ipLimit.ok) return { ok: false, error: retryMessage(ipLimit) };
  const email = normalizeEmail(input?.email);
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const emailLimit = await rateLimit("signInEmail", email);
  if (!emailLimit.ok) return { ok: false, error: retryMessage(emailLimit) };

  const jar = await cookies();
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  // Moderators (ADMIN_EMAILS) may sign in before they have a kit.
  if (!user && !env.adminEmails().includes(email)) {
    jar.delete(SIGN_IN_COOKIE);
    return { ok: true, email, dev: null };
  }

  const verification = await issueVerification({ email, purpose: "SIGN_IN" });
  jar.set(SIGN_IN_COOKIE, verification.id, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires: verification.expiresAt,
  });
  const next = safeNext(input?.next);
  const link = `${env.appUrl()}/verify?token=${verification.token}${next !== "/studio" ? `&next=${encodeURIComponent(next)}` : ""}`;
  try {
    const sent = await sendEmail({ to: email, ...signInEmail({ link, code: verification.code }), idempotencyKey: `signin-${verification.id}` });
    return { ok: true, email, dev: sent.delivered ? null : { link, code: verification.code } };
  } catch (error) {
    if (error instanceof EmailDeliveryError) return { ok: false, error: error.message };
    throw error;
  }
}

export async function verifySignInCode(input: { code: string; next?: string }): Promise<{ ok: true; next: string } | { ok: false; error: string }> {
  const ip = await clientIp();
  const limit = await rateLimit("verifyIp", ip);
  if (!limit.ok) return { ok: false, error: retryMessage(limit) };

  const jar = await cookies();
  const id = jar.get(SIGN_IN_COOKIE)?.value;
  if (!id || !/^[a-z0-9]{20,40}$/.test(id)) return { ok: false, error: verificationMessage("wrong") };
  const checked = await checkCode(id, typeof input?.code === "string" ? input.code : "");
  if (!checked.ok) return { ok: false, error: verificationMessage(checked.reason) };

  const result = await completeSignIn(checked.verification);
  if (!result.ok) return result;
  jar.delete(SIGN_IN_COOKIE);
  await startSession(result.userId);
  await audit("account.signed_in", { userId: result.userId, metadata: { method: "code" }, ip });
  return { ok: true, next: safeNext(input?.next) };
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/");
}
