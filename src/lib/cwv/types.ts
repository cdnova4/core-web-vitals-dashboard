import type { Rating } from "./thresholds";

export type Strategy = "mobile" | "desktop";

export type FormFactor = "PHONE" | "DESKTOP" | "TABLET" | "ALL_FORM_FACTORS";

export interface FailedAudit {
  id: string;
  title: string;
  description: string;
  score: number | null;
  displayValue?: string;
  estimatedSavingsMs?: number;
  estimatedSavingsBytes?: number;
  numericValue?: number;
}

export interface LabMetrics {
  performanceScore: number | null; // 0-100
  lcpMs: number | null;
  tbtMs: number | null; // lab stand-in for responsiveness
  inpMs: number | null; // present only when Lighthouse reports experimental INP
  cls: number | null;
  // Supplementary/diagnostic metrics - not official Core Web Vitals, but
  // Google tracks and surfaces all three of these too.
  fcpMs: number | null;
  ttfbMs: number | null;
  speedIndexMs: number | null;
}

export interface PageSpeedResult {
  url: string;
  strategy: Strategy;
  fetchedAt: string;
  finalUrl: string | null;
  lighthouseVersion: string | null;
  lab: LabMetrics;
  failedAudits: FailedAudit[];
  // Present only when run via the opt-in median-of-N mode - absent means a
  // single run, same as it's always been.
  runsSampled?: number;
}

export interface MetricDistribution {
  p75: number | null;
  rating: Rating | null;
}

export interface CruxMetrics {
  lcp: MetricDistribution;
  inp: MetricDistribution;
  cls: MetricDistribution;
  // Optional: older saved CrUX results on disk were captured before these
  // were parsed, so they're genuinely absent (not just null) on that data.
  fcp?: MetricDistribution;
  ttfb?: MetricDistribution;
}

export interface CruxResult {
  requestedTarget: string; // the origin or url that was queried
  targetType: "origin" | "url";
  formFactor: FormFactor | null;
  hasData: boolean; // false is a normal state (low traffic, noindex, etc.)
  collectionPeriod: { firstDate: string; lastDate: string } | null;
  metrics: CruxMetrics | null;
  fetchedAt: string;
}

export interface CruxHistoryPeriod {
  firstDate: string;
  lastDate: string;
  lcpP75: number | null;
  inpP75: number | null;
  clsP75: number | null;
  fcpP75?: number | null;
  ttfbP75?: number | null;
}

export interface CruxHistoryResult {
  origin: string;
  formFactor: FormFactor | null;
  hasData: boolean;
  periods: CruxHistoryPeriod[];
  fetchedAt: string;
}
