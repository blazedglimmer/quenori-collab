"use client";

import { useRouter } from "next/navigation";
import { AlertIcon } from "@/components/icons";
import { hasAnalyticsContent, type Draft } from "@/features/draft/types";
import type { DraftIssue } from "@/features/draft/validate";
import { PLATFORMS } from "@/features/platforms/registry";
import { displayKitUrl } from "@/lib/site";
import { issueStep, stepHref, stepsFor } from "./steps";
import { useBuilderMode } from "./store";
import { IssueList, useReveal } from "./ui";

/** Everything blocking publish/save, grouped by step, each with a way to fix it. */
export function IssuesChecklist({ issues, title }: { issues: DraftIssue[]; title: string }) {
  const mode = useBuilderMode();
  const reveal = useReveal();
  const router = useRouter();
  const groups = stepsFor(mode)
    .map((step) => ({ step, items: issues.filter((i) => issueStep(mode, i.step) === step.key) }))
    .filter((g) => g.items.length > 0);

  if (groups.length === 0) return null;

  return (
    <section aria-labelledby="checklist-title" className="grid gap-4 border border-bad/60 bg-[#fdecea] p-4 sm:p-5">
      <h2 id="checklist-title" className="flex items-center gap-2 font-semibold">
        <AlertIcon className="size-4 text-bad" />
        {title}
      </h2>
      {groups.map(({ step, items }) => (
        <div key={step.key} className="grid gap-2 border-t border-bad/20 pt-3">
          <div className="flex items-baseline justify-between gap-4">
            <p className="eyebrow text-ink">{step.label}</p>
            <button
              type="button"
              onClick={() => {
                reveal(step.key);
                router.push(stepHref(mode, step));
              }}
              className="text-[0.8125rem] font-semibold underline underline-offset-2 hover:text-signal-deep"
            >
              Fix in {step.label}
            </button>
          </div>
          <IssueList issues={items} />
        </div>
      ))}
    </section>
  );
}

/** A plain-language summary of what will be published. */
export function KitSummary({ draft }: { draft: Draft }) {
  const username = draft.profile.username.trim();
  const confirmed = draft.platforms.filter((p) => hasAnalyticsContent(draft.analytics[p]) && draft.analytics[p]?.confirmed);
  const publicScreens = draft.platforms.reduce((n, p) => n + (draft.analytics[p]?.evidence.filter((e) => e.isPublic).length ?? 0), 0);
  const rows: [string, string][] = [
    ["Link", username ? displayKitUrl(username) : "Choose a username"],
    ["Platforms", draft.platforms.map((p) => PLATFORMS[p].name).join(", ") || "None yet"],
    ["Numbers", confirmed.length ? `Confirmed for ${confirmed.map((p) => PLATFORMS[p].name).join(", ")}` : "None (that's fine)"],
    ["Screenshots shown", publicScreens ? String(publicScreens) : "None. All stay private"],
    ["Collaborations", String(draft.collaborations.length)],
    ["Rates", draft.pricing.enabled ? "Shown" : "Off"],
  ];
  return (
    <dl className="grid border-t border-ink">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-4 border-b border-ink/15 py-2.5 text-sm">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
