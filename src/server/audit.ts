import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { hashIp } from "./crypto";
import { db } from "./db";

type AuditClient = Pick<Prisma.TransactionClient, "auditLog">;

export type AuditAction =
  | "kit.published"
  | "kit.updated"
  | "kit.unpublished"
  | "kit.republished"
  | "kit.username_changed"
  | "kit.discoverable_changed"
  | "kit.reported"
  | "account.signed_in"
  | "account.deleted"
  | "account.restored"
  | "account.purged"
  | "moderation.suspended"
  | "moderation.restored"
  | "moderation.report_dismissed";

/** Append-only record of a sensitive change. Never stores raw IPs or emails. */
export async function audit(
  action: AuditAction,
  entry: { userId?: string | null; creatorId?: string | null; metadata?: Prisma.InputJsonValue; ip?: string | null },
  client: AuditClient = db,
): Promise<void> {
  await client.auditLog.create({
    data: {
      action,
      userId: entry.userId ?? null,
      creatorId: entry.creatorId ?? null,
      metadata: entry.metadata,
      ipHash: entry.ip && entry.ip !== "unknown" ? hashIp(entry.ip) : null,
    },
  });
}
