"use server";

import type { Prisma } from "@/generated/prisma/client";
import { parseDraft } from "@/features/draft/validate";
import type { Draft } from "@/features/draft/types";
import { db } from "@/server/db";
import { currentGuestDraft, ensureGuestDraft } from "@/server/guest-draft";
import { rateLimit } from "@/server/rate-limit";

const MAX_DRAFT_BYTES = 400_000;

/**
 * Keeps a server copy of the browser draft, tied to this browser's private
 * draft cookie, so a cleared tab or a storage hiccup doesn't lose the work.
 * Only structure is checked here; full validation happens at publish.
 */
export async function autosaveDraft(input: unknown): Promise<{ ok: boolean }> {
  const draft = parseDraft(input);
  if (!draft) return { ok: false };
  const json = JSON.stringify(draft);
  if (json.length > MAX_DRAFT_BYTES) return { ok: false };

  const guestDraft = await ensureGuestDraft();
  if (!guestDraft) return { ok: false };
  const limit = await rateLimit("autosave", `draft:${guestDraft.id}`);
  if (!limit.ok) return { ok: false };

  await db.guestDraft.update({
    where: { id: guestDraft.id },
    data: { data: JSON.parse(json) as Prisma.InputJsonValue },
  });
  return { ok: true };
}

/** The server copy for this browser, used when local storage is empty. */
export async function restoreDraft(): Promise<Draft | null> {
  const guestDraft = await currentGuestDraft();
  if (!guestDraft) return null;
  const row = await db.guestDraft.findUnique({ where: { id: guestDraft.id }, select: { data: true } });
  return row?.data ? parseDraft(row.data) : null;
}
