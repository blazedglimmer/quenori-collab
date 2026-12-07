"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { CopyIcon, PencilIcon, PrinterIcon, ShareIcon } from "@/components/icons";
import { cn } from "@/lib/cn";

const actionClass =
  "inline-flex h-9 items-center gap-1.5 border border-kit-fg/30 px-3 text-[0.8125rem] font-semibold transition-colors hover:border-kit-fg hover:bg-kit-fg hover:text-kit-bg disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

const noSubscription = () => () => {};

/** Share, copy and print actions for a kit page. Inert in the builder preview. */
export function KitActions({ url, title, preview }: { url: string; title: string; preview: boolean }) {
  const [status, setStatus] = useState<string>("");
  // The Web Share API only exists in some browsers; the server render assumes it doesn't.
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );

  useEffect(() => {
    if (!status) return;
    const t = window.setTimeout(() => setStatus(""), 2400);
    return () => window.clearTimeout(t);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
    } catch {
      setStatus("Couldn't copy. Select the address bar instead.");
    }
  }

  async function share() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") await copy();
    }
  }

  return (
    <div className="flex items-center gap-2" data-print-hide>
      {canShare ? (
        <button type="button" className={actionClass} onClick={share} disabled={preview}>
          <ShareIcon />
          <span className="hidden @lg/kit:inline">Share</span>
        </button>
      ) : null}
      <button type="button" className={actionClass} onClick={copy} disabled={preview} aria-label="Copy link to this media kit">
        <CopyIcon />
        <span className="hidden @lg/kit:inline">Copy link</span>
      </button>
      <button type="button" className={actionClass} onClick={() => window.print()} disabled={preview} aria-label="Save as PDF or print">
        <PrinterIcon />
        <span className="hidden @3xl/kit:inline">Save PDF</span>
      </button>
      <span role="status" aria-live="polite" className={cn("text-[0.75rem] font-medium", status ? "" : "sr-only")}>
        {status}
      </span>
    </div>
  );
}

/**
 * Shows an "Edit your kit" pill when the signed-in owner views their own page.
 * Runs in the browser so the public page itself stays fully static.
 */
export function OwnerPill({ username }: { username: string }) {
  const [owner, setOwner] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/session", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { username?: string | null } | null) => {
        if (!cancelled && data?.username && data.username === username) setOwner(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [username]);
  if (!owner) return null;
  return (
    <Link
      href="/studio"
      data-print-hide
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 bg-kit-fg px-4 py-3 text-[0.875rem] font-semibold text-kit-bg shadow-[4px_4px_0_var(--kit-accent)] hover:-translate-y-0.5"
    >
      <PencilIcon className="size-4" />
      Edit your kit
    </Link>
  );
}

/** Counts one view per visitor per day without making the page dynamic. */
export function ViewBeacon({ username, surface }: { username: string; surface: string }) {
  useEffect(() => {
    const body = JSON.stringify({ username, surface, referrer: document.referrer || null });
    const sent = typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/views", new Blob([body], { type: "application/json" }));
    if (!sent) {
      fetch("/api/views", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [username, surface]);
  return null;
}
