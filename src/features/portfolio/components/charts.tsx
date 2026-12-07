// Hand-built charts for media kits. Server-safe (no hooks), so they render in
// static pages and in the builder preview alike. Every value is printed as
// text; bars are supplementary and hidden from assistive tech.

import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";

export interface MeterRow {
  label: string;
  value: number;
  /** Optional secondary text after the label (e.g. a country code). */
  note?: string | null;
}

/**
 * A name, a thin bar and a figure per row. For shares of an audience the track
 * is the whole (100%); for magnitudes pass `max` (bars scale to the largest).
 */
export function MeterList({
  rows,
  max = 100,
  format = formatPercent,
  label,
  className,
  limit,
}: {
  rows: MeterRow[];
  max?: number;
  format?: (value: number) => string;
  /** Accessible name of the list. */
  label: string;
  className?: string;
  limit?: number;
}) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const scale = max > 0 ? max : Math.max(...shown.map((r) => r.value), 1);
  return (
    <ol aria-label={label} className={cn("grid gap-3", className)}>
      {shown.map((row, i) => {
        const pct = Math.max(0, Math.min(100, (row.value / scale) * 100));
        return (
          <li key={`${row.label}-${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5">
            <span className="min-w-0 truncate text-[0.9375rem] leading-tight">
              {row.label}
              {row.note ? <span className="ml-1.5 font-mono text-[0.6875rem] uppercase text-kit-muted">{row.note}</span> : null}
            </span>
            <span className="num font-mono text-[0.8125rem] font-medium">{format(row.value)}</span>
            <span aria-hidden className="col-span-2 block h-2 w-full overflow-hidden rounded-r-[4px] bg-kit-track">
              <span
                className="grow-x block h-full rounded-r-[4px] bg-kit-mark"
                style={{ width: `${pct}%`, minWidth: row.value > 0 ? 2 : 0 }}
              />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Ordered columns (e.g. age bands) with the value on each cap. Columns are
 * capped at 24px and grow from one baseline; a hidden table carries the data.
 */
export function ColumnChart({
  rows,
  label,
  format = formatPercent,
  height = 140,
  className,
}: {
  rows: MeterRow[];
  label: string;
  format?: (value: number) => string;
  height?: number;
  className?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const peak = rows.reduce((best, r, i) => (r.value > (rows[best]?.value ?? -1) ? i : best), 0);
  return (
    <figure className={cn("grid gap-2", className)}>
      <div aria-hidden className="relative" style={{ height }}>
        <div className="absolute inset-x-0 bottom-0 border-t border-kit-fg/25" />
        <div className="absolute inset-0 grid items-end" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
          {rows.map((row, i) => {
            const h = Math.max(0, (row.value / max) * (height - 22));
            return (
              <div key={`${row.label}-${i}`} className="flex flex-col items-center justify-end gap-1.5">
                <span className={cn("num font-mono text-[0.6875rem] leading-none", i === peak ? "font-semibold" : "text-kit-muted")}>
                  {format(row.value)}
                </span>
                <span
                  className={cn("grow-y block w-[min(24px,70%)] rounded-t-[4px]", i === peak ? "bg-kit-mark" : "bg-kit-fg/30")}
                  style={{ height: Math.max(h, row.value > 0 ? 2 : 0) }}
                />
              </div>
            );
          })}
        </div>
      </div>
      <div aria-hidden className="grid" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((row, i) => (
          <span key={`${row.label}-${i}`} className="truncate text-center font-mono text-[0.6875rem] text-kit-muted">
            {row.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {rows.map((row, i) => (
            <tr key={`${row.label}-${i}`}>
              <th scope="row">{row.label}</th>
              <td>{format(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
