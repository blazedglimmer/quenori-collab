import "server-only";
import { Resend } from "resend";
import { env } from "./env";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export type SendResult = { delivered: true } | { delivered: false; reason: "development" };

export class EmailDeliveryError extends Error {
  constructor() {
    super("We couldn't send the email. Please try again in a moment.");
    this.name = "EmailDeliveryError";
  }
}

let client: Resend | null = null;

/**
 * Sends through Resend. Without RESEND_API_KEY in development, the message is
 * printed to the server console instead and the caller is told it wasn't
 * delivered (so the UI can offer the development shortcut). Production refuses
 * to run without a key.
 */
export async function sendEmail(message: OutgoingEmail): Promise<SendResult> {
  const { apiKey, from } = env.email();
  if (!apiKey) {
    if (env.isProduction) throw new Error("RESEND_API_KEY is required in production.");
    console.info(`\n[email · development, not sent]\nTo: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`);
    return { delivered: false, reason: "development" };
  }
  client ??= new Resend(apiKey);
  const { error } = await client.emails.send(
    { from, to: message.to, subject: message.subject, html: message.html, text: message.text },
    message.idempotencyKey ? { idempotencyKey: message.idempotencyKey } : undefined,
  );
  if (error) {
    console.error("email delivery failed", error.name, error.message);
    throw new EmailDeliveryError();
  }
  return { delivered: true };
}

// ─── Templates ───────────────────────────────────────────────────────────────

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout({ preheader, heading, body, cta, code, footer }: {
  preheader: string;
  heading: string;
  body: string;
  cta: { label: string; url: string };
  code: string;
  footer: string;
}): string {
  const spacedCode = code.split("").join(" ");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:#f1ede4;color:#121212;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1ede4;padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#f8f6f1;border:1px solid #121212">
<tr><td style="padding:20px 28px;border-bottom:1px solid #121212;font-size:13px;letter-spacing:.08em;text-transform:uppercase;font-weight:700">Quenori <span style="color:#b83a0e">Collab</span></td></tr>
<tr><td style="padding:32px 28px 8px">
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:30px;line-height:1.1">${escapeHtml(heading)}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.55;color:#2b2a28">${escapeHtml(body)}</p>
<a href="${escapeHtml(cta.url)}" style="display:inline-block;background:#121212;color:#f8f6f1;text-decoration:none;font-weight:600;font-size:16px;padding:14px 22px">${escapeHtml(cta.label)}</a>
</td></tr>
<tr><td style="padding:24px 28px 8px">
<p style="margin:0 0 8px;font-size:13px;color:#66625b">Or enter this code on the page you came from:</p>
<p style="margin:0;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:28px;letter-spacing:.12em;font-weight:700">${escapeHtml(spacedCode)}</p>
</td></tr>
<tr><td style="padding:24px 28px 28px;font-size:13px;line-height:1.5;color:#66625b">${escapeHtml(footer)}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#66625b">Quenori Collab · collab.quenori.com</p>
</td></tr></table></body></html>`;
}

export function publishEmail({ link, code, username }: { link: string; code: string; username: string }) {
  const subject = `Confirm your email to publish @${username}`;
  const body = `You're one step from publishing your media kit at collab.quenori.com/@${username}. Confirm this is your email address and your kit goes live.`;
  const footer =
    "The link and code expire in 30 minutes and work once. If you didn't create a media kit on Quenori Collab, ignore this email and nothing will be published.";
  return {
    subject,
    html: layout({ preheader: `Your code is ${code}`, heading: "Publish your media kit", body, cta: { label: "Confirm and publish", url: link }, code, footer }),
    text: `${body}\n\nConfirm and publish: ${link}\n\nOr enter this code: ${code}\n\n${footer}`,
  };
}

export function signInEmail({ link, code }: { link: string; code: string }) {
  const subject = "Your Quenori Collab sign-in link";
  const body = "Use this link to sign in and manage your media kit.";
  const footer =
    "The link and code expire in 15 minutes and work once. If you didn't ask to sign in, you can ignore this email; your account is safe.";
  return {
    subject,
    html: layout({ preheader: `Your code is ${code}`, heading: "Sign in to your kit", body, cta: { label: "Sign in", url: link }, code, footer }),
    text: `${body}\n\nSign in: ${link}\n\nOr enter this code: ${code}\n\n${footer}`,
  };
}
