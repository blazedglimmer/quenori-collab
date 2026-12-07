import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site/site-header";
import { LoginForm } from "@/features/publish/login-form";
import { safeNext } from "@/lib/safe-next";
import { getSession } from "@/server/session";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to edit your media kit. No password: we email you a link and a code.",
  alternates: { canonical: "/login" },
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <SiteHeader minimal />
      <main id="main" className="mx-auto grid max-w-xl gap-8 px-5 py-16 sm:py-24">
        <div className="grid gap-3">
          <h1 className="display-serif text-headline">Sign in</h1>
          <p className="text-[1.0625rem] leading-relaxed text-ink-soft">
            No password to remember. We&apos;ll email you a link and a code.
          </p>
        </div>
        <Suspense fallback={<div aria-hidden className="h-36 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />}>
          <LoginContent searchParams={searchParams} />
        </Suspense>
        <p className="border-t border-ink/15 pt-6 text-sm text-muted">
          No kit yet?{" "}
          <Link href="/create" className="font-semibold text-ink underline underline-offset-2">
            Create one for free
          </Link>
          . You only need an email when you publish.
        </p>
      </main>
    </>
  );
}

async function LoginContent({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await getSession()) redirect(next);
  return <LoginForm next={next} />;
}
