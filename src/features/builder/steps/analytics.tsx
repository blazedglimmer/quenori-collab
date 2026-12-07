"use client";

import Link from "next/link";
import { useId } from "react";
import { AlertIcon, Close, PlatformMark, Plus, ShieldIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  emptyAnalytics,
  hasAnalyticsContent,
  LIMITS,
  newId,
  type DraftAnalytics,
  type DraftMetric,
  type DraftSegment,
} from "@/features/draft/types";
import { findCountry } from "@/features/extraction/countries";
import { AGE_BUCKETS, DIMENSION_LABELS, GENDER_LABELS, PLATFORMS } from "@/features/platforms/registry";
import type { DemographicDimension, MetricDefinition, PlatformKey } from "@/features/platforms/types";
import { TRUST } from "@/features/portfolio/model";
import { cn } from "@/lib/cn";
import { EvidenceThumb } from "../evidence-thumb";
import { NumberInput } from "../number-input";
import { stepHref, stepsFor } from "../steps";
import { useBuilder, useBuilderMode } from "../store";
import { IssueList, Notice, StepSection, useIssue, useIssuesUnder } from "../ui";

/** Readings below this are flagged for a closer look. */
const LOW_CONFIDENCE = 0.75;
const NO_ANALYTICS = emptyAnalytics();

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function AnalyticsStep() {
  const platforms = useBuilder((s) => s.draft.platforms);
  const mode = useBuilderMode();
  const steps = stepsFor(mode);

  if (platforms.length === 0) {
    return (
      <Notice tone="warn" icon={<AlertIcon />}>
        Choose your platforms first.{" "}
        <Link href={stepHref(mode, steps[0])} className="font-semibold underline underline-offset-2">
          Pick platforms
        </Link>
      </Notice>
    );
  }

  return (
    <div className="grid gap-12">
      <p className="max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
        Every field is optional: leave one empty and it simply won&apos;t appear. Numbers read from screenshots are marked, and
        anything we weren&apos;t sure about is flagged.{" "}
        <Link href={stepHref(mode, steps.find((s) => s.key === "screenshots")!)} className="font-semibold underline underline-offset-2">
          Add screenshots
        </Link>
      </p>
      {platforms.map((p, i) => (
        <PlatformAnalytics key={p} platform={p} marker={String(i + 1).padStart(2, "0")} />
      ))}
    </div>
  );
}

