import type { ReactNode } from "react";
import { InfoIcon, PlatformMark, ShieldIcon } from "@/components/icons";
import { getMetric, PLATFORMS } from "@/features/platforms/registry";
import type { PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import { formatDay, formatMetric, initials, splitFormatted } from "@/lib/format";
import { TRUST, type KitAnalytics, type KitImage } from "../model";
import { KitImg } from "./kit-image";

/** A number set large in the sans face, with its suffix (K, M, %) smaller. */
export function Figure({
  value,
  unit = "count",
  size = "md",
  className,
}: {
  value: number;
  unit?: "count" | "percent" | "seconds";
  size?: "hero" | "xl" | "lg" | "md" | "sm";
  className?: string;
}) {
  const { num, suffix } = splitFormatted(formatMetric(value, unit));
  const sizes = {
    hero: "text-[clamp(3.75rem,15cqi,10rem)] tracking-[-0.055em]",
    xl: "text-[clamp(3rem,10cqi,6.5rem)] tracking-[-0.05em]",
    lg: "text-[clamp(2.25rem,6.5cqi,4rem)] tracking-[-0.045em]",
    md: "text-[clamp(1.75rem,4.2cqi,2.625rem)] tracking-[-0.035em]",
    sm: "text-[1.5rem] tracking-[-0.03em]",
  } as const;
  return (
    <span className={cn("inline-flex items-baseline font-sans font-extrabold leading-[0.9]", sizes[size], className)}>
      {num}
      {suffix ? <span className="ml-[0.04em] text-[0.55em] font-bold tracking-normal">{suffix}</span> : null}
    </span>
  );
}

/** Label + figure for one platform metric. Renders nothing for missing values. */
export function MetricStat({
  platform,
  metricKey,
  analytics,
  size = "md",
  className,
  labelClassName,
  short,
}: {
  platform: PlatformKey;
  metricKey: string;
  analytics: KitAnalytics | null;
  size?: "hero" | "xl" | "lg" | "md" | "sm";
  className?: string;
  labelClassName?: string;
  short?: boolean;
}) {
  const def = getMetric(platform, metricKey);
  const value = analytics?.metrics.find((m) => m.key === metricKey)?.value;
  if (!def || value === undefined) return null;
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Figure value={value} unit={def.unit} size={size} />
      <span className={cn("text-[0.8125rem] leading-snug text-kit-muted", labelClassName)}>{short ? def.short : def.label}</span>
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("eyebrow text-kit-muted", className)}>{children}</p>;
}

/** Section heading with an index marker, e.g. "02 — Audience". */
export function SectionHead({
  index,
  title,
  aside,
  className,
  id,
}: {
  index?: string;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-kit-rule pb-3", className)}>
      <h2 id={id} className="flex items-baseline gap-3">
        {index ? <span className="font-mono text-[0.75rem] font-medium text-kit-accent-ink">{index}</span> : null}
        <span className="kit-display text-[clamp(1.5rem,3.6cqi,2.25rem)] leading-none">{title}</span>
      </h2>
      {aside ? <div className="text-[0.8125rem] text-kit-muted">{aside}</div> : null}
    </div>
  );
}

/** Where numbers come from: trust level, period and confirmation, with an explanation. */
export function TrustNote({
  analytics,
  platform,
  className,
  compact,
}: {
  analytics: KitAnalytics;
  platform: PlatformKey;
  className?: string;
  compact?: boolean;
}) {
  const trust = TRUST[analytics.trust];
  const confirmed = formatDay(analytics.confirmedAt);
  const period = analytics.periodLabel ?? periodFromDates(analytics.periodStart, analytics.periodEnd);
  return (
    <details className={cn("group text-[0.8125rem] leading-snug", className)}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5 border border-kit-fg/40 px-2 py-0.5 font-mono text-[0.6875rem] uppercase tracking-wide">
          <ShieldIcon className="size-3.5" />
          {trust.label}
        </span>
        {!compact && period ? <span className="text-kit-muted">{period}</span> : null}
        {!compact && confirmed ? <span className="text-kit-muted">· confirmed by the creator {confirmed}</span> : null}
        <span className="inline-flex items-center gap-1 text-kit-muted underline decoration-kit-fg/30 underline-offset-2 group-open:no-underline">
          <InfoIcon className="size-3.5" />
          <span className="sr-only sm:not-sr-only">About these numbers</span>
        </span>
      </summary>
      <div className="mt-3 grid max-w-prose gap-2 border-l-2 border-kit-mark pl-3 text-kit-muted">
        <p>
          <strong className="font-semibold text-kit-fg">{trust.label}.</strong> {trust.description}
        </p>
        <p>
          {PLATFORMS[platform].name} figures {period ? `cover ${period.toLowerCase()}` : "are for the period the creator selected"}
          {analytics.evidenceCount > 0
            ? `, with ${analytics.evidenceCount} screenshot${analytics.evidenceCount === 1 ? "" : "s"} attached${
                analytics.publicEvidence.length ? ` (${analytics.publicEvidence.length} shown below)` : " (kept private)"
              }.`
            : "."}
        </p>
      </div>
    </details>
  );
}

export function periodFromDates(start: string | null, end: string | null): string | null {
  const s = formatDay(start);
  const e = formatDay(end);
  if (s && e) return `${s} – ${e}`;
  return e ? `Until ${e}` : s ? `From ${s}` : null;
}

export function PlatformTag({ platform, handle, className }: { platform: PlatformKey; handle?: string; className?: string }) {
  const def = PLATFORMS[platform];
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-mono text-[0.75rem]", className)}>
      <PlatformMark platform={platform} className="size-3.5" />
      <span>{handle ? `${def.handlePrefix}${handle}` : def.name}</span>
    </span>
  );
}

export function Avatar({
  image,
  name,
  preview,
  className,
  sizes = "(min-width: 768px) 320px, 40vw",
  priority,
}: {
  image: KitImage | null;
  name: string;
  preview: boolean;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (image) {
    return (
      <div className={cn("overflow-hidden bg-kit-surface", className)}>
        <KitImg image={image} alt={name ? `Portrait of ${name}` : "Portrait"} preview={preview} sizes={sizes} className="size-full object-cover" priority={priority} />
      </div>
    );
  }
  return (
    <div aria-hidden className={cn("grid place-items-center bg-kit-accent text-kit-on-accent", className)}>
      <span className="kit-display text-[clamp(2.5rem,12cqi,6rem)] leading-none">{initials(name) || "·"}</span>
    </div>
  );
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center border border-kit-fg/30 px-2.5 py-1 text-[0.8125rem] leading-none", className)}>
      {children}
    </span>
  );
}

/** Empty state for a section the creator hasn't filled; shown only in the builder preview. */
export function PreviewHint({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null;
  return (
    <p className="border border-dashed border-kit-fg/40 px-4 py-3 text-[0.8125rem] text-kit-muted" data-print-hide>
      {children}
    </p>
  );
}
