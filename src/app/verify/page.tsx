import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailIcon } from "@/components/icons";
import { SiteHeader } from "@/components/site/site-header";
import { VerifyForm } from "@/features/publish/verify-form";

export const metadata: Metadata = {
  title: "Confirm your email",
  robots: { index: false, follow: false },
  // The token is in the URL: never send it onwards in a Referer header.
  referrer: "no-referrer",
};

export default function VerifyPage({ searchParams }: PageProps<"/verify">) {
  return (
    <>
      <SiteHeader minimal />
      <main id="main" className="mx-auto grid max-w-xl gap-8 px-5 py-16 sm:py-24">
        <MailIcon className="size-8" />
        <div className="grid gap-3">
          <h1 className="display-serif text-headline">Confirm it&apos;s you</h1>
          <p className="text-[1.0625rem] leading-relaxed text-ink-soft">
            Press the button to finish. If you&apos;re publishing, your kit goes live right away.
          </p>
        </div>
        <Suspense fallback={<div aria-hidden className="h-12 w-56 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />}>
          <VerifyContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function VerifyContent({ searchParams }: { searchParams: PageProps<"/verify">["searchParams"] }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.slice(0, 200) : "";
  const next = typeof params.next === "string" ? params.next.slice(0, 500) : "";
  if (!token) {
    return (
      <p className="border border-bad/60 bg-[#fdecea] p-4 text-sm">
        This link is incomplete. Open the latest email from us, or{" "}
        <Link href="/login" className="font-semibold underline underline-offset-2">
          request a new sign-in link
        </Link>
        .
      </p>
    );
  }
  return <VerifyForm token={token} next={next} />;
}
