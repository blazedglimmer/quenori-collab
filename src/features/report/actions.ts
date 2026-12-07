"use server";

import { z } from "zod";
import { isValidEmail } from "@/features/draft/validate";
import { normalizeUsername } from "@/lib/usernames";
import { audit } from "@/server/audit";
import { hashIp } from "@/server/crypto";
import { db } from "@/server/db";
import { rateLimit, retryMessage } from "@/server/rate-limit";
import { clientIp } from "@/server/request";
import { REASONS_NEEDING_DETAILS, REPORT_DETAILS_MAX, REPORT_REASONS } from "./reasons";

const schema = z.object({
  username: z.string().trim().min(1).max(40),
  reason: z.enum(REPORT_REASONS),
  details: z.string().max(REPORT_DETAILS_MAX * 2),
  email: z.string().max(254),
});

export type ReportResult = { ok: true } | { ok: false; error: string; field?: "reason" | "details" | "email" };

/**
 * Files a report about a kit for moderators. Answers the same whether or not
 * the username exists, so the form can't be used to probe for accounts. The
 * reporter's IP is stored only as a keyed hash; their email only if they give it.
 */
export async function submitReport(input: unknown): Promise<ReportResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return field === "reason"
      ? { ok: false, error: "Choose what's wrong.", field: "reason" }
      : { ok: false, error: "Check the form and try again." };
  }
  const details = parsed.data.details.replace(/\r\n/g, "\n").trim();
  const email = parsed.data.email.trim().toLowerCase();
  const { reason } = parsed.data;

  if (details.length > REPORT_DETAILS_MAX) {
    return { ok: false, error: `Keep the details under ${REPORT_DETAILS_MAX.toLocaleString("en")} characters.`, field: "details" };
  }
  if (REASONS_NEEDING_DETAILS.includes(reason) && details.length < 10) {
    return { ok: false, error: "Add a few words so a moderator can look into it.", field: "details" };
  }
  if (email && !isValidEmail(email)) return { ok: false, error: "Enter a valid email address, or leave it empty.", field: "email" };

  const ip = await clientIp();
  const limit = await rateLimit("report", ip);
  if (!limit.ok) return { ok: false, error: retryMessage(limit) };

  const creator = await db.creator.findFirst({
    where: { username: normalizeUsername(parsed.data.username), deletedAt: null },
    select: { id: true },
  });
  if (creator) {
    const report = await db.report.create({
      data: {
        creatorId: creator.id,
        reason,
        details: details || null,
        reporterEmail: email || null,
        reporterIpHash: ip === "unknown" ? null : hashIp(ip),
      },
      select: { id: true },
    });
    await audit("kit.reported", { creatorId: creator.id, metadata: { reportId: report.id, reason } });
  }
  return { ok: true };
}
