import { db } from "@/server/db";
import { currentGuestDraft } from "@/server/guest-draft";
import { getSession } from "@/server/session";
import { storage } from "@/server/storage";

const ID_PATTERN = /^[a-z0-9]{20,40}$/;

const BASE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  // If the URL is opened directly, nothing in the response can execute.
  "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
} as const;

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { ...BASE_HEADERS, "Cache-Control": "private, no-store", "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * Serves an uploaded image.
 *  - PUBLIC assets of a live (published, not deleted) kit: to anyone, cacheable.
 *  - Everything else: only to the owning account or the guest draft that uploaded
 *    it. Others get 404, so private assets can't be probed.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[id]">) {
  const { id } = await ctx.params;
  if (!ID_PATTERN.test(id)) return notFound();

  const asset = await db.mediaAsset.findUnique({
    where: { id },
    select: {
      storageKey: true,
      mimeType: true,
      sha256: true,
      visibility: true,
      ownerUserId: true,
      guestDraftId: true,
      owner: {
        select: {
          deletedAt: true,
          creators: { take: 1, orderBy: { createdAt: "asc" }, select: { status: true, deletedAt: true } },
        },
      },
    },
  });
  if (!asset) return notFound();

  const creator = asset.owner?.creators[0];
  const isLivePublic =
    asset.visibility === "PUBLIC" &&
    !!asset.owner &&
    !asset.owner.deletedAt &&
    creator?.status === "PUBLISHED" &&
    !creator.deletedAt;

  if (!isLivePublic) {
    let allowed = false;
    if (asset.ownerUserId) {
      const session = await getSession();
      allowed = !!session && session.userId === asset.ownerUserId;
    }
    if (!allowed && asset.guestDraftId) {
      const draft = await currentGuestDraft();
      allowed = !!draft && draft.id === asset.guestDraftId;
    }
    if (!allowed) return notFound();
  }

  const etag = `"${asset.sha256.slice(0, 32)}"`;
  const cacheControl = isLivePublic
    ? "public, max-age=3600, stale-while-revalidate=86400"
    : "private, no-store";

  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ...BASE_HEADERS, ETag: etag, "Cache-Control": cacheControl } });
  }

  const bytes = await (await storage()).get(asset.storageKey);
  if (!bytes) return notFound();

  return new Response(bytes as BodyInit, {
    headers: {
      ...BASE_HEADERS,
      "Content-Type": asset.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `inline; filename="${id}.webp"`,
      "Cache-Control": cacheControl,
      ...(isLivePublic ? {} : { "Cross-Origin-Resource-Policy": "same-origin" }),
      ETag: etag,
    },
  });
}