function PlatformAnalytics({ platform, marker }: { platform: PlatformKey; marker: string }) {
  const def = PLATFORMS[platform];
  const analytics = useBuilder((s) => s.draft.analytics[platform] ?? NO_ANALYTICS);
  const updateAnalytics = useBuilder((s) => s.updateAnalytics);
  const hasContent = hasAnalyticsContent(analytics);
  const trust = analytics.evidence.length > 0 ? TRUST.SCREENSHOT_SUPPORTED : TRUST.SELF_REPORTED;
  const confirmError = useIssue(`analytics.${platform}.confirmed`);
  const startError = useIssue(`analytics.${platform}.periodStart`);
  const endError = useIssue(`analytics.${platform}.periodEnd`);
  const confirmId = useId();

  const patch = (p: Partial<DraftAnalytics>) => updateAnalytics(platform, (a) => ({ ...a, ...p }));

  return (
    <StepSection
      marker={marker}
      title={
        <span className="flex items-center gap-2.5">
          <PlatformMark platform={platform} className="size-5" />
          {def.longName}
        </span>
      }
      aside={<StatusPill confirmed={analytics.confirmed} hasContent={hasContent} />}
    >
      {analytics.evidence.length > 0 ? (
        <div className="grid gap-2">
          <p className="eyebrow text-muted">Your screenshots · select one to compare</p>
          <ul className="flex flex-wrap gap-2">
            {analytics.evidence.map((e) => (
              <li key={e.assetId}>
                <EvidenceThumb image={e} label={e.fileName} className="h-20 w-14" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field label="Reporting period" hint="As your analytics shows it.">
          <Input
            value={analytics.periodLabel}
            maxLength={LIMITS.periodLabel}
            placeholder="Last 30 days"
            onChange={(e) => patch({ periodLabel: e.target.value })}
          />
        </Field>
        <Field label="From" optional error={startError}>
          <Input type="date" value={analytics.periodStart} max={todayIso()} onChange={(e) => patch({ periodStart: e.target.value })} />
        </Field>
        <Field label="To" optional error={endError}>
          <Input type="date" value={analytics.periodEnd} max={todayIso()} onChange={(e) => patch({ periodEnd: e.target.value })} />
        </Field>
      </div>

      <div className="grid gap-2">
        <h3 className="eyebrow text-muted">Numbers</h3>
        <ul className="grid border-t border-ink/15">
          {def.metrics.map((m) => (
            <MetricRow key={m.key} platform={platform} def={m} metric={analytics.metrics[m.key]} />
          ))}
        </ul>
      </div>

      <div className="grid gap-6">
        <h3 className="eyebrow text-muted">Audience</h3>
        {def.demographics.map((d) => (
          <DimensionEditor key={d} platform={platform} dimension={d} rows={analytics.demographics[d] ?? []} />
        ))}
      </div>

      <div className={cn("grid gap-3 border p-4 sm:p-5", analytics.confirmed ? "border-good/60 bg-[#e9f6ee]" : "border-ink bg-paper-bright")}>
        <div className="flex items-start gap-3">
          <Checkbox
            id={confirmId}
            checked={analytics.confirmed}
            disabled={!hasContent}
            aria-invalid={confirmError ? true : undefined}
            aria-describedby={confirmError ? `${confirmId}-error` : undefined}
            onCheckedChange={(checked) =>
              updateAnalytics(
                platform,
                (a) => ({ ...a, confirmed: checked === true, confirmedAt: checked === true ? new Date().toISOString() : null }),
                { keepConfirmation: true },
              )
            }
            className="mt-0.5"
          />
          <label htmlFor={confirmId} className={cn("grid gap-1", hasContent ? "cursor-pointer" : "cursor-not-allowed opacity-70")}>
            <span className="text-[0.9375rem] font-semibold">These {def.name} numbers are accurate for this period.</span>
            <span className="text-[0.8125rem] leading-snug text-muted">
              {hasContent
                ? "I checked them against my analytics and I'm happy for brands to see them. Changing a number later asks me to confirm again."
                : "Add at least one number to confirm, or leave this platform without analytics."}
            </span>
          </label>
        </div>
        {confirmError ? (
          <p id={`${confirmId}-error`} role="alert" className="text-[0.8125rem] font-medium text-bad">
            {confirmError}
          </p>
        ) : null}
        <p className="flex items-start gap-2 border-t border-ink/10 pt-3 text-[0.8125rem] leading-snug text-ink-soft">
          <ShieldIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            Shown on your kit as <strong className="font-semibold">{trust.label}</strong>. {trust.description}
          </span>
        </p>
      </div>
    </StepSection>
  );
}

function StatusPill({ confirmed, hasContent }: { confirmed: boolean; hasContent: boolean }) {
  const [text, tone] = !hasContent ? ["No numbers yet", "border-ink/25 text-muted"] : confirmed ? ["Confirmed", "border-good bg-good text-white"] : ["Needs confirming", "border-warn bg-[#fff6dc] text-ink"];
  return <span className={cn("inline-flex h-7 items-center border px-2.5 text-[0.75rem] font-semibold", tone)}>{text}</span>;
}

function sourceLabel(m: DraftMetric): string {
  if (m.source === "MANUAL") return "Typed";
  if (m.edited) return "Corrected by you";
  const how = m.source === "AI_VISION" ? "Read by AI" : "Read from screenshot";
  return m.confidence === null ? how : `${how} · ${Math.round(m.confidence * 100)}%`;
}

function MetricRow({ platform, def, metric }: { platform: PlatformKey; def: MetricDefinition; metric: DraftMetric | undefined }) {
  const updateAnalytics = useBuilder((s) => s.updateAnalytics);
  const error = useIssue(`analytics.${platform}.metrics.${def.key}`);
  const inputId = useId();
  const value = metric?.value ?? null;
  const automatic = metric && metric.value !== null && metric.source !== "MANUAL";
  const lowConfidence = automatic && !metric.edited && (metric.confidence ?? 0) < LOW_CONFIDENCE;

  const setValue = (next: number | null) =>
    updateAnalytics(platform, (a) => {
      const prev = a.metrics[def.key];
      const metrics = { ...a.metrics };
      if (next === null) {
        delete metrics[def.key];
      } else if (!prev || prev.source === "MANUAL" || prev.value === null) {
        metrics[def.key] = { value: next, source: "MANUAL", confidence: null, edited: false, evidence: null };
      } else {
        // A reading the creator corrected keeps its origin, marked as edited.
        metrics[def.key] = { ...prev, value: next, edited: prev.edited || next !== prev.value };
      }
      return { ...a, metrics };
    });

  const suffix = def.unit === "percent" ? "%" : def.unit === "seconds" ? "sec" : undefined;

  return (
    <li className="grid gap-2 border-b border-ink/10 py-3.5 sm:grid-cols-[minmax(0,1fr)_11rem] sm:items-start sm:gap-6">
      <div className="grid gap-1">
        <label htmlFor={inputId} className="text-sm font-semibold">
          {def.label}
        </label>
        {def.help ? <p className="text-[0.8125rem] leading-snug text-muted">{def.help}</p> : null}
        {metric && metric.value !== null ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-muted">
            <span className="font-mono uppercase tracking-wider">{sourceLabel(metric)}</span>
            {lowConfidence ? (
              <span className="inline-flex items-center gap-1 border border-warn bg-[#fff6dc] px-1.5 py-0.5 font-semibold text-ink">
                <AlertIcon className="size-3" />
                Check this
              </span>
            ) : null}
            {automatic && !metric.edited && metric.evidence ? (
              <span className="min-w-0 truncate">
                {metric.source === "AI_VISION" ? "Shown as" : "From"} “{metric.evidence}”
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="grid gap-1">
        <NumberInput
          id={inputId}
          value={value}
          onValueChange={setValue}
          suffix={suffix}
          placeholder="—"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(lowConfidence && "border-warn")}
        />
        {error ? (
          <p id={`${inputId}-error`} role="alert" className="text-[0.8125rem] font-medium text-bad">
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}

const LABEL_SUGGESTIONS: Partial<Record<DemographicDimension, readonly string[]>> = {
  age: AGE_BUCKETS,
  gender: GENDER_LABELS,
};

function DimensionEditor({ platform, dimension, rows }: { platform: PlatformKey; dimension: DemographicDimension; rows: DraftSegment[] }) {
  const updateAnalytics = useBuilder((s) => s.updateAnalytics);
  const issues = useIssuesUnder(`analytics.${platform}.demographics.${dimension}`);
  const listId = useId();
  const title = DIMENSION_LABELS[dimension];
  const suggestions = LABEL_SUGGESTIONS[dimension];
  const total = rows.reduce((sum, r) => sum + (r.share ?? 0), 0);
  const full = rows.length >= LIMITS.segmentsPerDimension;

  const setRows = (recipe: (rows: DraftSegment[]) => DraftSegment[]) =>
    updateAnalytics(platform, (a) => {
      const next = recipe(a.demographics[dimension] ?? []);
      const demographics = { ...a.demographics };
      if (next.length) demographics[dimension] = next;
      else delete demographics[dimension];
      return { ...a, demographics };
    });

  const patchRow = (id: string, p: Partial<DraftSegment>) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const setLabel = (id: string, label: string) => {
    const country = dimension === "country" ? findCountry(label) : null;
    patchRow(id, { label, code: country?.code ?? null });
  };

  return (
    <div role="group" aria-labelledby={`${listId}-title`} className="grid gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h4 id={`${listId}-title`} className="text-sm font-semibold">
          {title}
        </h4>
        {rows.length > 0 ? (
          <span className={cn("font-mono text-[0.6875rem] uppercase tracking-wider", total > 100.5 ? "font-semibold text-bad" : "text-muted")}>
            Total {Math.round(total * 10) / 10}%
          </span>
        ) : null}
      </div>
      {suggestions ? (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}
      {rows.length > 0 ? (
        <ul className="grid gap-1.5">
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_2.25rem] items-center gap-2">
              <Input
                value={r.label}
                maxLength={LIMITS.segmentLabel}
                placeholder={dimension === "country" ? "Country" : dimension === "city" ? "City" : "Label"}
                list={suggestions ? listId : undefined}
                aria-label={`${title}: label`}
                onChange={(e) => setLabel(r.id, e.target.value)}
                className="h-10"
              />
              <NumberInput
                value={r.share}
                onValueChange={(share) => patchRow(r.id, { share })}
                suffix="%"
                placeholder="0"
                aria-label={`${title}: share for ${r.label || "this row"}`}
                className="h-10"
              />
              <Button variant="ghost" size="icon-sm" onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.label || "row"}`}>
                <Close />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <IssueList issues={issues} />
      <div>
        <Button
          variant="quiet"
          size="xs"
          disabled={full}
          onClick={() => setRows((list) => [...list, { id: newId(), label: "", code: null, share: null }])}
        >
          <Plus />
          Add {dimension === "country" ? "a country" : dimension === "city" ? "a city" : "a row"}
        </Button>
      </div>
    </div>
  );
}
