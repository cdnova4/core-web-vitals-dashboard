import type { MetricId } from "./thresholds";

const CORE_METRICS = new Set<MetricId>(["LCP", "INP", "CLS"]);

/** Whether this is one of the three official Core Web Vitals, vs. a
 * supplementary/diagnostic metric (TBT, FCP, TTFB, SI) Google also tracks. */
export function isCoreWebVital(metric: MetricId): boolean {
  return CORE_METRICS.has(metric);
}

export const METRIC_FULL_NAME: Record<MetricId, string> = {
  LCP: "Largest Contentful Paint",
  INP: "Interaction to Next Paint",
  CLS: "Cumulative Layout Shift",
  TBT: "Total Blocking Time",
  FCP: "First Contentful Paint",
  TTFB: "Time to First Byte",
  SI: "Speed Index",
};
