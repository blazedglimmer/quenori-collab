import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight } from "@/components/icons";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { buttonVariants } from "@/components/ui/button";
import { Directory } from "@/features/explore/directory";
import { describeDatabaseError, isDatabaseUnavailable } from "@/server/db-errors";
import { getDirectory, type DirectoryEntry } from "@/server/kits/load";

export const metadata: Metadata = {
  title: "Explore creators",
  description:
    "Browse creators on X, Instagram, LinkedIn, TikTok, Facebook and YouTube who chose to list their media kits. Audience insights, collaborations and rates in one place.",
  alternates: { canonical: "/explore" },
};

export default function ExplorePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid max-w-[88rem] gap-10 px-5 pb-24 pt-12 md:px-8 md:pt-16">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <div className="grid gap-4">
            <p className="eyebrow text-muted">Creator directory</p>
            <h1 className="display-serif text-display font-medium">Explore creators</h1>
          </div>
          <div className="grid gap-4 text-[0.9375rem] leading-relaxed text-ink-soft">
            <p>
              Every creator here chose to be listed. Follower counts are reported by each creator; open a kit to see where its
              numbers come from and how they&apos;re labelled.
            </p>
            <div>
              <Link href="/create" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Create your own kit
                <ArrowRight />
              </Link>
            </div>
          </div>
        </div>
        <Suspense fallback={<DirectorySkeleton />}>
          <DirectoryResults />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

/**
 * The listing itself. When the database is reachable the cached result is part of
 * the prerendered page as before. When it isn't, the failure is logged and a notice
 * is shown, but only at request time: `connection()` keeps an outage during a build
 * or revalidation from being baked into the static page. Any other error (a schema
 * mismatch, a bad query) is rethrown to the error boundary.
 */
async function DirectoryResults() {
  let entries: DirectoryEntry[];
  try {
    entries = await getDirectory();
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    const { name, code, message } = describeDatabaseError(error);
    console.error(`[explore] creator directory unavailable: ${name}${code ? ` [${code}]` : ""}: ${message}`);
    await connection();
    return <DirectoryUnavailable />;
  }
  return <Directory entries={entries} />;
}

function DirectoryUnavailable() {
  return (
    <div role="status" className="grid gap-3 border-y border-ink py-8">
      <p className="eyebrow text-muted">Temporarily unavailable</p>
      <p className="display-serif text-headline">The directory didn&apos;t load.</p>
      <p className="max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft">
        We couldn&apos;t reach the creator listings just now. Every published kit still works at its own link. Try again in a
        minute.
      </p>
      <div>
        <a href="/explore" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Try again
        </a>
      </div>
    </div>
  );
}

function DirectorySkeleton() {
  return (
    <div className="grid gap-10">
      <div aria-hidden className="h-[5.25rem] border-y border-ink" />
      <ul aria-hidden className="grid gap-px border border-ink bg-ink sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-56 bg-paper">
            <div className="m-6 h-14 w-14 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">
        Loading creators…
      </p>
    </div>
  );
}
