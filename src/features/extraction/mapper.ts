import { PLATFORMS } from "@/features/platforms/registry";
import {
  PLATFORM_KEYS,
  type DemographicDimension,
  type MetricDefinition,
  type MetricUnit,
  type PlatformKey,
} from "@/features/platforms/types";
import { countryKeys, findCountry, normalizeName } from "./countries";
import { parseNumericCore, tokenize, type NumberToken } from "./numbers";

/**
 * Maps OCR text from an analytics screenshot onto a platform's metric and
 * demographic fields. Pure and deterministic: the creator always reviews and
 * confirms the result, so the mapper favours precision over recall.
 */

export interface OcrLine {
  text: string;
  /** Tesseract line confidence, 0–100 */
  confidence?: number;
}

export interface ExtractedMetric {
  key: string;
  value: number;
  unit: MetricUnit;
  confidence: number;
  /** The text the value was read from, shown to the creator for context. */
  evidence: string;
}

export interface ExtractedDemographic {
  label: string;
  code?: string;
  share: number;
  confidence: number;
}

export interface ExtractionResult {
  platform: PlatformKey;
  metrics: ExtractedMetric[];
  demographics: Partial<Record<DemographicDimension, ExtractedDemographic[]>>;
  period?: { label: string; start?: string; end?: string };
  context?: string;
  /** Set when the text looks like it came from a different platform. */
  suspectedPlatform?: PlatformKey;
  lineCount: number;
}

interface Line {
  text: string;
  lower: string;
  confidence: number;
}

const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const DATE_LIKE = new RegExp(`\\b${MONTH}\\s+\\d{1,2}\\b|\\b\\d{1,2}\\s+${MONTH}`, "i");

