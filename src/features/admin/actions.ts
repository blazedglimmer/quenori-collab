"use server";

import { refresh, updateTag } from "next/cache";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { tags } from "@/server/kits/load";
import { getSession, isAdmin } from "@/server/session";

/** The signed-in moderator's email, or null. Checked on every action; the page check isn't enough. */
async function moderator(): Promise<{ email: string; userId: string } | null> {
  const session = await getSession();
  return session && !session.deletedAt && isAdmin(session) ? { email: session.email, userId: session.userId } : null;
}

function field(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

const ID = /^[a-z0-9]{20,40}$/;

function invalidate(creatorId: string) {
  updateTag(tags.kit(creatorId));
  updateTag(tags.directory);
  updateTag(tags.sitemap);
}

/**
 * Takes a kit offline after review and closes its open reports. Explore, search
 * and the sitemap only list published kits, so the creator's discovery choice is
 * left as it is for when the kit is restored.
 */
export async function suspendKit(formData: FormData): Promise<void> {
  const mod = await moderator();
  if (!mod) return;
  const creatorId = field(formData, "creatorId", 40);
  const note = field(formData, "note", 1000);
  if (!ID.test(creatorId)) return;

  const now = new Date();
  const changed = await db.$transaction(async (tx) => {
    const creator = await tx.creator.findUnique({ where: { id: creatorId }, select: { status: true } });
    if (!creator || creator.status === "SUSPENDED") return false;
    await tx.creator.update({ where: { id: creatorId }, data: { status: "SUSPENDED" } });
    const open = await tx.report.findMany({ where: { creatorId, status: "OPEN" }, select: { id: true } });
    await tx.report.updateMany({ where: { creatorId, status: "OPEN" }, data: { status: "ACTIONED", resolvedAt: now } });
    await tx.moderationRecord.create({
      data: { creatorId, reportId: open[0]?.id ?? null, action: "SUSPEND", reason: note || null, actorEmail: mod.email },
    });
    await audit("moderation.suspended", { userId: mod.userId, creatorId, metadata: { reports: open.length } }, tx);
    return true;
  });
  if (changed) invalidate(creatorId);
  refresh();
}

/**
 * Lifts a suspension and returns the kit to the state its owner left it in: live,
 * or offline if they had unpublished it (suspension never changes `unpublishedAt`).
 */
export async function restoreKit(formData: FormData): Promise<void> {
  const mod = await moderator();
  if (!mod) return;
  const creatorId = field(formData, "creatorId", 40);
  const note = field(formData, "note", 1000);
  if (!ID.test(creatorId)) return;

  const changed = await db.$transaction(async (tx) => {
    const creator = await tx.creator.findUnique({ where: { id: creatorId }, select: { status: true, unpublishedAt: true } });
    if (!creator || creator.status !== "SUSPENDED") return false;
    await tx.creator.update({ where: { id: creatorId }, data: { status: creator.unpublishedAt ? "UNPUBLISHED" : "PUBLISHED" } });
    await tx.moderationRecord.create({ data: { creatorId, action: "RESTORE", reason: note || null, actorEmail: mod.email } });
    await audit("moderation.restored", { userId: mod.userId, creatorId }, tx);
    return true;
  });
  if (changed) invalidate(creatorId);
  refresh();
}

/** Closes a report without action. */
export async function dismissReport(formData: FormData): Promise<void> {
  const mod = await moderator();
  if (!mod) return;
  const reportId = field(formData, "reportId", 40);
  const note = field(formData, "note", 1000);
  if (!ID.test(reportId)) return;

  await db.$transaction(async (tx) => {
    const report = await tx.report.findUnique({ where: { id: reportId }, select: { creatorId: true, status: true } });
    if (!report || report.status !== "OPEN") return;
    await tx.report.update({ where: { id: reportId }, data: { status: "DISMISSED", resolvedAt: new Date() } });
    await tx.moderationRecord.create({
      data: { creatorId: report.creatorId, reportId, action: "DISMISS_REPORT", reason: note || null, actorEmail: mod.email },
    });
    await audit("moderation.report_dismissed", { userId: mod.userId, creatorId: report.creatorId, metadata: { reportId } }, tx);
  });
  refresh();
}
