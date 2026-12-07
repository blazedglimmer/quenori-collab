import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site/site-header";
import { ReportForm } from "@/features/report/report-form";
import { normalizeUsername } from "@/lib/usernames";

export const metadata: Metadata = {
  title: "Report a media kit",
  robots: { index: false, follow: false },
};

export default function ReportPage({ params }: PageProps<"/report/[username]">) {
  return (
    <>
      <SiteHeader minimal />
      <main id="main" className="mx-auto grid max-w-2xl gap-8 px-5 py-14 sm:py-20">
        <Suspense fallback={<div aria-hidden className="h-96 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />}>
          <ReportContent params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function ReportContent({ params }: { params: PageProps<"/report/[username]">["params"] }) {
  const { username: raw } = await params;
  let username: string;
  try {
    username = normalizeUsername(decodeURIComponent(raw));
  } catch {
    notFound();
  }
  if (!/^[a-z0-9._-]{1,40}$/.test(username)) notFound();

  return (
    <>
      <div className="grid gap-3">
        <p className="eyebrow text-muted">Report</p>
        <h1 className="display-serif text-headline">
          Report <span className="break-all">@{username}</span>
        </h1>
        <p className="text-[1.0625rem] leading-relaxed text-ink-soft">
          Tell us if this media kit impersonates someone, shows misleading numbers or misuses a brand. Reports are private: the
          creator isn&apos;t told who sent them.
        </p>
      </div>
      <ReportForm username={username} />
    </>
  );
}
