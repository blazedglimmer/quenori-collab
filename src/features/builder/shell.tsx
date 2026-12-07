"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useCallback, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Close, EyeIcon, LockIcon } from "@/components/icons";
import { Wordmark } from "@/components/site/wordmark";
import { Button } from "@/components/ui/button";
import { hasAnalyticsContent, type Draft } from "@/features/draft/types";
import { normalizeDraft, type DraftIssue } from "@/features/draft/validate";
import { cn } from "@/lib/cn";
import { PreviewPane } from "./preview-pane";
import { StepBody } from "./step-body";
import { builderBase, issueStep, stepHref, stepsFor, type StepDef, type StepKey } from "./steps";
import { useBuilder, useBuilderMode } from "./store";
import { IssuesProvider } from "./ui";

function useCurrentStep(): { steps: StepDef[]; step: StepDef; index: number } {
  const mode = useBuilderMode();
  const pathname = usePathname();
  const steps = stepsFor(mode);
  const base = builderBase(mode);
  const slug = pathname.startsWith(base) ? pathname.slice(base.length).replace(/^\/+|\/+$/g, "") : "";
  const step = steps.find((s) => s.slug === slug) ?? steps[0];
  return { steps, step, index: steps.indexOf(step) };
}

function isDone(key: StepKey, draft: Draft, issueSteps: Set<StepKey>, visited: ReadonlySet<StepKey>): boolean {
  const selected = draft.platforms;
  switch (key) {
    case "platforms":
      return selected.length > 0;
    case "profile":
      return Boolean(draft.profile.displayName.trim() && draft.profile.username.trim()) && !issueSteps.has("profile");
    case "screenshots":
      return selected.some((p) => (draft.analytics[p]?.evidence.length ?? 0) > 0);
    case "analytics": {
      const withNumbers = selected.filter((p) => hasAnalyticsContent(draft.analytics[p]));
      return withNumbers.length > 0 && withNumbers.every((p) => draft.analytics[p]?.confirmed) && !issueSteps.has("analytics");
    }
    case "collaborations":
      return draft.collaborations.length > 0 && !issueSteps.has("collaborations");
    case "pricing":
      return visited.has("pricing") && !issueSteps.has("pricing");
    case "appearance":
    case "preview":
      return visited.has(key);
    default:
      return false;
  }
}

