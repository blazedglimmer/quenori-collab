"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { useStore } from "zustand";
import { AlertIcon, LockIcon, PlatformMark, RefreshIcon, ScanIcon, SparkIcon, TrashIcon, Upload } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/overlay";
import { LIMITS, type DraftEvidence, type MetricSource } from "@/features/draft/types";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { EvidenceThumb } from "../evidence-thumb";
import { warmUpOcr } from "../ocr";
import {
  clearNote,
  dismissJob,
  enqueueScreenshots,
  readWithAI,
  resolveSuspected,
  retryJob,
  screenshotQueue,
  type ScreenshotJob,
} from "../screenshot-queue";
import { stepHref, stepsFor } from "../steps";
import { useBuilder, useBuilderFeatures, useBuilderMode, useBuilderStore } from "../store";
import { Notice, StepSection } from "../ui";
import { ACCEPT_ATTR } from "../upload";

const NO_EVIDENCE: DraftEvidence[] = [];

/** What to capture on each platform. Guidance only: menus differ between apps and versions. */
const CAPTURE_HINTS: Record<PlatformKey, string> = {
  x: "Your X analytics overview (impressions, engagement rate, followers) and the audience view if you have it.",
  instagram:
    "Insights from your professional dashboard: the overview (accounts reached and engaged) and the audience page (countries, cities, age, gender).",
  linkedin:
    "Your creator analytics: post impressions, members reached and followers, plus follower demographics (job titles, seniority, industries).",
  tiktok:
    "Your TikTok analytics: the overview (video views, profile views, likes) and your viewers or followers (age, gender, locations).",
  facebook:
    "Professional dashboard or Meta Business Suite insights: views, reach and interactions, plus your audience (age, gender, top places).",
  youtube:
    "YouTube Studio analytics: the overview (views, watch time, subscribers), the content tab (average view duration) and the audience tab (geography, age, gender).",
};

const METHOD_LABEL: Record<MetricSource, string> = {
  OCR: "Read on device",
  AI_VISION: "Read by AI",
  MANUAL: "Attached",
};

export function ScreenshotsStep() {
  const platforms = useBuilder((s) => s.draft.platforms);
  const mode = useBuilderMode();

  useEffect(() => {
    if (platforms.length > 0) warmUpOcr();
  }, [platforms.length]);

  if (platforms.length === 0) {
    return (
      <Notice tone="warn" icon={<AlertIcon />}>
        Choose your platforms first.{" "}
        <Link href={stepHref(mode, stepsFor(mode)[0])} className="font-semibold underline underline-offset-2">
          Pick platforms
        </Link>
      </Notice>
    );
  }

  return (
    <div className="grid gap-10">
      <Notice icon={<LockIcon />}>
        <p>
          <strong className="font-semibold">Read on your device. Private by default.</strong> Text is read in your browser.
          Screenshots are stored privately with your draft and only appear on your kit if you switch on “Show on my kit”.
        </p>
        <p className="mt-1 text-muted">
          A screenshot supports your numbers but doesn&apos;t verify them: your kit labels them “Screenshot-supported”.
        </p>
      </Notice>
      {platforms.map((p, i) => (
        <PlatformScreenshots key={p} platform={p} marker={String(i + 1).padStart(2, "0")} selected={platforms} />
      ))}
    </div>
  );
}

