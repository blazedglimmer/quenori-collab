import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, FlagIcon, PlatformMark } from "@/components/icons";
import { PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/format";
import { displayKitUrl, kitPath, kitUrl, SITE } from "@/lib/site";
import { kitThemeAttributes } from "../appearance";
import type { KitModel } from "../model";
import { KitActions } from "./kit-actions";

export type KitSurface = "index" | PlatformKey;

export function surfaceHref(model: KitModel, surface: KitSurface): string {
  if (!model.username) return "#";
  return surface === "index" ? kitPath(model.username) : kitPath(model.username, surface);
}

/** Themed root of a media kit. Width-driven layout via container queries. */
export function KitShell({
  model,
  surface,
  children,
  embedded = false,
  extras,
}: {
  model: KitModel;
  surface: KitSurface;
  children: ReactNode;
  /** Rendered inside another page (builder preview, landing example): no page landmarks. */
  embedded?: boolean;
  /** Page-level additions that need the kit theme (the owner's edit pill). */
  extras?: ReactNode;
}) {
  return (
    <div {...kitThemeAttributes(model.appearance)} className="@container/kit relative min-h-full bg-kit-bg font-sans text-kit-fg">
      {model.isDemo ? (
        <p className="bg-kit-fg px-5 py-2 text-center text-[0.8125rem] font-medium text-kit-bg" data-print-hide>
          Demo profile: a fictional creator with illustrative numbers. It doesn&apos;t describe a real person or brand.
        </p>
      ) : null}
      <KitTopbar model={model} surface={surface} />
      {embedded ? <div>{children}</div> : <main id="main">{children}</main>}
      <KitFooter model={model} />
      {extras}
    </div>
  );
}

function KitTopbar({ model, surface }: { model: KitModel; surface: KitSurface }) {
  const surfaces: KitSurface[] = ["index", ...model.platforms.map((p) => p.key)];
  const url = model.username ? kitUrl(model.username, surface === "index" ? undefined : surface) : SITE.url;
  return (
    <header className="sticky top-0 z-30 border-b border-kit-fg/15 bg-kit-bg/92 backdrop-blur-sm print:static" data-print-hide>
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-3 @3xl:px-10">
        <p className="flex min-w-0 items-center gap-2 font-mono text-[0.75rem]">
          <span aria-hidden className="inline-block size-2.5 bg-kit-accent" />
          <span className="truncate">{model.username ? displayKitUrl(model.username) : "Your media kit"}</span>
        </p>
        <nav aria-label="Media kit pages" className="order-3 -mx-5 w-[calc(100%+2.5rem)] overflow-x-auto px-5 @4xl:order-none @4xl:mx-0 @4xl:w-auto @4xl:flex-1 @4xl:px-0">
          {surfaces.length > 1 ? (
            <ul className="flex gap-1">
              {surfaces.map((s) => {
                const active = s === surface;
                return (
                  <li key={s}>
                    <a
                      href={surfaceHref(model, s)}
                      data-kit-surface={s}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "inline-flex h-8 items-center gap-1.5 whitespace-nowrap px-3 text-[0.8125rem] font-semibold transition-colors",
                        active ? "bg-kit-fg text-kit-bg" : "hover:bg-kit-fg/10",
                      )}
                    >
                      {s === "index" ? "Overview" : <PlatformMark platform={s} className="size-3.5" />}
                      {s === "index" ? null : PLATFORMS[s].name}
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </nav>
        <div className="ml-auto">
          <KitActions url={url} title={`${model.profile.displayName || "Media kit"} — media kit`} preview={model.isPreview} />
        </div>
      </div>
    </header>
  );
}

function KitFooter({ model }: { model: KitModel }) {
  const published = formatDay(model.publishedAt);
  const updated = formatDay(model.updatedAt);
  return (
    <footer className="border-t border-kit-fg/20">
      <div className="mx-auto grid max-w-[90rem] gap-8 px-5 py-12 @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:px-10">
        <div className="grid max-w-prose gap-2 text-[0.8125rem] leading-relaxed text-kit-muted">
          <p className="text-kit-fg">
            Media kit of <strong className="font-semibold">{model.profile.displayName || "this creator"}</strong>
            {published ? ` · published ${published}` : ""}
            {updated && updated !== published ? ` · updated ${updated}` : ""}
          </p>
          <p>
            Audience figures are reported and confirmed by the creator. Each section says where its numbers come from and
            whether screenshots were attached. Quenori Collab doesn&apos;t independently verify them.
          </p>
        </div>
        <div className="grid content-start gap-3 @3xl:justify-items-end" data-print-hide>
          <Link
            href="/create"
            tabIndex={model.isPreview ? -1 : undefined}
            className="inline-flex items-center gap-2 bg-kit-fg px-4 py-2.5 text-[0.875rem] font-semibold text-kit-bg hover:bg-kit-fg/85"
          >
            Create your free media kit
            <ArrowRight className="size-4" />
          </Link>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-kit-muted">
            <a href={SITE.url} className="hover:text-kit-fg">
              Made with {SITE.name}
            </a>
            {model.username && !model.isPreview ? (
              <Link href={`/report/${model.username}`} className="inline-flex items-center gap-1 hover:text-kit-fg">
                <FlagIcon className="size-3.5" />
                Report this profile
              </Link>
            ) : null}
          </p>
        </div>
      </div>
    </footer>
  );
}
