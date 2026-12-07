"use client";

import { useDeferredValue } from "react";
import { Check } from "@/components/icons";
import { IssuesChecklist } from "../checklist";
import { PreviewPane } from "../preview-pane";
import { useBuilder, useBuilderMode } from "../store";
import { Notice, useAllIssues } from "../ui";

export function PreviewStep() {
  const draft = useBuilder((s) => s.draft);
  const deferred = useDeferredValue(draft);
  const issues = useAllIssues();
  const mode = useBuilderMode();

  return (
    <div className="grid gap-8">
      {issues.length > 0 ? (
        <IssuesChecklist
          issues={issues}
          title={`${issues.length} ${issues.length === 1 ? "thing" : "things"} to fix before you ${mode === "create" ? "publish" : "save"}`}
        />
      ) : (
        <Notice tone="good" icon={<Check />}>
          Everything checks out. {mode === "create" ? "Publish when you're ready." : "Save to update your live kit."}
        </Notice>
      )}
      <p className="text-sm text-muted">
        Use the tabs inside the preview to see each platform&apos;s page. Links are switched off here.
      </p>
      <div className="h-[min(82dvh,60rem)] border border-ink">
        <PreviewPane draft={deferred} variant="full" initialDevice="desktop" />
      </div>
    </div>
  );
}
