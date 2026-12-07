import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, PencilIcon, PlatformMark } from "@/components/icons";
import { Wordmark } from "@/components/site/wordmark";
import { buttonVariants } from "@/components/ui/button";
import { PLATFORMS } from "@/features/platforms/registry";
import { PLATFORM_KEYS, type PlatformKey } from "@/features/platforms/types";
import {
  CopyLinkButton,
  DeleteAccount,
  DiscoverableToggle,
  PublishedBanner,
  PublishToggle,
  RestoreAccount,
  SignOutButton,
  UsernameForm,
} from "@/features/studio/controls";
import { formatFullCount } from "@/lib/format";
import { cn } from "@/lib/cn";
import { displayKitUrl, kitPath, kitUrl, SITE } from "@/lib/site";
import { db } from "@/server/db";
import { PLATFORM_FROM_DB } from "@/server/kits/mappings";
import { requireSession } from "@/server/session";

export const metadata: Metadata = {
  title: "Studio",
  robots: { index: false, follow: false },
};

const VIEW_DAYS = 30;

export default function StudioPage({ searchParams }: PageProps<"/studio">) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-ink bg-paper">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-5 sm:px-8">
          <Wordmark />
          <span aria-hidden className="h-5 w-px bg-ink/25" />
          <span className="text-sm font-semibold">Studio</span>
          <div className="ml-auto">
            <SignOutButton />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto grid max-w-5xl gap-12 px-5 py-10 sm:px-8 sm:py-14">
        <Suspense fallback={<StudioSkeleton />}>
          <Studio searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function Studio({ searchParams }: { searchParams: PageProps<"/studio">["searchParams"] }) {
  const [session, params] = await Promise.all([requireSession("/studio"), searchParams]);
  const host = SITE.url.replace(/^https?:\/\//, "");

  if (!session.creator) {
    return (
      <section className="grid gap-4">
        <h1 className="display-serif text-headline">No kit yet</h1>
        <p className="text-ink-soft">This account doesn&apos;t have a media kit. Create one in a few minutes.</p>
        <div>
          <Link href="/create" className={buttonVariants({ variant: "primary" })}>
            Create your kit
            <ArrowRight />
          </Link>
        </div>
      </section>
    );
  }

  const creatorId = session.creator.id;
  const since = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() - (VIEW_DAYS - 1)));
  const [creator, totalViews, bySurface, referrers] = await Promise.all([
    db.creator.findUnique({
      where: { id: creatorId },
      select: {
        username: true,
        status: true,
        discoverable: true,
        publishedAt: true,
        updatedAt: true,
        deletedAt: true,
        purgeAt: true,
        profile: { select: { displayName: true } },
        platformProfiles: { select: { platform: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
    db.profileViewEvent.count({ where: { creatorId, day: { gte: since } } }),
    db.profileViewEvent.groupBy({ by: ["surface"], where: { creatorId, day: { gte: since } }, _count: { _all: true } }),
    db.profileViewEvent.groupBy({
      by: ["referrerHost"],
      where: { creatorId, day: { gte: since }, referrerHost: { not: null } },
      _count: { referrerHost: true },
      orderBy: { _count: { referrerHost: "desc" } },
      take: 5,
    }),
  ]);
  if (!creator) return null;

  const deleted = Boolean(session.deletedAt || creator.deletedAt);
  const platforms: PlatformKey[] = creator.platformProfiles.map((p) => PLATFORM_FROM_DB[p.platform]);
  const name = creator.profile?.displayName || creator.username;
  const live = creator.status === "PUBLISHED" && !deleted;
  const url = kitUrl(creator.username);

  if (deleted) {
    const purge = creator.purgeAt ?? session.purgeAt;
    return (
      <section className="grid gap-5 border border-bad/60 bg-[#fdecea] p-6 sm:p-8">
        <p className="eyebrow text-bad">Scheduled for deletion</p>
        <h1 className="display-serif text-headline">Your kit is offline</h1>
        <p className="max-w-prose leading-relaxed">
          {purge
            ? `Everything will be permanently deleted on ${purge.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}.`
            : "Everything will be permanently deleted soon."}{" "}
          Restore your account to bring your kit back exactly as it was.
        </p>
        <RestoreAccount />
      </section>
    );
  }

  const surfaceViews = new Map(bySurface.map((s) => [s.surface, s._count._all]));

  return (
    <>
      {params.published === "1" && live ? <PublishedBanner url={url} display={displayKitUrl(creator.username)} /> : null}

      <section className="grid gap-6">
        <div className="grid gap-2">
          <p className="eyebrow text-muted">Your studio</p>
          <h1 className="display-serif text-headline">{name}</h1>
        </div>
        <div className="grid gap-4 border border-ink bg-paper-bright p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="grid min-w-0 gap-1.5">
            <p className="flex items-center gap-2 text-[0.8125rem] font-semibold">
              <span aria-hidden className={cn("size-2 rounded-full", live ? "bg-good" : "bg-warn")} />
              {creator.status === "SUSPENDED" ? "Suspended after review" : live ? "Live" : "Offline"}
            </p>
            <p className="truncate font-mono text-lg">{displayKitUrl(creator.username)}</p>
            <p className="text-[0.8125rem] text-muted">
              Last updated {creator.updatedAt.toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyLinkButton url={url} />
            {live ? (
              <Link href={kitPath(creator.username)} target="_blank" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Open
                <ArrowUpRight />
              </Link>
            ) : null}
            <Link href="/studio/edit" className={buttonVariants({ variant: "primary", size: "sm" })}>
              <PencilIcon />
              Edit kit
            </Link>
          </div>
        </div>
        {platforms.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Platform pages">
            {platforms.map((p) => (
              <li key={p}>
                <Link
                  href={kitPath(creator.username, p)}
                  target="_blank"
                  className="inline-flex h-9 items-center gap-2 border border-ink/20 px-3 text-[0.8125rem] font-medium hover:border-ink"
                >
                  <PlatformMark platform={p} className="size-3.5" />
                  {displayKitUrl(creator.username, p).replace(host, "")}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="views-title" className="grid gap-5 border-t border-ink pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="views-title" className="text-lg font-semibold">
            Kit views
          </h2>
          <p className="text-[0.8125rem] text-muted">Last {VIEW_DAYS} days · one per visitor, page and day · your own visits excluded</p>
        </div>
        {totalViews === 0 ? (
          <p className="max-w-prose text-sm leading-relaxed text-muted">
            No views yet. Put your link in your bio or send it to a brand, and visits will show up here.
          </p>
        ) : (
          <div className="grid gap-8 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
            <p className="grid content-start gap-1">
              <span className="display-serif text-[3.5rem] leading-none">{formatFullCount(totalViews)}</span>
              <span className="text-sm text-muted">views</span>
            </p>
            <table className="w-full text-sm">
              <caption className="eyebrow mb-2 text-left text-muted">By page</caption>
              <tbody>
                {(["index", ...PLATFORM_KEYS] as const)
                  .filter((s) => surfaceViews.has(s))
                  .map((s) => (
                    <tr key={s} className="border-b border-ink/10">
                      <th scope="row" className="py-2 text-left font-medium">
                        {s === "index" ? "Overview" : PLATFORMS[s].name}
                      </th>
                      <td className="py-2 text-right font-mono">{surfaceViews.get(s)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <table className="w-full text-sm">
              <caption className="eyebrow mb-2 text-left text-muted">Top referrers</caption>
              <tbody>
                {referrers.length === 0 ? (
                  <tr>
                    <td className="py-2 text-muted">Direct visits only so far.</td>
                  </tr>
                ) : (
                  referrers.map((r) => (
                    <tr key={r.referrerHost} className="border-b border-ink/10">
                      <th scope="row" className="max-w-0 truncate py-2 text-left font-medium">
                        {r.referrerHost}
                      </th>
                      <td className="py-2 text-right font-mono">{r._count.referrerHost}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="settings" aria-labelledby="settings-title" className="grid scroll-mt-20 gap-8 border-t border-ink pt-6">
        <h2 id="settings-title" className="text-lg font-semibold">
          Settings
        </h2>
        <div className="grid max-w-2xl gap-8">
          {creator.status !== "SUSPENDED" ? <PublishToggle published={creator.status === "PUBLISHED"} /> : null}
          <DiscoverableToggle initial={creator.discoverable} />
          <UsernameForm current={creator.username} host={host} />
          <div className="grid gap-3 border-t border-ink/15 pt-6">
            <p className="text-sm font-semibold">Signed in as {session.email}</p>
            <p className="text-[0.8125rem] text-muted">Only you see this address. It isn&apos;t shown on your kit.</p>
          </div>
          <div className="grid gap-3 border border-bad/40 p-5">
            <p className="text-sm font-semibold">Delete account</p>
            <p className="text-[0.8125rem] leading-snug text-muted">
              Takes your kit offline immediately. You have 30 days to change your mind by signing in.
            </p>
            <div>
              <DeleteAccount username={creator.username} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function StudioSkeleton() {
  return (
    <div aria-hidden className="grid gap-6">
      <div className="h-12 w-64 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
      <div className="h-32 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
      <div className="h-48 animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />
    </div>
  );
}
