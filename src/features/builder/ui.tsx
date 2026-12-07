"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { DraftIssue } from "@/features/draft/validate";
import { cn } from "@/lib/cn";
import type { StepDef, StepKey } from "./steps";

interface IssuesContextValue {
  issues: DraftIssue[];
  /** Steps whose problems are shown inline (the creator moved past them once, or asked). */
  revealed: ReadonlySet<StepKey>;
  reveal(step: StepKey): void;
  step: StepDef;
}

const IssuesContext = createContext<IssuesContextValue | null>(null);

export const IssuesProvider = IssuesContext.Provider;

function useIssuesContext(): IssuesContextValue {
  const ctx = useContext(IssuesContext);
  if (!ctx) throw new Error("Builder issues context missing");
  return ctx;
}

/** The message for one field, once its step's problems are being shown. */
export function useIssue(path: string): string | undefined {
  const { issues, revealed } = useIssuesContext();
  const issue = issues.find((i) => i.path === path);
  return issue && revealed.has(issue.step) ? issue.message : undefined;
}

/** All shown messages at or under a path prefix (e.g. one collaboration). */
export function useIssuesUnder(prefix: string): DraftIssue[] {
  const { issues, revealed } = useIssuesContext();
  return issues.filter((i) => (i.path === prefix || i.path.startsWith(`${prefix}.`)) && revealed.has(i.step));
}

export function useAllIssues(): DraftIssue[] {
  return useIssuesContext().issues;
}

export function useReveal(): (step: StepKey) => void {
  return useIssuesContext().reveal;
}

/** A titled block within a step: numbered marker, heading, optional note. */
export function StepSection({
  marker,
  title,
  description,
  aside,
  children,
  className,
}: {
  marker?: string;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("grid gap-5 border-t border-ink pt-6", className)}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="grid max-w-xl gap-1">
          {marker ? <p className="eyebrow text-signal-deep">{marker}</p> : null}
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          {description ? <p className="text-sm leading-relaxed text-muted">{description}</p> : null}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Notice({
  tone = "info",
  icon,
  children,
  className,
}: {
  tone?: "info" | "warn" | "bad" | "good";
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "bad" ? "alert" : undefined}
      className={cn(
        "flex gap-3 border px-4 py-3 text-[0.875rem] leading-relaxed",
        tone === "info" && "border-ink/20 bg-paper-bright",
        tone === "warn" && "border-warn/60 bg-[#fff6dc]",
        tone === "bad" && "border-bad/60 bg-[#fdecea] text-ink",
        tone === "good" && "border-good/50 bg-[#e9f6ee]",
        className,
      )}
    >
      {icon ? <span className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** A list of problems with optional links to fix them. */
export function IssueList({ issues, render }: { issues: DraftIssue[]; render?: (issue: DraftIssue) => ReactNode }) {
  if (issues.length === 0) return null;
  return (
    <ul className="grid gap-1.5 text-[0.875rem]">
      {issues.map((issue, i) => (
        <li key={`${issue.path}-${i}`} className="flex gap-2">
          <span aria-hidden className="mt-[0.45rem] size-1.5 shrink-0 bg-bad" />
          <span>{render ? render(issue) : issue.message}</span>
        </li>
      ))}
    </ul>
  );
}

/** Number input that keeps empty as null and accepts "12.4k", "1,200" etc. */
export function parseLooseNumber(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/[\s,_]/g, "").replace(/%$/, "");
  if (!s) return null;
  const m = /^(-?\d*\.?\d+)([kmb])?$/.exec(s);
  if (!m) return Number.NaN;
  const base = Number.parseFloat(m[1]);
  const mult = m[2] === "k" ? 1e3 : m[2] === "m" ? 1e6 : m[2] === "b" ? 1e9 : 1;
  return base * mult;
}
