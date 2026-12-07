import { LIMITS, newId, type DraftAnalytics, type DraftEvidence, type MetricSource } from "@/features/draft/types";
import type { ExtractionResult } from "@/features/extraction/mapper";
import type { DemographicDimension } from "@/features/platforms/types";

/**
 * Folds values read from one screenshot into a platform's analytics.
 *  - Values the creator typed or corrected are never overwritten.
 *  - When two screenshots disagree, the more confident reading wins.
 *  - Audience breakdowns fill empty dimensions only.
 * The result is unconfirmed: the creator still has to check and confirm it.
 * `replaceAutomatic` (an explicit re-read the creator asked for) lets incoming
 * values replace other automatic readings regardless of confidence.
 */
export function mergeExtraction(
  analytics: DraftAnalytics,
  result: Pick<ExtractionResult, "metrics" | "demographics" | "period">,
  evidence: DraftEvidence | null,
  method: Exclude<MetricSource, "MANUAL">,
  opts?: { replaceAutomatic?: boolean },
): DraftAnalytics {
  const metrics = { ...analytics.metrics };
  for (const m of result.metrics) {
    const existing = metrics[m.key];
    if (existing && existing.value !== null) {
      if (existing.source === "MANUAL" || existing.edited) continue;
      if (!opts?.replaceAutomatic && (existing.confidence ?? 0) > m.confidence) continue;
    }
    metrics[m.key] = { value: m.value, source: method, confidence: m.confidence, edited: false, evidence: m.evidence.slice(0, 500) };
  }

  const demographics = { ...analytics.demographics };
  for (const [dimension, rows] of Object.entries(result.demographics) as [DemographicDimension, NonNullable<ExtractionResult["demographics"][DemographicDimension]>][]) {
    if (!rows?.length) continue;
    const current = demographics[dimension];
    if (current?.some((r) => r.label.trim() || r.share !== null)) continue;
    demographics[dimension] = rows.slice(0, LIMITS.segmentsPerDimension).map((r) => ({
      id: newId(),
      label: r.label.slice(0, LIMITS.segmentLabel),
      code: r.code ?? null,
      share: r.share,
    }));
  }

  let { periodLabel, periodStart, periodEnd } = analytics;
  if (result.period && !periodLabel && !periodStart && !periodEnd) {
    periodLabel = result.period.label.slice(0, LIMITS.periodLabel);
    periodStart = result.period.start ?? "";
    periodEnd = result.period.end ?? "";
  }

  return {
    ...analytics,
    metrics,
    demographics,
    periodLabel,
    periodStart,
    periodEnd,
    // A re-read screenshot keeps its place in the list.
    evidence: !evidence
      ? analytics.evidence
      : analytics.evidence.some((e) => e.assetId === evidence.assetId)
        ? analytics.evidence.map((e) => (e.assetId === evidence.assetId ? evidence : e))
        : [...analytics.evidence, evidence],
  };
}

export function countFound(result: Pick<ExtractionResult, "metrics" | "demographics">): number {
  return result.metrics.length + Object.values(result.demographics).reduce((n, rows) => n + (rows?.length ?? 0), 0);
}

export function meanConfidence(result: Pick<ExtractionResult, "metrics" | "demographics">): number | null {
  const values = [
    ...result.metrics.map((m) => m.confidence),
    ...Object.values(result.demographics).flatMap((rows) => (rows ?? []).map((r) => r.confidence)),
  ];
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}
