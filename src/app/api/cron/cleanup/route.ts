import { timingSafeEqual } from "node:crypto";
import { runCleanup } from "@/server/cleanup";
import { env } from "@/server/env";
import { jsonNoStore } from "@/server/http";

export const maxDuration = 60;

function authorized(request: Request, secret: string): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily housekeeping (see vercel.json): expired drafts and their uploads,
 * unused images, accounts past their deletion grace period, and retention limits.
 * Vercel Cron authenticates with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  const secret = env.cronSecret();
  if (!secret) return jsonNoStore({ error: "CRON_SECRET isn't configured." }, { status: 503 });
  if (!authorized(request, secret)) return jsonNoStore({ error: "Unauthorized" }, { status: 401 });

  const started = Date.now();
  const report = await runCleanup();
  console.info("[cleanup]", JSON.stringify(report), `${Date.now() - started}ms`);
  return jsonNoStore({ ok: true, ...report, ms: Date.now() - started });
}
