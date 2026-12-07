"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, MailIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { requestSignIn, verifySignInCode, type DevDelivery } from "./actions";

type Phase = { kind: "email" } | { kind: "code"; email: string; dev: DevDelivery | null };

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await requestSignIn({ email: email.trim(), next });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setCode("");
        setPhase({ kind: "code", email: res.email, dev: res.dev });
      } catch {
        setError("Something went wrong. Check your connection and try again.");
      }
    });
  }

  function verify(value: string) {
    setError(null);
    startTransition(async () => {
      try {
        const res = await verifySignInCode({ code: value, next });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.replace(res.next);
        router.refresh();
      } catch {
        setError("Something went wrong. Check your connection and try again.");
      }
    });
  }

  if (phase.kind === "code") {
    return (
      <div className="grid gap-6">
        <div className="flex items-start gap-3 border border-ink bg-paper-bright p-4 text-sm leading-relaxed">
          <MailIcon className="mt-0.5 size-5 shrink-0" />
          <p>
            If a kit belongs to <strong className="font-semibold">{phase.email}</strong>, we&apos;ve sent it a sign-in link and a
            6-digit code. They expire in 15 minutes.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 6) verify(code);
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
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                if (v.length === 6 && !pending) verify(v);
              }}
              className="h-14 w-[11rem] text-center font-mono text-2xl tracking-[0.35em]"
            />
          </Field>
          <Button type="submit" variant="primary" size="lg" disabled={code.length !== 6 || pending}>
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={send} disabled={pending}>
            Send a new code
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => {
              setError(null);
              setPhase({ kind: "email" });
            }}
          >
            Use a different email
          </Button>
        </div>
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

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="grid gap-5"
    >
      <Field label="Email" hint="The address you confirmed when you published." error={error ?? undefined}>
        <Input
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </Field>
      <div>
        <Button type="submit" variant="primary" size="lg" disabled={pending || !email.trim()}>
          {pending ? "Sending…" : "Email me a sign-in link"}
          <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
