"use client";

import type { Worker } from "tesseract.js";
import type { OcrLine } from "@/features/extraction/mapper";

/**
 * Text recognition that runs entirely in the browser (Tesseract, self-hosted
 * under /ocr). Screenshots are read on the creator's device; the text never
 * goes to a third party.
 */

type ProgressListener = (progress: number, status: string) => void;

let workerPromise: Promise<Worker> | null = null;
const listeners = new Set<ProgressListener>();

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const mod = await import("tesseract.js");
      // CommonJS package: named exports or `default`, depending on bundler interop.
      const { createWorker, PSM } = (mod as unknown as { default?: typeof mod }).default ?? mod;
      const worker = await createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr",
        gzip: true,
        workerBlobURL: false,
        logger: (m) => listeners.forEach((l) => l(m.progress, m.status)),
      });
      // Analytics screens are scattered labels and numbers, not paragraphs.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: "1" });
      return worker;
    })();
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/** Starts downloading the OCR engine before the first screenshot arrives. */
export function warmUpOcr(): void {
  getWorker().catch(() => {});
}

/**
 * Prepares a screenshot for OCR: greyscale, inverted when the UI is dark
 * (Tesseract reads dark-on-light best) and scaled so small text is legible.
 */
async function preprocess(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const targetWidth = Math.min(2400, Math.max(1400, bitmap.width));
  const scale = Math.min(targetWidth / bitmap.width, 8000 / bitmap.height);
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const image = ctx.getImageData(0, 0, width, height);
  const px = image.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) {
    const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    px[i] = px[i + 1] = px[i + 2] = y;
    sum += y;
  }
  const dark = sum / (px.length / 4) < 110;
  if (dark) {
    for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255 - px[i];
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

interface Positioned {
  text: string;
  confidence: number;
  x0: number;
  y0: number;
  y1: number;
}

/**
 * Rebuilds visual rows from Tesseract's text blocks, so a label and the number
 * printed beside it end up on the same line for the extraction rules.
 */
function toRows(items: Positioned[]): OcrLine[] {
  const sorted = [...items].sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const rows: { center: number; height: number; items: Positioned[] }[] = [];
  for (const item of sorted) {
    const center = (item.y0 + item.y1) / 2;
    const height = Math.max(1, item.y1 - item.y0);
    const row = rows.at(-1);
    if (row && Math.abs(center - row.center) < Math.min(height, row.height) * 0.55) {
      row.items.push(item);
      row.center = (row.center * (row.items.length - 1) + center) / row.items.length;
    } else {
      rows.push({ center, height, items: [item] });
    }
  }
  return rows.map((row) => {
    const parts = row.items.sort((a, b) => a.x0 - b.x0);
    return {
      text: parts.map((p) => p.text).join("   "),
      confidence: parts.reduce((s, p) => s + p.confidence, 0) / parts.length,
    };
  });
}

export async function recognizeScreenshot(file: Blob, onProgress?: ProgressListener): Promise<OcrLine[]> {
  const listener: ProgressListener | null = onProgress ?? null;
  if (listener) listeners.add(listener);
  try {
    const [worker, canvas] = await Promise.all([getWorker(), preprocess(file)]);
    const { data } = await worker.recognize(canvas, {}, { blocks: true, text: true });
    const items: Positioned[] = [];
    for (const block of data.blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) {
          const text = line.text.replace(/\s+/g, " ").trim();
          if (text) items.push({ text, confidence: line.confidence / 100, x0: line.bbox.x0, y0: line.bbox.y0, y1: line.bbox.y1 });
        }
      }
    }
    if (items.length === 0 && data.text) {
      return data.text
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ text, confidence: data.confidence / 100 }));
    }
    return toRows(items);
  } finally {
    if (listener) listeners.delete(listener);
  }
}
