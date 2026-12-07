"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : null;

  return (
    <main id="main" className="mx-auto grid min-h-[70dvh] max-w-2xl content-center gap-6 px-5 py-20">
      <p className="eyebrow text-muted">Something went wrong</p>
      <h1 className="display-serif text-headline">This page didn&apos;t load.</h1>
      <p className="text-[1.0625rem] leading-relaxed text-ink-soft">
        It&apos;s on our side, not yours. If you were building a kit, your draft is saved in this browser. Try again, or come
        back in a minute.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/" className={buttonVariants({ variant: "ghost" })}>
          Go to the home page
        </Link>
      </div>
      {digest ? <p className="font-mono text-[0.75rem] text-muted">Reference: {digest}</p> : null}
    </main>
  );
}
