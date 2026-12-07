import "server-only";
import sharp from "sharp";
import type { MediaKind } from "@/generated/prisma/enums";
import { randomToken, sha256Hex } from "./crypto";
import { db } from "./db";
import { storage } from "./storage";

export const MEDIA_KINDS = ["AVATAR", "SCREENSHOT", "BRAND_LOGO", "CAMPAIGN_MEDIA"] as const satisfies readonly MediaKind[];

export function isMediaKind(value: unknown): value is MediaKind {
  return typeof value === "string" && (MEDIA_KINDS as readonly string[]).includes(value);
}

/**
 * Upper bound for a single upload, under Vercel's 4.5 MB request-body limit.
 * The builder compresses images in the browser before sending.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** Decompression-bomb guard. */
const MAX_INPUT_PIXELS = 50_000_000;
/** Storage quotas, on top of rate limits. */
const MAX_ASSETS_PER_DRAFT = 120;
const MAX_ASSETS_PER_USER = 400;

interface Spec {
  width: number;
  height: number;
  fit: "cover" | "inside";
  quality: number;
  /** Smallest acceptable short edge of the original. */
  minEdge: number;
}

/**
 * Output bounds per kind. Screenshots allow tall images (scrolling captures) so
 * their text stays legible.
 */
export const MEDIA_SPECS: Record<MediaKind, Spec> = {
  AVATAR: { width: 512, height: 512, fit: "cover", quality: 82, minEdge: 64 },
  BRAND_LOGO: { width: 256, height: 256, fit: "inside", quality: 90, minEdge: 16 },
  CAMPAIGN_MEDIA: { width: 1200, height: 1600, fit: "inside", quality: 80, minEdge: 120 },
  SCREENSHOT: { width: 1600, height: 4800, fit: "inside", quality: 86, minEdge: 240 },
};

export class MediaError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "MediaError";
  }
}

type SniffedType = "image/jpeg" | "image/png" | "image/webp" | "image/gif" | "image/avif" | "image/heic";

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/** Identifies an image by its magic bytes; the client-declared type is ignored. */
export function sniffImageType(bytes: Uint8Array): SniffedType | null {
  if (bytes.length < 16) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(bytes, 0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "image/webp";
  if (ascii(bytes, 0, 6) === "GIF87a" || ascii(bytes, 0, 6) === "GIF89a") return "image/gif";
  if (ascii(bytes, 4, 4) === "ftyp") {
    const boxSize = Math.min(((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0, bytes.length, 64);
    const brands: string[] = [ascii(bytes, 8, 4)];
    for (let i = 16; i + 4 <= boxSize; i += 4) brands.push(ascii(bytes, i, 4));
    if (brands.some((b) => b === "avif" || b === "avis")) return "image/avif";
    if (brands.some((b) => b === "heic" || b === "heix" || b === "hevc" || b === "heim" || b === "heis")) return "image/heic";
  }
  return null;
}

export interface ProcessedImage {
  data: Uint8Array;
  width: number;
  height: number;
  mimeType: "image/webp";
}

/**
 * Decodes, auto-orients, resizes and re-encodes to WebP. Re-encoding drops all
 * metadata (EXIF location, camera data) and anything that isn't pixels.
 */
export async function processImage(input: Uint8Array, kind: MediaKind): Promise<ProcessedImage> {
  if (input.byteLength > MAX_UPLOAD_BYTES) throw new MediaError("That file is larger than 4 MB.", 413);
  const type = sniffImageType(input);
  if (type === "image/heic") {
    throw new MediaError("HEIC photos aren't supported yet. Export the image as JPEG or PNG and try again.", 415);
  }
  if (!type) throw new MediaError("Upload a JPEG, PNG, WebP, GIF or AVIF image.", 415);

  const spec = MEDIA_SPECS[kind];
  const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error", animated: false });

  let width: number;
  let height: number;
  try {
    const meta = await image.metadata();
    width = meta.width ?? 0;
    height = meta.height ?? 0;
  } catch {
    throw new MediaError("This image couldn't be read. Try exporting it again as PNG or JPEG.", 422);
  }
  if (!width || !height) throw new MediaError("This image couldn't be read.", 422);
  if (Math.min(width, height) < spec.minEdge) {
    throw new MediaError(`This image is too small. Use one at least ${spec.minEdge}px on its shorter side.`, 422);
  }
  if (Math.max(width, height) / Math.min(width, height) > 12) {
    throw new MediaError("This image is unusually long or narrow. Crop it and try again.", 422);
  }

  try {
    const { data, info } = await image
      .rotate()
      .resize({
        width: spec.width,
        height: spec.height,
        fit: spec.fit,
        position: spec.fit === "cover" ? sharp.strategy.attention : undefined,
        withoutEnlargement: true,
      })
      .webp({ quality: spec.quality, alphaQuality: 100, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return { data: new Uint8Array(data), width: info.width, height: info.height, mimeType: "image/webp" };
  } catch {
    throw new MediaError("This image couldn't be processed. Try a different file.", 422);
  }
}

export type MediaOwner = { guestDraftId: string } | { userId: string };

export interface StoredAsset {
  id: string;
  kind: MediaKind;
  width: number;
  height: number;
}

/** Processes, stores and records one upload. Assets always start private. */
export async function storeUpload(input: Uint8Array, kind: MediaKind, owner: MediaOwner): Promise<StoredAsset> {
  const where = "guestDraftId" in owner ? { guestDraftId: owner.guestDraftId } : { ownerUserId: owner.userId };
  const limit = "guestDraftId" in owner ? MAX_ASSETS_PER_DRAFT : MAX_ASSETS_PER_USER;
  if ((await db.mediaAsset.count({ where })) >= limit) {
    throw new MediaError("Upload limit reached for this kit. Remove unused images and try again.", 429);
  }

  const image = await processImage(input, kind);
  const folder = kind.toLowerCase().replace("_", "-");
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomToken(18)}.webp`;
  const store = await storage();
  await store.put(key, image.data, image.mimeType);

  try {
    const asset = await db.mediaAsset.create({
      data: {
        ...where,
        kind,
        visibility: "PRIVATE",
        storageKey: key,
        mimeType: image.mimeType,
        byteSize: image.data.byteLength,
        width: image.width,
        height: image.height,
        sha256: sha256Hex(Buffer.from(image.data)),
      },
      select: { id: true, kind: true, width: true, height: true },
    });
    return asset;
  } catch (error) {
    await store.delete(key).catch(() => {});
    throw error;
  }
}

/**
 * Removes stored objects for assets that are being deleted. Returns the keys
 * that are gone (missing objects count as gone), so callers only drop the
 * database rows whose files no longer exist.
 */
export async function deleteStoredObjects(keys: string[]): Promise<Set<string>> {
  const gone = new Set<string>();
  if (!keys.length) return gone;
  const store = await storage();
  for (const key of keys) {
    try {
      await store.delete(key);
      gone.add(key);
    } catch (error) {
      console.error("storage delete failed", key, error instanceof Error ? error.message : error);
    }
  }
  return gone;
}