export function BuilderShell({ heading, footer }: { heading?: ReactNode; footer?: ReactNode }) {
  const mode = useBuilderMode();
  const router = useRouter();
  const { steps, step, index } = useCurrentStep();
  const hydrated = useBuilder((s) => s.hydrated);
  const dirty = useBuilder((s) => s.dirty);
  const draft = useBuilder((s) => s.draft);
  const deferred = useDeferredValue(draft);

  const issues: DraftIssue[] = useMemo(() => {
    const result = normalizeDraft(deferred);
    return result.ok ? [] : result.issues;
  }, [deferred]);
  const issueSteps = useMemo(() => new Set(issues.map((i) => issueStep(mode, i.step))), [issues, mode]);

  const [revealed, setRevealed] = useState<ReadonlySet<StepKey>>(() => new Set());
  const reveal = useCallback(
    (key: StepKey) => setRevealed((prev) => (prev.has(key) ? prev : new Set([...prev, key]))),
    [],
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step.key]);

  const prev = steps[index - 1];
  const next = steps[index + 1];
  const isPreviewStep = step.key === "preview";

  const goNext = () => {
    reveal(step.key);
    if (next) router.push(stepHref(mode, next));
  };

  return (
    <IssuesProvider value={{ issues, revealed, reveal, step }}>
      <div className="min-h-dvh bg-paper text-ink">
        <header className="sticky top-0 z-40 border-b border-ink bg-paper">
          <div className="flex h-14 items-center gap-4 px-4 sm:px-6">
            <Wordmark />
            <span aria-hidden className="hidden h-5 w-px bg-ink/25 sm:block" />
            <div className="hidden min-w-0 sm:block">{heading}</div>
            <SaveStatus mode={mode} hydrated={hydrated} dirty={dirty} />
            <div className="ml-auto flex items-center gap-1">
              {!isPreviewStep ? <MobilePreview draft={deferred} /> : null}
              <Button asChild variant="ghost" size="sm">
                <Link href={mode === "create" ? "/" : "/studio"}>{mode === "create" ? "Exit" : "Back to studio"}</Link>
              </Button>
            </div>
          </div>
        </header>

        <div className={cn("lg:grid", !isPreviewStep && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] 2xl:grid-cols-[minmax(0,46rem)_minmax(0,1fr)]")}>
          <div className="min-w-0 lg:border-r lg:border-ink">
            <StepIndex steps={steps} current={step} draft={deferred} issueSteps={issueSteps} revealed={revealed} />
            <main id="main" className={cn("px-4 pb-32 pt-8 sm:px-8 lg:px-10", isPreviewStep ? "max-w-none" : "max-w-[46rem]")}>
              <header className="mb-10 grid gap-3">
                <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
                  <span className="text-ink">
                    Step {String(index + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")}
                  </span>
                  {step.optional ? <span>Optional</span> : null}
                </p>
                <h1 className="display-serif text-headline">{step.title}</h1>
                <p className="max-w-[38rem] text-[1.0625rem] leading-relaxed text-ink-soft">{step.description}</p>
              </header>
              {hydrated ? <StepBody step={step.key} /> : <StepSkeleton />}
              {footer}
            </main>
            <nav
              aria-label="Step navigation"
              className={cn(
                "sticky bottom-0 z-30 flex items-center justify-between gap-3 border-t border-ink bg-paper px-4 py-3 sm:px-8 lg:px-10",
              )}
            >
              {prev ? (
                <Button asChild variant="ghost">
                  <Link href={stepHref(mode, prev)}>
                    <ArrowLeft />
                    <span className="hidden sm:inline">{prev.label}</span>
                    <span className="sm:hidden">Back</span>
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              {next ? (
                <Button onClick={goNext} size="md" variant={next.key === "publish" || next.key === "save" ? "signal" : "primary"}>
                  {step.optional && isSkippable(step.key, deferred) ? "Skip for now" : "Continue"}
                  <span className="hidden sm:inline">· {next.label}</span>
                  <ArrowRight />
                </Button>
              ) : null}
            </nav>
          </div>

          {!isPreviewStep ? (
            <aside aria-label="Live preview" className="hidden lg:block">
              <div className="sticky top-14 h-[calc(100dvh-3.5rem)]">
                <PreviewPane draft={deferred} />
              </div>
            </aside>
          ) : null}
        </div>
      </div>
    </IssuesProvider>
  );
}

function isSkippable(key: StepKey, draft: Draft): boolean {
  switch (key) {
    case "screenshots":
      return !draft.platforms.some((p) => (draft.analytics[p]?.evidence.length ?? 0) > 0);
    case "collaborations":
      return draft.collaborations.length === 0;
    case "pricing":
      return !draft.pricing.enabled;
    default:
      return false;
  }
}

function SaveStatus({ mode, hydrated, dirty }: { mode: "create" | "edit"; hydrated: boolean; dirty: boolean }) {
  if (!hydrated) return null;
  const text = mode === "create" ? "Draft saved privately" : dirty ? "Unsaved changes" : "No unsaved changes";
  return (
    <p className="hidden items-center gap-1.5 text-[0.8125rem] text-muted md:flex" aria-live="polite">
      {mode === "create" ? <LockIcon className="size-3.5" /> : <span aria-hidden className={cn("size-2 rounded-full", dirty ? "bg-warn" : "bg-good")} />}
      {text}
    </p>
  );
}

function StepIndex({
  steps,
  current,
  draft,
  issueSteps,
  revealed,
}: {
  steps: StepDef[];
  current: StepDef;
  draft: Draft;
  issueSteps: Set<StepKey>;
  revealed: ReadonlySet<StepKey>;
}) {
  const mode = useBuilderMode();
  return (
    <nav aria-label="Builder steps" className="border-b border-ink/15">
      <ol className="flex snap-x gap-0 overflow-x-auto px-2 sm:px-6 lg:px-8 [scrollbar-width:none]">
        {steps.map((s, i) => {
          const active = s.key === current.key;
          const done = !active && isDone(s.key, draft, issueSteps, revealed);
          const problem = revealed.has(s.key) && issueSteps.has(s.key);
          return (
            <li key={s.key} className="snap-start">
              <Link
                href={stepHref(mode, s)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "group relative flex h-12 items-center gap-2 whitespace-nowrap px-3 text-[0.8125rem] font-semibold transition-colors",
                  active ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center font-mono text-[0.625rem] leading-none",
                    active ? "bg-ink text-paper" : done ? "bg-good text-white" : problem ? "bg-bad text-white" : "border border-ink/30",
                  )}
                >
                  {done ? <Check className="size-3" /> : problem ? "!" : i + 1}
                </span>
                {s.label}
                {problem ? <span className="sr-only"> (needs attention)</span> : null}
                {done ? <span className="sr-only"> (done)</span> : null}
                <span
                  aria-hidden
                  className={cn("absolute inset-x-3 bottom-0 h-0.5 bg-signal transition-transform duration-300 ease-out-quint", active ? "scale-x-100" : "scale-x-0")}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function MobilePreview({ draft }: { draft: Draft }) {
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger asChild>
        <Button variant="quiet" size="sm" className="lg:hidden">
          <EyeIcon />
          Preview
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="anim-fade fixed inset-0 z-50 bg-ink/55" />
        <DialogPrimitive.Content className="anim-rise fixed inset-2 z-50 flex flex-col border border-ink bg-paper focus:outline-none">
          <div className="flex items-center justify-between border-b border-ink px-4 py-2">
            <DialogPrimitive.Title className="text-sm font-semibold">Preview of your kit</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">This is how brands will see your media kit.</DialogPrimitive.Description>
            <DialogPrimitive.Close className="grid size-9 place-items-center hover:bg-ink/[0.07]" aria-label="Close preview">
              <Close className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1">
            <PreviewPane draft={draft} variant="full" />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function StepSkeleton() {
  return (
    <div aria-hidden className="grid gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
      ))}
      <p className="sr-only">Loading your draft…</p>
    </div>
  );
}
