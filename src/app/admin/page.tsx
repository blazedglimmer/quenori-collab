import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowUpRight } from "@/components/icons";
import { Wordmark } from "@/components/site/wordmark";
import { Button } from "@/components/ui/button";
import { dismissReport, restoreKit, suspendKit } from "@/features/admin/actions";
import { REPORT_REASON_LABELS } from "@/features/report/reasons";
import { kitPath } from "@/lib/site";
import { db } from "@/server/db";
import { getSession, isAdmin } from "@/server/session";

// No title here: the static part of this route is sent before the session is
// checked, so it says nothing about moderation.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const when = (d: Date) => d.toLocaleString("en", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";

export default function AdminPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<div aria-hidden className="mx-auto mt-24 h-64 max-w-6xl animate-pulse bg-ink/[0.06] motion-reduce:animate-none" />}>
        <Moderation />
      </Suspense>
    </div>
  );
}

async function Moderation() {
  const session = await getSession();
  // Not "forbidden": everyone else gets the ordinary not-found page.
  if (!isAdmin(session) || session?.deletedAt) notFound();

  const [creators, suspended, log] = await Promise.all([
    db.creator.findMany({
      where: { reports: { some: { status: "OPEN" } } },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        username: true,
        status: true,
        isDemo: true,
        deletedAt: true,
        publishedAt: true,
        profile: { select: { displayName: true } },
        reports: {
          where: { status: "OPEN" },
          orderBy: { createdAt: "desc" },
          select: { id: true, reason: true, details: true, reporterEmail: true, createdAt: true },
        },
      },
    }),
    db.creator.findMany({
      where: { status: "SUSPENDED" },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: { id: true, username: true, updatedAt: true, profile: { select: { displayName: true } } },
    }),
    db.moderationRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, action: true, reason: true, actorEmail: true, createdAt: true, creator: { select: { username: true } } },
    }),
  ]);

  return (
    <>
      <header className="border-b border-ink">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-5 sm:px-8">
          <Wordmark />
          <span aria-hidden className="h-5 w-px bg-ink/25" />
          <span className="text-sm font-semibold">Moderation</span>
        </div>
      </header>

      <main id="main" className="mx-auto grid max-w-6xl gap-12 px-5 py-10 sm:px-8">
        <section aria-labelledby="open-title" className="grid gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 id="open-title" className="display-serif text-headline">
              Open reports
            </h1>
            <p className="text-sm text-muted">Signed in as {session?.email}</p>
          </div>
          {creators.length === 0 ? (
            <p className="border border-dashed border-ink/40 p-6 text-sm text-muted">No open reports.</p>
          ) : (
            <ul className="grid gap-4">
              {creators.map((c) => (
                <li key={c.id} className="grid gap-4 border border-ink bg-paper-bright p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="grid gap-1">
                      <p className="text-lg font-semibold">
                        {c.profile?.displayName ?? c.username}{" "}
                        <span className="font-mono text-sm font-normal text-muted">@{c.username}</span>
                      </p>
                      <p className="text-[0.8125rem] text-muted">
                        {c.deletedAt ? "Deleted by owner" : c.status === "PUBLISHED" ? "Live" : c.status === "SUSPENDED" ? "Suspended" : "Offline"}
                        {c.isDemo ? " · demo profile" : ""} · {c.reports.length} open {c.reports.length === 1 ? "report" : "reports"}
                      </p>
                    </div>
                    <Link
                      href={kitPath(c.username)}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-2"
                    >
                      View kit
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </div>

                  <ul className="grid gap-2">
                    {c.reports.map((r) => (
                      <li key={r.id} className="grid gap-2 border-t border-ink/15 pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                        <div className="grid gap-1 text-sm">
                          <p>
                            <span className="font-semibold">{REPORT_REASON_LABELS[r.reason].label}</span>
                            <span className="text-muted"> · {when(r.createdAt)}</span>
                          </p>
                          {r.details ? <p className="whitespace-pre-line text-ink-soft">{r.details}</p> : null}
                          {r.reporterEmail ? <p className="text-[0.8125rem] text-muted">Reporter: {r.reporterEmail}</p> : null}
                        </div>
                        <form action={dismissReport} className="flex items-center gap-2">
                          <input type="hidden" name="reportId" value={r.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            Dismiss
                          </Button>
                        </form>
                      </li>
                    ))}
                  </ul>

                  {c.status !== "SUSPENDED" ? (
                    <form action={suspendKit} className="flex flex-wrap items-end gap-2 border-t border-ink/15 pt-4">
                      <input type="hidden" name="creatorId" value={c.id} />
                      <label className="grid min-w-[16rem] flex-1 gap-1 text-[0.8125rem] font-semibold">
                        Note for the record
                        <input
                          name="note"
                          maxLength={1000}
                          className="h-9 border border-ink/30 bg-paper px-3 text-sm font-normal"
                          placeholder="What you checked and why"
                        />
                      </label>
                      <Button type="submit" variant="danger" size="sm">
                        Take kit offline
                      </Button>
                    </form>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="suspended-title" className="grid gap-4 border-t border-ink pt-6">
          <h2 id="suspended-title" className="text-lg font-semibold">
            Suspended kits
          </h2>
          {suspended.length === 0 ? (
            <p className="text-sm text-muted">None.</p>
          ) : (
            <ul className="grid gap-2">
              {suspended.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border border-ink/20 p-4">
                  <p className="text-sm">
                    <span className="font-semibold">{c.profile?.displayName ?? c.username}</span>{" "}
                    <span className="font-mono text-muted">@{c.username}</span>
                    <span className="text-muted"> · since {when(c.updatedAt)}</span>
                  </p>
                  <form action={restoreKit} className="flex items-center gap-2">
                    <input type="hidden" name="creatorId" value={c.id} />
                    <input
                      name="note"
                      maxLength={1000}
                      aria-label={`Note for restoring @${c.username}`}
                      className="h-9 w-56 border border-ink/30 bg-paper px-3 text-sm"
                      placeholder="Reason for restoring"
                    />
                    <Button type="submit" variant="outline" size="sm">
                      Restore
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="log-title" className="grid gap-4 border-t border-ink pt-6">
          <h2 id="log-title" className="text-lg font-semibold">
            Recent decisions
          </h2>
          {log.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th scope="col" className="py-2 pr-4 font-semibold">When</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Kit</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Decision</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Note</th>
                  <th scope="col" className="py-2 font-semibold">By</th>
                </tr>
              </thead>
              <tbody>
                {log.map((m) => (
                  <tr key={m.id} className="border-b border-ink/10 align-top">
                    <td className="whitespace-nowrap py-2 pr-4 text-muted">{when(m.createdAt)}</td>
                    <td className="py-2 pr-4 font-mono">@{m.creator.username}</td>
                    <td className="py-2 pr-4">
                      {m.action === "SUSPEND" ? "Taken offline" : m.action === "RESTORE" ? "Restored" : m.action === "DISMISS_REPORT" ? "Report dismissed" : "Note"}
                    </td>
                    <td className="py-2 pr-4 text-ink-soft">{m.reason ?? "—"}</td>
                    <td className="py-2 text-muted">{m.actorEmail ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
