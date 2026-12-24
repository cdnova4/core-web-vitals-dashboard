// LCP, INP, CLS are the three official Core Web Vitals. TBT is Lighthouse's
// lab stand-in for responsiveness when a page has no field INP. FCP, TTFB,
// and SI (Speed Index) are Google's supplementary/diagnostic metrics - real
// and worth tracking, but not part of the official Core Web Vitals set, so
// they're kept visually distinct (see metric-kind.ts) rather than mixed
// into the primary three anywhere the "Core Web Vitals" label is used.
export type MetricId = "LCP" | "INP" | "CLS" | "TBT" | "FCP" | "TTFB" | "SI";

export type Rating = "good" | "needs-improvement" | "poor";

interface Threshold {
  good: number;
  poor: number;
}

// Boundaries per Google's Core Web Vitals guidance (LCP/INP/CLS), Lighthouse's
// own scoring curves (TBT, FCP, SI), and CrUX's published TTFB bands.
export const THRESHOLDS: Record<MetricId, Threshold> = {
  LCP: { good: 2500, poor: 4000 },
  INP: { good: 200, poor: 500 },
  CLS: { good: 0.1, poor: 0.25 },
  TBT: { good: 200, poor: 600 },
  FCP: { good: 1800, poor: 3000 },
  TTFB: { good: 800, poor: 1800 },
  SI: { good: 3400, poor: 5800 },
};

export function rateMetric(
  metric: MetricId,
  value: number | null | undefined
): Rating | null {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return null;
  }
  const { good, poor } = THRESHOLDS[metric];
  if (value <= good) return "good";
  if (value <= poor) return "needs-improvement";
  return "poor";
}
