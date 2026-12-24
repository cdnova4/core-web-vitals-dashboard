import type { MetricId } from "./thresholds";

export function formatMetricValue(metric: MetricId, value: number | null | undefined): string {
  // undefined (not just null) matters here: audits saved before a new metric
  // was added to LabMetrics simply lack that key in their JSON on disk.
  if (value === null || value === undefined || Number.isNaN(value)) return "No data";
  if (metric === "CLS") return value.toFixed(2);
  return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${Math.round(value)}ms`;
}

/** Share of a total: never "0.0%" for a real but tiny share, never a misleading "1%" from rounding 0.95 up oddly. */
export function formatShare(value: number, total: number): string {
  if (total <= 0 || value <= 0) return "0%";
  const pct = (100 * value) / total;
  if (pct < 0.1) return "<0.1%";
  if (pct < 0.95) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

export function formatRatingLabel(rating: "good" | "needs-improvement" | "poor" | null): string {
  if (rating === "good") return "Good";
  if (rating === "needs-improvement") return "Needs improvement";
  if (rating === "poor") return "Poor";
  return "No data";
}
