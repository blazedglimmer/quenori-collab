"use client";

import type { DraftImage } from "@/features/draft/types";

export type UploadKind = "AVATAR" | "SCREENSHOT" | "BRAND_LOGO" | "CAMPAIGN_MEDIA";

/** Browser-side bounds; the server applies its own (smaller) limits again. */
const BOUNDS: Record<UploadKind, { width: number; height: number; quality: number; keepAlpha: boolean }> = {
  AVATAR: { width: 1024, height: 1024, quality: 0.9, keepAlpha: false },
  BRAND_LOGO: { width: 512, height: 512, quality: 0.92, keepAlpha: true },
  CAMPAIGN_MEDIA: { width: 1600, height: 2000, quality: 0.86, keepAlpha: false },
  SCREENSHOT: { width: 1600, height: 4800, quality: 0.9, keepAlpha: false },
};

const MAX_SOURCE_BYTES = 40 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ACCEPTED = /^image\/(jpeg|png|webp|gif|avif|heic|heif)$/i;

export const ACCEPT_ATTR = "image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif";

export class UploadError extends Error {}

async function decode(file: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new UploadError("Your browser can't open this image. Export it as JPEG or PNG and try again.");
  }
}

async function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Re-encodes an image in the browser: applies orientation, fits it within the
 * kind's bounds and drops metadata (such as GPS location) before upload.
 */
export async function prepareImage(file: File, kind: UploadKind): Promise<{ blob: Blob; width: number; height: number }> {
  if (file.type && !ACCEPTED.test(file.type)) throw new UploadError("Choose a JPEG, PNG, WebP, GIF or AVIF image.");
  if (file.size > MAX_SOURCE_BYTES) throw new UploadError("That file is too large. Choose an image under 40 MB.");

  const bitmap = await decode(file);
  const bounds = BOUNDS[kind];
  const scale = Math.min(1, bounds.width / bitmap.width, bounds.height / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new UploadError("Your browser couldn't process this image.");
  if (!bounds.keepAlpha) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  let blob = await encode(canvas, "image/webp", bounds.quality);
  // Some browsers can't encode WebP and silently return PNG.
  if (!blob || blob.type !== "image/webp") {
    blob = await encode(canvas, bounds.keepAlpha ? "image/png" : "image/jpeg", bounds.quality);
  }
  if (!blob) throw new UploadError("Your browser couldn't process this image.");
  if (blob.size > MAX_UPLOAD_BYTES) {
    blob = await encode(canvas, "image/jpeg", 0.75);
    if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new UploadError("This image is still larger than 4 MB after compression. Try a smaller one.");
  }
  return { blob, width, height };
}

export async function uploadImage(blob: Blob, kind: UploadKind, scope: "draft" | "studio", signal?: AbortSignal): Promise<DraftImage> {
  const form = new FormData();
  const ext = blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : "webp";
  form.set("file", blob, `upload.${ext}`);
  form.set("kind", kind);
  form.set("scope", scope);
  let res: Response;
  try {
    res = await fetch("/api/uploads", { method: "POST", body: form, credentials: "same-origin", signal });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new UploadError("The upload failed. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => null)) as
    | { assetId: string; url: string; width: number; height: number; error?: undefined }
    | { error: string }
    | null;
  if (!res.ok || !data || "error" in data) {
    throw new UploadError((data && "error" in data && data.error) || "The upload failed. Please try again.");
  }
  return { assetId: data.assetId, url: data.url, width: data.width, height: data.height };
}

/** Prepare and upload in one go. */
export async function processAndUpload(file: File, kind: UploadKind, scope: "draft" | "studio"): Promise<DraftImage> {
  const { blob } = await prepareImage(file, kind);
  return uploadImage(blob, kind, scope);
}
