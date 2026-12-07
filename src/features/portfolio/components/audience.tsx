import { AGE_BUCKETS, DIMENSION_LABELS, PLATFORMS } from "@/features/platforms/registry";
import type { DemographicDimension, PlatformKey } from "@/features/platforms/types";
import { cn } from "@/lib/cn";
import type { KitAnalytics, KitSegment } from "../model";
import { ColumnChart, MeterList } from "./charts";

function ageOrder(rows: KitSegment[]): KitSegment[] {
  const order = AGE_BUCKETS as readonly string[];
  return rows
    .map((r, i) => ({ r, i, o: order.indexOf(r.label) }))
    .sort((a, b) => (a.o === -1 ? 99 : a.o) - (b.o === -1 ? 99 : b.o) || a.i - b.i)
    .map(({ r }) => r);
}

function byShare(rows: KitSegment[]): KitSegment[] {
  return [...rows].sort((a, b) => b.share - a.share);
}

export function dimensionsWithData(platform: PlatformKey, analytics: KitAnalytics | null): DemographicDimension[] {
  if (!analytics) return [];
  return PLATFORMS[platform].demographics.filter((d) => (analytics.demographics[d]?.length ?? 0) > 0);
}

/** One demographic dimension, drawn with the form that suits it. */
export function DimensionChart({
  dimension,
  rows,
  limit = 6,
  className,
}: {
  dimension: DemographicDimension;
  rows: KitSegment[];
  limit?: number;
  className?: string;
}) {
  const title = DIMENSION_LABELS[dimension];
  return (
    <section className={cn("grid content-start gap-4", className)} data-print-avoid>
      <h3 className="eyebrow text-kit-muted">{title}</h3>
      {dimension === "age" ? (
        <ColumnChart label={`${title}, share of audience`} rows={ageOrder(rows).map((r) => ({ label: r.label, value: r.share }))} />
      ) : (
        <MeterList
          label={`${title}, share of audience`}
          limit={limit}
          rows={byShare(rows).map((r) => ({ label: r.label, value: r.share }))}
        />
      )}
    </section>
  );
}

/** All demographic dimensions a platform has data for, in a responsive grid. */
export function AudienceGrid({
  platform,
  analytics,
  only,
  className,
  limit,
  stacked,
}: {
  platform: PlatformKey;
  analytics: KitAnalytics | null;
  only?: DemographicDimension[];
  className?: string;
  limit?: number;
  /** One column regardless of width (for narrow side columns). */
  stacked?: boolean;
}) {
  const dims = dimensionsWithData(platform, analytics).filter((d) => (only ? only.includes(d) : true));
  if (!analytics || dims.length === 0) return null;
  return (
    <div className={cn("grid gap-x-10 gap-y-10", stacked ? null : "@2xl:grid-cols-2 @5xl:grid-cols-3", className)}>
      {dims.map((d) => (
        <DimensionChart key={d} dimension={d} rows={analytics.demographics[d] ?? []} limit={limit} />
      ))}
    </div>
  );
}

/** "38% of the audience is 25–34" style headline for the biggest segment. */
export function audienceHeadline(analytics: KitAnalytics | null): string | null {
  if (!analytics) return null;
  const age = analytics.demographics.age;
  if (age?.length) {
    const top = byShare(age)[0]!;
    return `${Math.round(top.share)}% of the audience is aged ${top.label}`;
  }
  const country = analytics.demographics.country;
  if (country?.length) {
    const top = byShare(country)[0]!;
    return `${Math.round(top.share)}% of the audience is in ${top.label}`;
  }
  const job = analytics.demographics.job_function;
  if (job?.length) {
    const top = byShare(job)[0]!;
    return `${Math.round(top.share)}% of followers work in ${top.label}`;
  }
  return null;
}
