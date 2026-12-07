import { ensureGuestDraft } from "@/server/guest-draft";
import { jsonNoStore, readBodyCapped, tooManyRequests } from "@/server/http";
import { isMediaKind, MAX_UPLOAD_BYTES, MediaError, type MediaOwner, storeUpload } from "@/server/media";
import { rateLimit, retryMessage } from "@/server/rate-limit";
import { ipFromHeaders, isSameOrigin } from "@/server/request";
import { getSession } from "@/server/session";

/**
 * POST multipart/form-data: file, kind (AVATAR | SCREENSHOT | BRAND_LOGO | CAMPAIGN_MEDIA),
 * scope ("draft" for the guest builder, "studio" when editing a published kit).
 * Uploads are private until the kit that references them is published.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonNoStore({ error: "Cross-site uploads are not allowed." }, { status: 403 });

  const ip = ipFromHeaders(request.headers);
  const ipLimit = await rateLimit("uploadIp", ip);
  if (!ipLimit.ok) return tooManyRequests(ipLimit, retryMessage(ipLimit));

  // Multipart overhead on top of the file itself.
  const body = await readBodyCapped(request, MAX_UPLOAD_BYTES + 64 * 1024);
  if (!body) return jsonNoStore({ error: "That file is larger than 4 MB." }, { status: 413 });

  let form: FormData;
  try {
    form = await new Response(body as BodyInit, {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return jsonNoStore({ error: "Choose an image to upload." }, { status: 400 });
  }

  const file = form.get("file");
  const kind = form.get("kind");
  const scope = form.get("scope") === "studio" ? "studio" : "draft";
  if (!(file instanceof File) || file.size === 0) return jsonNoStore({ error: "Choose an image to upload." }, { status: 400 });
  if (!isMediaKind(kind)) return jsonNoStore({ error: "Unknown upload type." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return jsonNoStore({ error: "That file is larger than 4 MB." }, { status: 413 });

  let owner: MediaOwner;
  let subject: string;
  if (scope === "studio") {
    const session = await getSession();
    if (!session || session.deletedAt || !session.creator) {
      return jsonNoStore({ error: "Sign in again to upload images." }, { status: 401 });
    }
    owner = { userId: session.userId };
    subject = `user:${session.userId}`;
  } else {
    const draft = await ensureGuestDraft();
    if (!draft) return jsonNoStore({ error: "Too many new drafts from this network. Try again in an hour." }, { status: 429 });
    owner = { guestDraftId: draft.id };
    subject = `draft:${draft.id}`;
  }

  const limit = await rateLimit("upload", subject);
  if (!limit.ok) return tooManyRequests(limit, retryMessage(limit));

  try {
    const asset = await storeUpload(new Uint8Array(await file.arrayBuffer()), kind, owner);
    return jsonNoStore(
      { assetId: asset.id, url: `/api/media/${asset.id}`, width: asset.width, height: asset.height },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof MediaError) return jsonNoStore({ error: error.message }, { status: error.status });
    console.error("upload failed", error);
    return jsonNoStore({ error: "The upload failed. Please try again." }, { status: 500 });
  }
}
