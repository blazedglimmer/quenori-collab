import { z } from "zod";
import { PLATFORM_KEYS } from "@/features/platforms/types";
import { normalizeUsername } from "@/lib/usernames";
import { hmacHex } from "@/server/crypto";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { readBodyCapped } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { ipFromHeaders, isProbablyBot, isSameOrigin } from "@/server/request";
import { getSession } from "@/server/session";

const viewSchema = z.object({
  username: z.string().min(1).max(40),
  surface: z.enum(["index", ...PLATFORM_KEYS]),
  referrer: z.string().max(2048).nullish(),
});

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

function referrerHost(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === new URL(env.appUrl()).hostname.replace(/^www\./, "")) return null;
    return host.slice(0, 253);
  } catch {
    return null;
  }
}

/**
 * Counts at most one view per visitor, surface and day. The visitor hash is an
 * HMAC of the day, IP and user agent: it can't be reversed, and changes daily.
 * Always answers 204 so the endpoint reveals nothing about kits or limits.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return done();
  const ua = request.headers.get("user-agent") ?? "";
  if (isProbablyBot(ua)) return done();

  const raw = await readBodyCapped(request, 4096);
  if (!raw) return done();
  let parsed;
  try {
    parsed = viewSchema.safeParse(JSON.parse(new TextDecoder().decode(raw)));
  } catch {
    return done();
  }
  if (!parsed.success) return done();

  const ip = ipFromHeaders(request.headers);
  if (!(await rateLimit("views", ip)).ok) return done();

  const creator = await db.creator.findFirst({
    where: { username: normalizeUsername(parsed.data.username), status: "PUBLISHED", deletedAt: null },
    select: { id: true, userId: true },
  });
  if (!creator) return done();

  // Owners browsing their own kit don't inflate their numbers.
  const session = await getSession();
  if (session?.userId === creator.userId) return done();

  const now = new Date();
  const dayKey = now.toISOString().slice(0, 10);
  const country = request.headers.get("x-vercel-ip-country");

  await db.profileViewEvent.createMany({
    data: [
      {
        creatorId: creator.id,
        surface: parsed.data.surface,
        visitorHash: hmacHex(`${dayKey}|${ip}|${ua}`, "visitor"),
        day: new Date(`${dayKey}T00:00:00.000Z`),
        referrerHost: referrerHost(parsed.data.referrer),
        country: country && /^[A-Z]{2}$/.test(country) ? country : null,
      },
    ],
    skipDuplicates: true,
  });
  return done();
}