function PlatformScreenshots({ platform, marker, selected }: { platform: PlatformKey; marker: string; selected: PlatformKey[] }) {
  const def = PLATFORMS[platform];
  const builder = useBuilderStore();
  const mode = useBuilderMode();
  const evidence = useBuilder((s) => s.draft.analytics[platform]?.evidence ?? NO_EVIDENCE);
  const allJobs = useStore(screenshotQueue, (s) => s.jobs);
  const jobs = allJobs.filter((j) => j.builder === builder && j.platform === platform);
  const [message, setMessage] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const used = evidence.length + jobs.filter((j) => j.stage !== "failed").length;
  const full = used >= LIMITS.evidencePerPlatform;

  const add = (list: FileList | null) => {
    const files = list ? Array.from(list) : [];
    if (files.length === 0) return;
    const { skipped } = enqueueScreenshots(builder, mode === "create" ? "draft" : "studio", platform, files);
    setMessage(
      skipped > 0
        ? `${def.name} takes up to ${LIMITS.evidencePerPlatform} screenshots, so ${skipped} ${skipped === 1 ? "wasn't" : "weren't"} added.`
        : null,
    );
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!full) add(e.dataTransfer.files);
  };

  return (
    <StepSection
      marker={marker}
      title={
        <span className="flex items-center gap-2.5">
          <PlatformMark platform={platform} className="size-5" />
          {def.longName}
        </span>
      }
      description={CAPTURE_HINTS[platform]}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!full) setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
        className={cn(
          "grid justify-items-center gap-3 border border-dashed px-6 py-8 text-center transition-colors duration-150",
          dragging ? "border-signal bg-signal/10" : "border-ink/40 bg-paper-bright",
        )}
      >
        <ScanIcon className="size-6 text-ink/70" />
        <p className="text-sm">
          <span className="font-semibold">Drop screenshots here</span>
          <span className="text-muted"> or</span>
        </p>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
        <Button variant="outline" size="sm" onClick={() => input.current?.click()} disabled={full}>
          <Upload />
          {evidence.length > 0 ? "Add more screenshots" : "Choose screenshots"}
        </Button>
        <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted">
          {evidence.length}/{LIMITS.evidencePerPlatform} attached
          {full ? " · limit reached" : null}
        </p>
      </div>

      {message ? (
        <p role="status" className="text-[0.8125rem] font-medium text-ink-soft">
          {message}
        </p>
      ) : null}

      {jobs.length > 0 ? (
        <ul className="grid gap-2" aria-label={`${def.name} screenshots in progress`}>
          {jobs.map((job) => (
            <JobRow key={job.id} job={job} selected={selected} />
          ))}
        </ul>
      ) : null}

      {evidence.length > 0 ? (
        <ul className="grid border-t border-ink/15" aria-label={`${def.name} screenshots`}>
          {evidence.map((e) => (
            <EvidenceRow key={e.assetId} platform={platform} evidence={e} />
          ))}
        </ul>
      ) : null}
    </StepSection>
  );
}

