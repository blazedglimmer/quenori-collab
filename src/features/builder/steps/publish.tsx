"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AlertIcon, ArrowRight, Check, MailIcon, RefreshIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/controls";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { isValidEmail, type DraftIssue } from "@/features/draft/validate";
import { requestPublish, verifyPublishCode, type DevDelivery } from "@/features/publish/actions";
import { displayKitUrl } from "@/lib/site";
import { IssuesChecklist, KitSummary } from "../checklist";
import { issueStep } from "../steps";
import { useBuilder, useBuilderStore } from "../store";
import { Notice, useAllIssues, useReveal } from "../ui";

type Phase =
  | { kind: "form" }
  | { kind: "sent"; email: string; expiresAt: string; dev: DevDelivery | null }
  | { kind: "done"; username: string };

export function PublishStep() {
  const store = useBuilderStore();
  const draft = useBuilder((s) => s.draft);
  const localIssues = useAllIssues();
  const reveal = useReveal();
  const router = useRouter();
  const attestId = useId();
  const [phase, setPhase] = useState<Phase>({ kind: "form" });
  const [email, setEmail] = useState(() => (isValidEmail(draft.profile.contactEmail) ? draft.profile.contactEmail : ""));
  const [attested, setAttested] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverIssues, setServerIssues] = useState<DraftIssue[]>([]);
  const [pending, startTransition] = useTransition();

  const issues = localIssues.length > 0 ? localIssues : serverIssues;

  function send() {
    setError(null);
    if (localIssues.length > 0) {
      for (const issue of localIssues) reveal(issueStep("create", issue.step));
      setError("Fix the items above first.");
      return;
    }
    if (!isValidEmail(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!attested) {
      setError("Confirm that these accounts are yours.");
      return;
    }
    startTransition(async () => {
      try {
        const res = await requestPublish({ draft: store.getState().draft, email: email.trim(), attested });
        if (!res.ok) {
          setError(res.error);
          setServerIssues(res.issues ?? []);
          return;
        }
        setServerIssues([]);
        setPhase({ kind: "sent", email: res.email, expiresAt: res.expiresAt, dev: res.dev });
      } catch {
        setError("Something went wrong. Check your connection and try again.");
      }
    });
  }

  function verify(code: string) {
    setError(null);
    startTransition(async () => {
      try {
        const res = await verifyPublishCode(code);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setPhase({ kind: "done", username: res.username });
        // The kit is live and owned by the new account: this browser's draft is done.
        store.persist.clearStorage();
        router.replace("/studio?published=1");
      } catch {
        setError("Something went wrong. Check your connection and try again.");
      }
    });
  }

  if (phase.kind === "done") {
    return (
      <Notice tone="good" icon={<Check />}>
        <p className="font-semibold">Your kit is live at {displayKitUrl(phase.username)}.</p>
        <p>Opening your studio…</p>
      </Notice>
    );
  }

  if (phase.kind === "sent") {
    return (
      <VerifyPanel
        phase={phase}
        pending={pending}
        error={error}
        onVerify={verify}
        onResend={send}
        onChangeEmail={() => {
          setError(null);
          setPhase({ kind: "form" });
        }}
      />
    );
  }

  return (
    <div className="grid gap-10">
      {issues.length > 0 ? <IssuesChecklist issues={issues} title="Before you publish" /> : null}

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">What brands will see</h2>
        <KitSummary draft={draft} />
      </section>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="grid gap-5 border border-ink bg-paper-bright p-5 sm:p-6"
      >
        <div className="grid gap-1">
          <h2 className="text-lg font-semibold">Confirm your email to publish</h2>
          <p className="text-sm leading-relaxed text-muted">
            We&apos;ll email you a link and a 6-digit code. Your kit goes live the moment you confirm. Nothing is public before
            that.
          </p>
        </div>
        <Field label="Email" hint="For signing in and important account messages. It isn't shown on your kit.">
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </Field>
        <div className="flex items-start gap-3">
          <Checkbox id={attestId} checked={attested} onCheckedChange={(v) => setAttested(v === true)} className="mt-0.5" />
          <label htmlFor={attestId} className="cursor-pointer text-sm leading-snug">
            I&apos;m the creator behind these accounts, or authorised to represent them, and the numbers I confirmed are accurate.
            I agree to the{" "}
            <Link href="/terms" target="_blank" className="font-semibold underline underline-offset-2">
              Terms
            </Link>{" "}
            and the{" "}
            <Link href="/privacy" target="_blank" className="font-semibold underline underline-offset-2">
              Privacy notice
            </Link>
            .
          </label>
        </div>
        {error ? (
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-bad">
            <AlertIcon className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" variant="signal" size="lg" disabled={pending}>
            {pending ? "Sending…" : "Send verification email"}
            <ArrowRight />
          </Button>
        </div>
      </form>
    </div>
  );
}

function VerifyPanel({
  phase,
  pending,
  error,
  onVerify,
  onResend,
  onChangeEmail,
}: {
  phase: Extract<Phase, { kind: "sent" }>;
  pending: boolean;
  error: string | null;
  onVerify: (code: string) => void;
  onResend: () => void;
  onChangeEmail: () => void;
}) {
  const [code, setCode] = useState("");
  const expires = new Date(phase.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="grid gap-8">
      <section className="grid gap-5 border border-ink bg-paper-bright p-5 sm:p-8">
        <MailIcon className="size-7" />
        <div className="grid gap-2">
          <h2 className="display-serif text-title">Check your inbox</h2>
          <p className="max-w-prose leading-relaxed text-ink-soft">
            We sent a link and a code to <strong className="font-semibold text-ink">{phase.email}</strong>. Open the link on any
            device, or enter the code here. Both expire at {expires}.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) onVerify(code);
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <Field label="6-digit code" error={error ?? undefined}>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(next);
                if (next.length === 6 && !pending) onVerify(next);
              }}
              className="h-14 w-[11rem] text-center font-mono text-2xl tracking-[0.35em]"
            />
          </Field>
          <Button type="submit" variant="signal" size="lg" disabled={code.length !== 6 || pending}>
            {pending ? "Publishing…" : "Publish my kit"}
          </Button>
        </form>
        <div className="flex flex-wrap gap-2 border-t border-ink/15 pt-4">
          <Button variant="ghost" size="sm" onClick={onResend} disabled={pending}>
            <RefreshIcon />
            Send a new code
          </Button>
          <Button variant="ghost" size="sm" onClick={onChangeEmail} disabled={pending}>
            Use a different email
          </Button>
        </div>
        <p className="text-[0.8125rem] text-muted">
          Confirmed with the link on another device? Your kit is live there. To manage it here,{" "}
          <Link href="/login" className="font-semibold underline underline-offset-2">
            sign in
          </Link>
          .
        </p>
      </section>

      {phase.dev ? (
        <section className="grid gap-2 border border-dashed border-warn bg-[#fff6dc] p-4 text-sm">
          <p className="font-semibold">Development mode: email isn&apos;t configured</p>
          <p className="text-ink-soft">RESEND_API_KEY isn&apos;t set, so no email was sent. Use this code or link instead.</p>
          <p className="font-mono text-xl tracking-[0.3em]">{phase.dev.code}</p>
          <a href={phase.dev.link} className="break-all font-mono text-[0.8125rem] underline underline-offset-2">
            {phase.dev.link}
          </a>
        </section>
      ) : null}
    </div>
  );
}
