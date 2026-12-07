"use client";

import type { StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import { LIMITS, newId, type DraftEvidence, type DraftImage, type MetricSource } from "@/features/draft/types";
import { readScreenshotWithAI } from "@/features/extraction/ai-actions";
import { extractFromText, type ExtractionResult, type OcrLine } from "@/features/extraction/mapper";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { countFound, meanConfidence, mergeExtraction } from "./merge-extraction";
import { recognizeScreenshot } from "./ocr";
import type { BuilderState } from "./store";
import { prepareImage, uploadImage, UploadError } from "./upload";

/**
 * Screenshot processing, one file at a time: re-encode → upload (private) and
 * read on-device in parallel → map onto the platform's fields → merge into the
 * draft as unconfirmed values. Lives outside React so work in progress isn't
 * lost when the creator moves to another step.
 */

export type JobStage = "queued" | "working" | "choose" | "failed";

export interface ScreenshotJob {
  id: string;
  platform: PlatformKey;
  fileName: string;
  stage: JobStage;
  /** 0–1 while reading text; null while preparing or loading the reader. */
  progress: number | null;
  error: string | null;
  /** The screenshot looks like it's from this platform instead. */
  suspected: PlatformKey | null;
  /** The builder (create or edit) the job belongs to. */
  builder: StoreApi<BuilderState>;
}

export interface ScreenshotNote {
  tone: "good" | "warn" | "bad";
  text: string;
}

interface QueueState {
  jobs: ScreenshotJob[];
  /** Latest outcome per attached screenshot (by asset id). */
  notes: Record<string, ScreenshotNote>;
  aiBusy: Record<string, boolean>;
}

export const screenshotQueue = createStore<QueueState>(() => ({ jobs: [], notes: {}, aiBusy: {} }));

interface Internal {
  file: File;
  scope: "draft" | "studio";
  image: DraftImage | null;
  lines: OcrLine[] | null;
}

const internals = new Map<string, Internal>();
const pending: string[] = [];
let running = false;

function patchJob(id: string, patch: Partial<ScreenshotJob>) {
  screenshotQueue.setState((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));
}

function removeJob(id: string) {
  internals.delete(id);
  screenshotQueue.setState((s) => ({ jobs: s.jobs.filter((j) => j.id !== id) }));
}

function setNote(assetId: string, note: ScreenshotNote | null) {
  screenshotQueue.setState((s) => {
    const notes = { ...s.notes };
    if (note) notes[assetId] = note;
    else delete notes[assetId];
    return { notes };
  });
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Room left on a platform, counting screenshots still being processed. */
export function slotsLeft(builder: StoreApi<BuilderState>, platform: PlatformKey): number {
  const attached = builder.getState().draft.analytics[platform]?.evidence.length ?? 0;
  const inFlight = screenshotQueue
    .getState()
    .jobs.filter((j) => j.builder === builder && j.platform === platform && j.stage !== "failed").length;
  return Math.max(0, LIMITS.evidencePerPlatform - attached - inFlight);
}

export function enqueueScreenshots(
  builder: StoreApi<BuilderState>,
  scope: "draft" | "studio",
  platform: PlatformKey,
  files: File[],
): { accepted: number; skipped: number } {
  const accepted = files.slice(0, slotsLeft(builder, platform));
  const jobs: ScreenshotJob[] = accepted.map((file) => {
    const id = newId();
    internals.set(id, { file, scope, image: null, lines: null });
    pending.push(id);
    return {
      id,
      platform,
      fileName: (file.name || "Screenshot").slice(0, 120),
      stage: "queued",
      progress: null,
      error: null,
      suspected: null,
      builder,
    };
  });
  if (jobs.length) {
    screenshotQueue.setState((s) => ({ jobs: [...s.jobs, ...jobs] }));
    void pump();
  }
  return { accepted: accepted.length, skipped: files.length - accepted.length };
}

async function pump() {
  if (running) return;
  running = true;
  try {
    for (let id = pending.shift(); id; id = pending.shift()) await process(id);
  } finally {
    running = false;
  }
}

async function process(id: string) {
  const job = screenshotQueue.getState().jobs.find((j) => j.id === id);
  const internal = internals.get(id);
  if (!job || !internal) return;
  patchJob(id, { stage: "working", progress: null, error: null });

  try {
    const prepared = await prepareImage(internal.file, "SCREENSHOT");
    const uploading = uploadImage(prepared.blob, "SCREENSHOT", internal.scope);
    uploading.catch(() => {}); // handled below; avoids an unhandled rejection while reading
    // A retry after a failed upload reuses the text already read.
    internal.lines ??= await readText(id, internal.file);
    internal.image = await uploading;
  } catch (error) {
    patchJob(id, {
      stage: "failed",
      progress: null,
      error: error instanceof UploadError ? error.message : "This screenshot couldn't be uploaded. Try again.",
    });
    return;
  }

  if (!internal.lines) {
    // The reader couldn't run (old browser, blocked download). Keep the screenshot as evidence.
    commit(id, job.platform, null);
    return;
  }
  const result = extractFromText(job.platform, internal.lines);
  if (result.suspectedPlatform) {
    patchJob(id, { stage: "choose", suspected: result.suspectedPlatform, progress: null });
    return;
  }
  commit(id, job.platform, result);
}

async function readText(id: string, file: File): Promise<OcrLine[] | null> {
  let last: number | null = -1;
  try {
    return await recognizeScreenshot(file, (progress, status) => {
      const value = status === "recognizing text" ? Math.round(progress * 50) / 50 : null;
      if (value !== last) {
        last = value;
        patchJob(id, { progress: value });
      }
    });
  } catch {
    return null;
  }
}

function emptyResult(platform: PlatformKey): ExtractionResult {
  return { platform, metrics: [], demographics: {}, lineCount: 0 };
}

function toEvidence(
  image: DraftImage,
  fileName: string,
  result: ExtractionResult,
  method: Exclude<MetricSource, "MANUAL">,
  base?: DraftEvidence,
): DraftEvidence {
  return {
    ...image,
    fileName: base?.fileName ?? fileName,
    isPublic: base?.isPublic ?? false,
    sourceContext: result.context ?? base?.sourceContext ?? null,
    method,
    extractedAt: new Date().toISOString(),
    confidence: meanConfidence(result),
    fieldsFound: countFound(result),
  };
}

function commit(id: string, platform: PlatformKey, result: ExtractionResult | null) {
  const job = screenshotQueue.getState().jobs.find((j) => j.id === id);
  const internal = internals.get(id);
  if (!job || !internal?.image) return;
  const read = result ?? emptyResult(platform);
  const found = countFound(read);
  const evidence = toEvidence(internal.image, job.fileName, read, "OCR");
  job.builder
    .getState()
    .updateAnalytics(platform, (a) => mergeExtraction(a, read, evidence, "OCR"), { keepConfirmation: found === 0 && !read.period });
  setNote(
    evidence.assetId,
    result === null
      ? { tone: "warn", text: "The reader couldn't run in this browser. The screenshot is attached; type the numbers in on the next step." }
      : found > 0
        ? { tone: "good", text: `Found ${plural(found, "value", "values")}. You'll check each one next.` }
        : { tone: "warn", text: "No numbers we recognise. The screenshot is attached; type the numbers in on the next step." },
  );
  removeJob(id);
}

/** The creator decides where a screenshot that looks like another platform's belongs. */
export function resolveSuspected(id: string, target: PlatformKey | "discard") {
  const job = screenshotQueue.getState().jobs.find((j) => j.id === id);
  const internal = internals.get(id);
  if (!job || !internal) return;
  if (target === "discard") {
    removeJob(id);
    return;
  }
  if (target !== job.platform) {
    if (slotsLeft(job.builder, target) <= 0) {
      patchJob(id, { error: `${PLATFORMS[target].name} already has ${LIMITS.evidencePerPlatform} screenshots.` });
      return;
    }
    patchJob(id, { platform: target });
  }
  commit(id, target, extractFromText(target, internal.lines ?? []));
}

export function retryJob(id: string) {
  const job = screenshotQueue.getState().jobs.find((j) => j.id === id);
  if (!job || job.stage !== "failed" || !internals.has(id)) return;
  patchJob(id, { stage: "queued", error: null });
  pending.push(id);
  void pump();
}

export function dismissJob(id: string) {
  removeJob(id);
}

/** Explicit, per-screenshot AI read. Values it finds replace other automatic readings, never typed ones. */
export async function readWithAI(builder: StoreApi<BuilderState>, platform: PlatformKey, assetId: string) {
  if (screenshotQueue.getState().aiBusy[assetId]) return;
  const setBusy = (busy: boolean) =>
    screenshotQueue.setState((s) => ({ aiBusy: { ...s.aiBusy, [assetId]: busy } }));
  setBusy(true);
  setNote(assetId, null);
  try {
    const res = await readScreenshotWithAI({ assetId, platform });
    if (!res.ok) {
      setNote(assetId, { tone: "bad", text: res.error });
      return;
    }
    if (!res.looksLikeAnalytics) {
      setNote(assetId, { tone: "warn", text: "This doesn't look like an analytics screen, so nothing was added." });
      return;
    }
    const other = res.result.suspectedPlatform;
    if (other) {
      setNote(assetId, {
        tone: "warn",
        text: `This looks like a ${PLATFORMS[other].name} screen, so nothing was added to ${PLATFORMS[platform].name}.`,
      });
      return;
    }
    const current = builder.getState().draft.analytics[platform]?.evidence.find((e) => e.assetId === assetId);
    if (!current) return; // removed while the AI was reading
    const found = countFound(res.result);
    const evidence = toEvidence(current, current.fileName, res.result, "AI_VISION", current);
    builder
      .getState()
      .updateAnalytics(platform, (a) => mergeExtraction(a, res.result, evidence, "AI_VISION", { replaceAutomatic: true }), {
        keepConfirmation: found === 0 && !res.result.period,
      });
    setNote(
      assetId,
      found > 0
        ? { tone: "good", text: `AI read ${plural(found, "value", "values")}. Check them on the next step.` }
        : { tone: "warn", text: "The AI couldn't find numbers here either. Type them in on the next step." },
    );
  } catch {
    setNote(assetId, { tone: "bad", text: "AI reading failed. Check your connection and try again." });
  } finally {
    setBusy(false);
  }
}

export function clearNote(assetId: string) {
  setNote(assetId, null);
}
