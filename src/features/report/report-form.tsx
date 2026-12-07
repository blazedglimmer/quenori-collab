"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { AlertIcon, ArrowLeft, Check } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { kitPath } from "@/lib/site";
import { submitReport } from "./actions";
import { REASONS_NEEDING_DETAILS, REPORT_DETAILS_MAX, REPORT_REASON_LABELS, REPORT_REASONS, type ReportReasonKey } from "./reasons";

export function ReportForm({ username }: { username: string }) {
  const legendId = useId();
  const [reason, setReason] = useState<ReportReasonKey | null>(null);
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<{ text: string; field?: "reason" | "details" | "email" } | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <div role="status" className="grid gap-4 border border-ink bg-paper-bright p-6">
        <p className="flex items-center gap-2 font-semibold">
          <Check className="size-4 text-good" />
          Report sent
        </p>
        <p className="max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
          Thanks for flagging this. A moderator will review the kit and can take it offline if it breaks the rules.
          {email ? " We'll only use your email to follow up on this report." : ""}
        </p>
        <div>
          <Link href={kitPath(username)} className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-2">
            <ArrowLeft className="size-4" />
            Back to the kit
          </Link>
        </div>
      </div>
    );
  }

  const needsDetails = reason !== null && REASONS_NEEDING_DETAILS.includes(reason);

  function submit() {
    setError(null);
    if (!reason) {
      setError({ text: "Choose what's wrong.", field: "reason" });
      return;
    }
    if (needsDetails && details.trim().length < 10) {
      setError({ text: "Add a few words so a moderator can look into it.", field: "details" });
      return;
    }
    startTransition(async () => {
      try {
        const res = await submitReport({ username, reason, details, email });
        if (res.ok) setSent(true);
        else setError({ text: res.error, field: res.field });
      } catch {
        setError({ text: "Something went wrong. Check your connection and try again." });
      }
    });
  }

  return (
    <form
      noValidate
      className="grid gap-8"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <fieldset className="grid gap-3" aria-describedby={error?.field === "reason" ? `${legendId}-error` : undefined}>
        <legend id={legendId} className="mb-2 text-base font-semibold">
          What&apos;s wrong with this kit?
        </legend>
        <div className="grid gap-2">
          {REPORT_REASONS.map((key) => {
            const option = REPORT_REASON_LABELS[key];
            const checked = reason === key;
            return (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer items-start gap-3 border p-4 transition-colors",
                  checked ? "border-ink bg-paper-bright" : "border-ink/25 hover:border-ink/60",
                )}
              >
                <input
                  type="radio"
                  name="reason"
                  value={key}
                  checked={checked}
                  onChange={() => setReason(key)}
                  className="mt-1 size-4 shrink-0 accent-ink"
                />
                <span className="grid gap-0.5">
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-[0.8125rem] leading-snug text-muted">{option.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
        {error?.field === "reason" ? (
          <p id={`${legendId}-error`} role="alert" className="text-[0.8125rem] font-medium text-bad">
            {error.text}
          </p>
        ) : null}
      </fieldset>

      <Field
        label="Details"
        optional={!needsDetails}
        hint="What should a moderator look at? Links to the real account or the original work help."
        error={error?.field === "details" ? error.text : undefined}
      >
        <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={5} maxLength={REPORT_DETAILS_MAX} />
      </Field>

      <Field
        label="Your email"
        optional
        hint="Only moderators see it, and only to follow up on this report. Leave it empty to report anonymously."
        error={error?.field === "email" ? error.text : undefined}
      >
        <Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>

      {error && !error.field ? (
        <p role="alert" className="flex items-start gap-2 text-sm font-medium text-bad">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          {error.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" variant="primary" size="lg" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </Button>
        <Link href={kitPath(username)} className="text-sm font-semibold text-muted underline-offset-2 hover:text-ink hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
