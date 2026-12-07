"use client";

import { useMemo, useState, type MouseEvent } from "react";
import { Segmented } from "@/components/ui/controls";
import type { Draft } from "@/features/draft/types";
import type { KitSurface } from "@/features/portfolio/components/chrome";
import { kitFromDraft } from "@/features/portfolio/from-draft";
import { KitView } from "@/features/portfolio/kit-view";
import { cn } from "@/lib/cn";

/**
 * The same renderer as the public kit, fed from the draft. Links inside are
 * inert; the kit's own page tabs switch the previewed page instead.
 */
export function PreviewPane({
  draft,
  variant = "side",
  initialDevice,
}: {
  draft: Draft;
  variant?: "side" | "full";
  initialDevice?: "desktop" | "mobile";
}) {
  const model = useMemo(() => kitFromDraft(draft), [draft]);
  const [surface, setSurface] = useState<KitSurface>("index");
  const [device, setDevice] = useState<"desktop" | "mobile">(initialDevice ?? (variant === "full" ? "mobile" : "desktop"));
  const effective: KitSurface = surface === "index" || model.platforms.some((p) => p.key === surface) ? surface : "index";

  function intercept(e: MouseEvent<HTMLDivElement>) {
    const anchor = (e.target as HTMLElement).closest("a");
    if (!anchor) return;
    e.preventDefault();
    const target = anchor.getAttribute("data-kit-surface");
    if (target) setSurface(target as KitSurface);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-ink/15 px-4 py-2.5">
        <p className="flex items-center gap-2 text-[0.8125rem] font-semibold">
          <span aria-hidden className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2 rounded-full bg-signal" />
          </span>
          Live preview
        </p>
        <Segmented
          size="sm"
          label="Preview width"
          value={device}
          onValueChange={setDevice}
          options={[
            { value: "desktop", label: "Wide" },
            { value: "mobile", label: "Phone" },
          ]}
        />
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-paper-deep p-3 sm:p-5"
        onClickCapture={intercept}
        aria-label="Preview of your media kit"
        role="region"
      >
        <div
          className={cn(
            "mx-auto border border-ink/20 shadow-[0_1px_0_rgb(18_18_18/0.08)] transition-[max-width] duration-300 ease-out-quint",
            device === "mobile" ? "max-w-[24.5rem]" : "max-w-none",
          )}
        >
          <KitView model={model} surface={effective} embedded />
        </div>
      </div>
    </div>
  );
}