function JobRow({ job, selected }: { job: ScreenshotJob; selected: PlatformKey[] }) {
  const name = PLATFORMS[job.platform].name;

  if (job.stage === "choose" && job.suspected) {
    const other = PLATFORMS[job.suspected].name;
    return (
      <li>
        <Notice tone="warn" icon={<AlertIcon />}>
          <p>
            <strong className="font-semibold">{job.fileName}</strong> looks like a {other} screenshot, not {name}. Where does it belong?
          </p>
          {job.error ? <p className="mt-1 font-medium text-bad">{job.error}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {selected.includes(job.suspected) ? (
              <Button size="sm" variant="primary" onClick={() => resolveSuspected(job.id, job.suspected!)}>
                Use for {other}
              </Button>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => resolveSuspected(job.id, job.platform)}>
              Keep for {name}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => resolveSuspected(job.id, "discard")}>
              Discard
            </Button>
          </div>
        </Notice>
      </li>
    );
  }

  if (job.stage === "failed") {
    return (
      <li>
        <Notice tone="bad" icon={<AlertIcon />}>
          <p>
            <strong className="font-semibold">{job.fileName}</strong>: {job.error}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => retryJob(job.id)}>
              <RefreshIcon />
              Try again
            </Button>
            <Button size="sm" variant="ghost" onClick={() => dismissJob(job.id)}>
              Remove
            </Button>
          </div>
        </Notice>
      </li>
    );
  }

  const percent = job.progress === null ? null : Math.round(job.progress * 100);
  const label = job.stage === "queued" ? "Waiting…" : percent === null ? "Preparing…" : `Reading text… ${percent}%`;
  return (
    <li className="grid gap-2 border border-ink/20 bg-paper-bright px-4 py-3">
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <span className="truncate font-semibold">{job.fileName}</span>
        <span className="shrink-0 text-[0.8125rem] text-muted" aria-live="polite">
          {label}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`Reading ${job.fileName}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        className="h-1 overflow-hidden bg-ink/10"
      >
        <div
          className={cn("h-full bg-signal transition-[width] duration-300", percent === null && "w-1/3 animate-pulse motion-reduce:animate-none")}
          style={percent === null ? undefined : { width: `${Math.max(4, percent)}%` }}
        />
      </div>
    </li>
  );
}

function EvidenceRow({ platform, evidence }: { platform: PlatformKey; evidence: DraftEvidence }) {
  const updateAnalytics = useBuilder((s) => s.updateAnalytics);
  const { ai } = useBuilderFeatures();
  const note = useStore(screenshotQueue, (s) => s.notes[evidence.assetId]);
  const aiBusy = useStore(screenshotQueue, (s) => Boolean(s.aiBusy[evidence.assetId]));
  const switchId = useId();

  const setPublic = (isPublic: boolean) =>
    updateAnalytics(
      platform,
      (a) => ({ ...a, evidence: a.evidence.map((e) => (e.assetId === evidence.assetId ? { ...e, isPublic } : e)) }),
      { keepConfirmation: true },
    );

  const remove = () => {
    updateAnalytics(platform, (a) => ({ ...a, evidence: a.evidence.filter((e) => e.assetId !== evidence.assetId) }), {
      keepConfirmation: true,
    });
    clearNote(evidence.assetId);
  };

  const confidence =
    evidence.fieldsFound > 0 && evidence.confidence !== null ? ` · ${Math.round(evidence.confidence * 100)}% confidence` : "";

  return (
    <li className="flex gap-4 border-b border-ink/10 py-4 last:border-b-0">
      <EvidenceThumb image={evidence} label={evidence.fileName} />
      <div className="grid min-w-0 flex-1 content-start gap-1.5">
        <p className="truncate text-sm font-semibold">{evidence.fileName}</p>
        <p className="font-mono text-[0.6875rem] uppercase tracking-wider text-muted">
          {METHOD_LABEL[evidence.method]} · {evidence.fieldsFound} {evidence.fieldsFound === 1 ? "value" : "values"}
          {confidence}
        </p>
        {evidence.sourceContext ? <p className="text-[0.8125rem] text-muted">{evidence.sourceContext}</p> : null}
        {note ? (
          <p
            role="status"
            className={cn(
              "text-[0.8125rem] font-medium",
              note.tone === "good" && "text-good",
              note.tone === "warn" && "text-ink-soft",
              note.tone === "bad" && "text-bad",
            )}
          >
            {note.text}
          </p>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="flex items-center gap-2">
            <Switch id={switchId} checked={evidence.isPublic} onCheckedChange={setPublic} />
            <label htmlFor={switchId} className="cursor-pointer text-[0.8125rem] font-semibold">
              Show on my kit
            </label>
          </span>
          {ai ? <AiReadButton platform={platform} assetId={evidence.assetId} busy={aiBusy} /> : null}
          <Button variant="ghost" size="xs" onClick={remove} title="Numbers already read from it stay in your draft.">
            <TrashIcon />
            Remove
          </Button>
        </div>
      </div>
    </li>
  );
}

function AiReadButton({ platform, assetId, busy }: { platform: PlatformKey; assetId: string; busy: boolean }) {
  const builder = useBuilderStore();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="xs" disabled={busy} aria-live="polite">
          <SparkIcon />
          {busy ? "Reading with AI…" : "Read with AI"}
        </Button>
      </DialogTrigger>
      <DialogContent title="Read this screenshot with AI?" description="For when the on-device reader missed or misread numbers.">
        <div className="grid gap-3 text-sm leading-relaxed">
          <p>
            This one screenshot is sent to Anthropic&apos;s Claude, our AI provider, to read the numbers. Nothing else from your
            draft is sent.
          </p>
          <p>
            Values it reads replace other automatic readings, never numbers you typed or corrected. You&apos;ll still check every
            value before anything is published.
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={() => {
              setOpen(false);
              void readWithAI(builder, platform, assetId);
            }}
          >
            <SparkIcon />
            Send to AI
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
