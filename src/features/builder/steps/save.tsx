"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { AlertIcon, ArrowUpRight, Check } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { DraftIssue } from "@/features/draft/validate";
import { saveKitAction } from "@/features/studio/actions";
import { kitPath } from "@/lib/site";
import { IssuesChecklist, KitSummary } from "../checklist";
import { issueStep } from "../steps";
import { useBuilder, useBuilderStore } from "../store";
import { Notice, useAllIssues, useReveal } from "../ui";

export function SaveStep() {
  const store = useBuilderStore();
  const draft = useBuilder((s) => s.draft);
  const dirty = useBuilder((s) => s.dirty);
  const localIssues = useAllIssues();
  const reveal = useReveal();
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const [serverIssues, setServerIssues] = useState<DraftIssue[]>([]);
  const issues = localIssues.length > 0 ? localIssues : serverIssues;

  function save() {
    setOutcome(null);
    if (localIssues.length > 0) {
      for (const issue of localIssues) reveal(issueStep("edit", issue.step));
      setOutcome({ ok: false, text: "Fix the items above first." });
      return;
    }
    const submitted = store.getState().draft;
    startTransition(async () => {
      try {
        const res = await saveKitAction({ draft: submitted });
        if (!res.ok) {
          setOutcome({ ok: false, text: res.error });
          setServerIssues(res.issues ?? []);
          return;
        }
        setServerIssues([]);
        // Only clean if nothing changed while the save was in flight.
        if (store.getState().draft === submitted) store.getState().markClean();
        setOutcome({ ok: true, text: "Saved. Your live kit is updated." });
      } catch {
        setOutcome({ ok: false, text: "Something went wrong. Check your connection and try again." });
      }
    });
  }

  return (
    <div className="grid gap-10">
      {issues.length > 0 ? <IssuesChecklist issues={issues} title="Before you save" /> : null}

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">What brands will see</h2>
        <KitSummary draft={draft} />
      </section>

      <section className="grid gap-4 border border-ink bg-paper-bright p-5 sm:p-6">
        <p className="text-sm leading-relaxed text-ink-soft">
          {dirty
            ? "Saving replaces what's on your live kit right away. Changed numbers are stamped with today's confirmation."
            : "No unsaved changes. Your live kit matches this editor."}
        </p>
        {outcome ? (
          outcome.ok ? (
            <Notice tone="good" icon={<Check />}>
              {outcome.text}{" "}
              <Link href={kitPath(draft.profile.username)} target="_blank" className="font-semibold underline underline-offset-2">
                View your kit
              </Link>
            </Notice>
          ) : (
            <p role="alert" className="flex items-start gap-2 text-sm font-medium text-bad">
              <AlertIcon className="mt-0.5 size-4 shrink-0" />
              {outcome.text}
            </p>
          )
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="signal" size="lg" onClick={save} disabled={pending || !dirty}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link href="/studio">
              Back to studio
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