export function prepareLines(input: string | OcrLine[]): Line[] {
  const raw: OcrLine[] = typeof input === "string" ? input.split(/\r?\n/).map((text) => ({ text })) : input;
  return raw
    .flatMap((l) => l.text.split(/\r?\n/).map((text) => ({ text, confidence: l.confidence })))
    .map((l) => {
      const text = l.text
        .normalize("NFKC")
        .replace(/[‒-―−]/g, "-")
        .replace(/[‘’]/g, "'")
        .replace(/[|•·]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return { text, lower: text.toLowerCase(), confidence: clamp((l.confidence ?? 90) / 100, 0.3, 1) };
    })
    .filter((l) => l.text.length > 0);
}

export function extractFromText(platform: PlatformKey, input: string | OcrLine[]): ExtractionResult {
  const lines = prepareLines(input);
  const def = PLATFORMS[platform];
  return {
    platform,
    metrics: extractMetrics(def.metrics, lines),
    demographics: extractDemographics(def.demographics, lines),
    period: extractPeriod(lines),
    context: extractContext(platform, lines),
    suspectedPlatform: suspectPlatform(platform, lines),
    lineCount: lines.length,
  };
}

// ---------------------------------------------------------------------------
// Metrics

interface PhraseHit {
  metric: MetricDefinition;
  line: number;
  start: number;
  end: number;
  length: number;
}

function phraseRegex(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![a-z])${escaped}(?![a-z])`, "i");
}

function extractMetrics(metrics: readonly MetricDefinition[], lines: Line[]): ExtractedMetric[] {
  const pairs = metrics
    .flatMap((metric) => metric.ocr.map((phrase) => ({ metric, phrase, re: phraseRegex(phrase) })))
    .sort((a, b) => b.phrase.length - a.phrase.length);

  // For each line, keep only the longest, non-overlapping phrase hits.
  const hits: PhraseHit[] = [];
  lines.forEach((line, i) => {
    const taken: Array<[number, number]> = [];
    for (const { metric, phrase, re } of pairs) {
      const m = re.exec(line.lower);
      if (!m) continue;
      const start = m.index;
      const end = start + m[0].length;
      if (taken.some(([s, e]) => start < e && end > s)) continue;
      taken.push([start, end]);
      hits.push({ metric, line: i, start, end, length: phrase.length });
    }
  });

  const order = neighbourOrder(hits, lines);
  const results = new Map<string, ExtractedMetric>();
  const usedLines = new Set<number>(hits.map((h) => h.line));
  for (const hit of hits.sort((a, b) => b.length - a.length || a.line - b.line)) {
    if (results.has(hit.metric.key)) continue;
    const found = findValue(hit, lines, usedLines, order);
    if (!found) continue;
    results.set(hit.metric.key, {
      key: hit.metric.key,
      value: found.value,
      unit: hit.metric.unit,
      confidence: round2(found.confidence),
      evidence: found.evidence,
    });
    if (found.valueLine !== hit.line) usedLines.add(found.valueLine);
  }
  // Keep registry order for a predictable UI.
  return metrics.flatMap((m) => results.get(m.key) ?? []);
}

interface FoundValue {
  value: number;
  confidence: number;
  evidence: string;
  valueLine: number;
}

/**
 * Analytics UIs print values either below their labels (X, TikTok) or above them
 * (Instagram Insights, LinkedIn). Detect which layout this screenshot uses from
 * all label lines, then search neighbours in that order.
 */
function neighbourOrder(hits: PhraseHit[], lines: Line[]): number[] {
  let below = 0;
  let above = 0;
  const labelLines = new Set(hits.map((h) => h.line));
  for (const hit of hits) {
    const line = lines[hit.line];
    if (!line || pickToken(line.text, hit.metric.unit, line.text) !== null) continue;
    const next = lines[hit.line + 1];
    const prev = lines[hit.line - 1];
    if (next && !labelLines.has(hit.line + 1) && isValueOnlyLine(next.text) && pickToken(next.text, hit.metric.unit, next.text)) below++;
    if (prev && !labelLines.has(hit.line - 1) && isValueOnlyLine(prev.text) && pickToken(prev.text, hit.metric.unit, prev.text)) above++;
  }
  return above > below ? [-1, 1, -2, 2] : [1, -1, 2, -2];
}

function findValue(hit: PhraseHit, lines: Line[], labelLines: Set<number>, order: number[]): FoundValue | null {
  const line = lines[hit.line];
  if (!line) return null;
  const unit = hit.metric.unit;
  const usedLines = labelLines;

  const after = line.text.slice(hit.end);
  const before = line.text.slice(0, hit.start);
  const sameLine = pickToken(after, unit, line.text) ?? pickToken(before, unit, line.text, true);
  if (sameLine !== null) {
    return {
      value: sameLine.value,
      confidence: clamp((0.82 + (sameLine.strong ? 0.1 : 0)) * line.confidence, 0.05, 0.99),
      evidence: line.text,
      valueLine: hit.line,
    };
  }

  // Values printed on their own line just below (or above) the label.
  for (const offset of order) {
    const idx = hit.line + offset;
    const neighbour = lines[idx];
    if (!neighbour || usedLines.has(idx) || !isValueOnlyLine(neighbour.text)) continue;
    const token = pickToken(neighbour.text, unit, neighbour.text);
    if (token === null) continue;
    const distancePenalty = Math.abs(offset) === 1 ? 0 : 0.12;
    return {
      value: token.value,
      confidence: clamp((0.7 - distancePenalty + (token.strong ? 0.1 : 0)) * neighbour.confidence, 0.05, 0.95),
      evidence: offset > 0 ? `${line.text} ${neighbour.text}` : `${neighbour.text} ${line.text}`,
      valueLine: idx,
    };
  }
  return null;
}

function isValueOnlyLine(text: string): boolean {
  const letters = text.replace(/[^a-z]/gi, "");
  return /\d/.test(text) && letters.length <= 6;
}

function pickToken(
  segment: string,
  unit: MetricUnit,
  fullLine: string,
  fromEnd = false,
): { value: number; strong: boolean } | null {
  if (unit === "seconds") return pickSeconds(segment);
  const dateLine = DATE_LIKE.test(fullLine);
  let tokens: NumberToken[] = tokenize(segment, unit).filter((t) => {
    if (dateLine && !t.hasSuffix && !t.isPercent && t.value <= 31) return false;
    if (!t.hasSuffix && !t.isPercent && t.value >= 1900 && t.value <= 2100 && Number.isInteger(t.value) && dateLine) {
      return false;
    }
    return true;
  });
  if (unit === "percent") {
    tokens = tokens.filter((t) => t.isPercent && !t.isSigned && t.value <= 100);
  } else {
    tokens = tokens.filter((t) => !t.isPercent && !t.isSigned);
  }
  const token = fromEnd ? tokens[tokens.length - 1] : tokens[0];
  if (!token) return null;
  const strong = token.hasSuffix || /\d[,.  ]\d{3}/.test(token.raw) || token.isPercent;
  return { value: round2(token.value), strong };
}

function pickSeconds(segment: string): { value: number; strong: boolean } | null {
  const mmss = /(\d+)\s*m(?:in)?\s*(\d{1,2})\s*s/i.exec(segment) ?? /\b(\d{1,2}):(\d{2})\b/.exec(segment);
  if (mmss) return { value: Number(mmss[1]) * 60 + Number(mmss[2]), strong: true };
  const secs = /(\d+(?:[.,]\d+)?)\s*(?:s|sec|secs|seconds)\b/i.exec(segment);
  if (secs?.[1]) {
    const v = parseNumericCore(secs[1]);
    return v === null ? null : { value: v, strong: true };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Demographics

const SECTION_HEADERS: Array<{ dimension: DemographicDimension | "locations"; re: RegExp }> = [
  // Instagram renders a "Cities | Countries" toggle that OCR reads as one line.
  { dimension: "locations", re: /^(top\s+)?(cities\s+countries|countries\s+cities)\b/i },
  { dimension: "country", re: /^(top\s+)?(countries|country|countries\/regions|countries and regions)\b/i },
  { dimension: "city", re: /^(top\s+)?(cities|city|towns\/cities)\b/i },
  { dimension: "locations", re: /^(top\s+)?(locations|location|geography)\b/i },
  { dimension: "age", re: /^(age|age range|ages|age group)\b/i },
  { dimension: "gender", re: /^(gender|genders)\b/i },
  { dimension: "interest", re: /^(top\s+)?(interests|interest|topics)\b/i },
  { dimension: "job_function", re: /^(top\s+)?(job titles?|job functions?|functions)\b/i },
  { dimension: "seniority", re: /^(seniority|seniority levels?)\b/i },
  { dimension: "industry", re: /^(top\s+)?(industries|industry)\b/i },
  { dimension: "company_size", re: /^(company size|company sizes|organization size)\b/i },
];

const PAIR_SAME_LINE = /^(?:\d{1,2}[.)]\s+)?(.+?)\s*[:\-]?\s+(\d{1,3}(?:[.,]\d{1,2})?)\s?%$/;
const PERCENT_ONLY = /^(\d{1,3}(?:[.,]\d{1,2})?)\s?%$/;
const AGE_LABEL = /^(1[38]|2[5]|3[5]|4[5]|5[5]|6[5])\s*(?:-\s*(1[7]|2[4]|3[4]|4[4]|5[4]|6[4])|\+)$/;
/** Labels that are metrics, not audience segments, even when printed under a section header. */
const METRIC_WORDS =
  /\b(rate|views?|impressions?|followers?|reach(ed)?|engage(ment|ments|d)|likes?|comments?|shares?|saves?|clicks?|visits?|plays?|watch time|growth|vs\.?|previous)\b/i;

const GENDER_WORDS: Array<[RegExp, string]> = [
  [/^(women|woman|female|females)$/i, "Women"],
  [/^(men|man|male|males)$/i, "Men"],
  [/^(non-binary|nonbinary|other|others|another gender|not specified|unspecified|unknown)$/i, "Another gender"],
];

interface Pair {
  label: string;
  share: number;
  confidence: number;
  line: number;
}

function readPairs(lines: Line[]): Pair[] {
  const pairs: Pair[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const same = PAIR_SAME_LINE.exec(line.text);
    if (same?.[1] && same[2]) {
      const share = parseNumericCore(same[2]);
      if (share !== null && share <= 100) {
        pairs.push({ label: cleanLabel(same[1]), share, confidence: 0.85 * line.confidence, line: i });
        continue;
      }
    }
    // Label on one line, percentage on the next.
    const next = lines[i + 1];
    const pct = next ? PERCENT_ONLY.exec(next.text) : null;
    if (pct?.[1] && !/\d{2,}/.test(line.text.replace(AGE_LABEL, "")) && line.text.length <= 40) {
      const share = parseNumericCore(pct[1]);
      if (share !== null && share <= 100) {
        pairs.push({ label: cleanLabel(line.text), share, confidence: 0.72 * line.confidence, line: i });
        i++;
      }
    }
  }
  return pairs.filter((p) => p.label.length > 0);
}

function cleanLabel(label: string): string {
  return label
    .replace(/^[\d]{1,2}[.)]\s+/, "")
    .replace(/[\s:–-]+$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function sectionAt(lines: Line[], lineIndex: number): DemographicDimension | "locations" | null {
  for (let i = lineIndex; i >= Math.max(0, lineIndex - 12); i--) {
    const text = lines[i]?.text ?? "";
    for (const { dimension, re } of SECTION_HEADERS) if (re.test(text)) return dimension;
  }
  return null;
}

function extractDemographics(
  supported: readonly DemographicDimension[],
  lines: Line[],
): Partial<Record<DemographicDimension, ExtractedDemographic[]>> {
  const out: Partial<Record<DemographicDimension, ExtractedDemographic[]>> = {};
  const push = (dimension: DemographicDimension, item: ExtractedDemographic) => {
    if (!supported.includes(dimension)) return;
    const list = (out[dimension] ??= []);
    if (list.some((x) => x.label.toLowerCase() === item.label.toLowerCase())) return;
    list.push(item);
  };

  for (const pair of readPairs(lines)) {
    const conf = round2(pair.confidence);
    const age = AGE_LABEL.exec(pair.label.replace(/\s/g, ""));
    if (age) {
      const label = age[2] ? `${age[1]}–${age[2]}` : `${age[1]}+`;
      push("age", { label, share: pair.share, confidence: conf });
      continue;
    }
    const gender = GENDER_WORDS.find(([re]) => re.test(pair.label));
    if (gender) {
      push("gender", { label: gender[1], share: pair.share, confidence: conf });
      continue;
    }
    const section = sectionAt(lines, pair.line);
    const country = findCountry(pair.label);
    if (country && section !== "city") {
      push("country", { label: country.name, code: country.code, share: pair.share, confidence: conf });
      continue;
    }
    if (section === "city" || (section === "locations" && !country)) {
      push("city", { label: titleCase(pair.label), share: pair.share, confidence: round2(conf * 0.9) });
      continue;
    }
    if (
      section &&
      section !== "locations" &&
      section !== "country" &&
      section !== "age" &&
      section !== "gender" &&
      !METRIC_WORDS.test(pair.label)
    ) {
      push(section, { label: pair.label, share: pair.share, confidence: round2(conf * 0.9) });
    }
  }

  // Fallback: "… United States 34.2% India 12.1% …" inside longer lines.
  if (supported.includes("country") && !out.country?.length) {
    const keys = countryKeys();
    for (const line of lines) {
      for (const m of line.text.matchAll(/([^%\d]+?)\s*(\d{1,3}(?:[.,]\d{1,2})?)\s?%/g)) {
        const label = normalizeName(m[1] ?? "");
        const share = parseNumericCore(m[2] ?? "");
        if (!label || share === null || share > 100) continue;
        const key = keys.find((k) => label === k || label.endsWith(` ${k}`));
        const country = key ? findCountry(key) : null;
        if (country) {
          push("country", { label: country.name, code: country.code, share, confidence: round2(0.6 * line.confidence) });
        }
      }
    }
  }

  for (const key of Object.keys(out) as DemographicDimension[]) {
    out[key] = out[key]!.sort((a, b) => b.share - a.share).slice(0, 10);
  }
  return out;
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

// ---------------------------------------------------------------------------
// Period, context, platform sanity check

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function extractPeriod(lines: Line[]): ExtractionResult["period"] {
  const text = lines.map((l) => l.text).join("\n");
  const lastDays = /\b(?:last|past)\s+(\d{1,3})\s+days\b/i.exec(text);
  if (lastDays) return { label: `Last ${lastDays[1]} days` };
  const lastUnits = /\b(?:last|past)\s+(\d{1,2})\s+(weeks?|months?)\b/i.exec(text);
  if (lastUnits) return { label: `Last ${lastUnits[1]} ${lastUnits[2]!.toLowerCase()}` };
  if (/\b(?:last|previous)\s+month\b/i.test(text)) return { label: "Last month" };

  const range = new RegExp(
    `\\b(${MONTH})\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\s*-\\s*(${MONTH})?\\s*(\\d{1,2})(?:,?\\s+(\\d{4}))?`,
    "i",
  ).exec(text);
  if (range) {
    const [, m1, d1, y1, m2, d2, y2] = range;
    const label = range[0].replace(/\s*-\s*/, " – ").replace(/\s+/g, " ").trim();
    const year2 = y2 ?? y1;
    const year1 = y1 ?? y2;
    const start = toIso(year1, m1, d1);
    const end = toIso(year2, m2 ?? m1, d2);
    return start && end ? { label, start, end } : { label };
  }
  return undefined;
}

function toIso(year: string | undefined, month: string | undefined, day: string | undefined): string | undefined {
  if (!year || !month || !day) return undefined;
  const m = MONTHS[month.slice(0, 3).toLowerCase()];
  const d = Number(day);
  if (!m || d < 1 || d > 31) return undefined;
  return `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const CONTEXT_WORDS: Array<[RegExp, string]> = [
  [/\binsights\b/i, "Insights"],
  [/\banalytics\b/i, "Analytics"],
  [/\baudience\b/i, "Audience"],
  [/\boverview\b/i, "Overview"],
  [/\bcontent\b/i, "Content"],
  [/\bdemographics\b/i, "Demographics"],
  [/\bprofessional dashboard\b/i, "Professional dashboard"],
];

function extractContext(platform: PlatformKey, lines: Line[]): string | undefined {
  const text = lines.map((l) => l.text).join(" ");
  const found = CONTEXT_WORDS.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (!found.length) return undefined;
  return `${PLATFORMS[platform].name} · ${[...new Set(found)].slice(0, 3).join(", ")}`;
}

const NAME_MARKERS: Record<PlatformKey, RegExp> = {
  x: /\b(twitter|x\.com|x premium)\b/,
  instagram: /\binstagram\b/,
  linkedin: /\blinkedin\b/,
  tiktok: /\btiktok\b/,
  facebook: /\b(facebook|meta business)\b/,
  youtube: /\b(youtube|yt studio)\b/,
};

function suspectPlatform(platform: PlatformKey, lines: Line[]): PlatformKey | undefined {
  const text = lines.map((l) => l.lower).join(" ");
  const score = (key: PlatformKey) =>
    PLATFORMS[key].ocrContext.reduce((acc, word) => acc + (text.includes(word) ? 1 : 0), 0) +
    (NAME_MARKERS[key].test(text) ? 2 : 0);
  const own = score(platform);
  let best: { key: PlatformKey; score: number } | null = null;
  for (const key of PLATFORM_KEYS) {
    if (key === platform) continue;
    const s = score(key);
    if (!best || s > best.score) best = { key, score: s };
  }
  return best && best.score >= 3 && best.score >= own + 2 ? best.key : undefined;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
