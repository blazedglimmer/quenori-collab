import type { MetricUnit } from "@/features/platforms/types";

/**
 * Parses numbers as they appear in analytics screenshots:
 *   "12,345"  "12.3K"  "1.2M"  "4,5 %"  "2.1 lakh"  "1.4Cr"  "1 234 567"  "12.345" (EU thousands)
 * Returns null when the token cannot be read unambiguously.
 */

const SUFFIXES: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mn: 1e6,
  mil: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  l: 1e5,
  lac: 1e5,
  lakh: 1e5,
  lakhs: 1e5,
  cr: 1e7,
  crore: 1e7,
  crores: 1e7,
};

export const NUMBER_TOKEN =
  /(?<![\w.,])([+\-−]?)(\d{1,3}(?:[,   ]\d{3})+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3}){2,}(?:,\d+)?|\d+(?:[.,]\d+)?)\s?(k|thousand|mn|mil|million|m|bn|billion|b|lakhs?|lac|l|crores?|cr)?\b\s?(%)?/gi;

export interface NumberToken {
  raw: string;
  value: number;
  isPercent: boolean;
  isSigned: boolean;
  hasSuffix: boolean;
  index: number;
}

/** Parses the numeric core (no suffix/percent). `preferThousands` resolves "12.345". */
export function parseNumericCore(core: string, preferThousands = false): number | null {
  let s = core.replace(/[   ]/g, "");
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // The last separator is the decimal mark.
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (hasComma) {
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (hasDot) {
    const groups = s.split(".");
    if (groups.length > 2) {
      if (!groups.slice(1).every((g) => g.length === 3)) return null;
      s = groups.join("");
    } else if (preferThousands && /^\d{1,3}\.\d{3}$/.test(s)) {
      s = s.replace(".", "");
    }
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function tokenize(text: string, unit: MetricUnit = "count"): NumberToken[] {
  const tokens: NumberToken[] = [];
  for (const match of text.matchAll(NUMBER_TOKEN)) {
    const [raw, sign = "", core = "", suffixRaw, percent] = match;
    const suffix = suffixRaw?.toLowerCase();
    const isPercent = Boolean(percent);
    const preferThousands = unit === "count" && !suffix && !isPercent;
    const base = parseNumericCore(core, preferThousands);
    if (base === null) continue;
    const multiplier = suffix ? (SUFFIXES[suffix] ?? 1) : 1;
    tokens.push({
      raw: raw.trim(),
      value: base * multiplier,
      isPercent,
      isSigned: sign.length > 0,
      hasSuffix: Boolean(suffix),
      index: match.index ?? 0,
    });
  }
  return tokens;
}

/** Parses a single value typed or extracted for a metric of the given unit. */
export function parseMetricValue(input: string, unit: MetricUnit): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (unit === "seconds") {
    const mmss = /^(\d+)\s*(?:m|min)\s*(\d{1,2})\s*s?$/i.exec(trimmed) ?? /^(\d+):(\d{2})$/.exec(trimmed);
    if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
    const secs = /^(\d+(?:[.,]\d+)?)\s*(?:s|sec|secs|seconds)?$/i.exec(trimmed);
    if (secs?.[1]) return parseNumericCore(secs[1]);
    return null;
  }
  const [token] = tokenize(trimmed, unit);
  if (!token) return null;
  if (unit === "percent" && token.value > 100) return null;
  return Math.round(token.value * 100) / 100;
}
