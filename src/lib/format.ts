import type { MetricUnit } from "@/features/platforms/types";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

/** 12,400 → "12.4K", 1,250,000 → "1.3M". Values under 10,000 keep full precision. */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.abs(value) < 10_000 ? full.format(value) : compact.format(value);
}

export function formatFullCount(value: number): string {
  return Number.isFinite(value) ? full.format(value) : "—";
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const digits = value < 10 ? 1 : 0;
  return `${value.toFixed(digits).replace(/\.0$/, "")}%`;
}

export function formatSeconds(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value < 60) return `${value.toFixed(value < 10 ? 1 : 0).replace(/\.0$/, "")}s`;
  const m = Math.floor(value / 60);
  const s = Math.round(value % 60);
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function formatMetric(value: number, unit: MetricUnit): string {
  switch (unit) {
    case "percent":
      return formatPercent(value);
    case "seconds":
      return formatSeconds(value);
    default:
      return formatCount(value);
  }
}

/** Splits a formatted number into its numeric part and suffix for typographic setting. */
export function splitFormatted(formatted: string): { num: string; suffix: string } {
  const match = /^([^A-Za-z%]*)([A-Za-z%]*)$/.exec(formatted);
  return match ? { num: match[1] ?? formatted, suffix: match[2] ?? "" } : { num: formatted, suffix: "" };
}

const monthYear = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });
const dayMonthYear = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Dates are stored as calendar days (YYYY-MM-DD) and always formatted in UTC. */
export function formatMonth(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  return Number.isNaN(d.getTime()) ? null : monthYear.format(d);
}

export function formatDay(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00Z` : isoDate);
  return Number.isNaN(d.getTime()) ? null : dayMonthYear.format(d);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0]?.[0], parts[parts.length - 1]?.[0]] : [parts[0]?.[0], parts[0]?.[1]];
  return letters.filter(Boolean).join("").toUpperCase();
}
