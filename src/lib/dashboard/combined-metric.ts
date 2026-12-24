import { rateMetric, type MetricId, type Rating } from "../cwv/thresholds";
import type { CruxMetrics, LabMetrics } from "../cwv/types";
import type { PageStatus } from "./page-status";

export interface CombinedMetric {
  value: number | null;
  rating: Rating | null;
  source: "real-user" | "lab" | "none";
}

export type CombinedMetrics = Record<MetricId, CombinedMetric>;

function cruxValueFor(metric: MetricId, cruxMetrics: CruxMetrics | null) {
  if (!cruxMetrics) return undefined;
  switch (metric) {
    case "LCP":
      return cruxMetrics.lcp;
    case "INP":
      return cruxMetrics.inp;
    case "CLS":
      return cruxMetrics.cls;
    case "FCP":
      return cruxMetrics.fcp;
    case "TTFB":
      return cruxMetrics.ttfb;
    default:
      // Speed Index (SI) and TBT have no CrUX equivalent - nothing Chrome
      // measures for real users maps to either.
      return undefined;
  }
}

function labValueFor(metric: MetricId, lab: LabMetrics): number | null | undefined {
  switch (metric) {
    case "LCP":
      return lab.lcpMs;
    case "CLS":
      return lab.cls;
    case "FCP":
      return lab.fcpMs;
    case "TTFB":
      return lab.ttfbMs;
    case "SI":
      return lab.speedIndexMs;
    case "TBT":
      return lab.tbtMs;
    default:
      return undefined;
  }
}

/**
 * Real-user data first, lab as the fallback when there's no CrUX data (the
 * common case for low-traffic or noindex pages like a cart). Shared by the
 * per-page view and the per-template aggregate view - the latter just
 * passes already-averaged crux/lab objects through the same picks.
 */
export function combineMetrics(
  cruxMetrics: CruxMetrics | null,
  lab: LabMetrics | null | undefined
): CombinedMetrics {
  function pick(metric: MetricId): CombinedMetric {
    const cruxValue = cruxValueFor(metric, cruxMetrics);
    if (cruxValue && cruxValue.p75 !== null) {
      return { value: cruxValue.p75, rating: cruxValue.rating, source: "real-user" };
    }

    if (lab) {
      if (metric === "INP") {
        // Lab runs rarely report a real INP (it needs an actual
        // interaction); TBT is Lighthouse's stand-in when INP is absent.
        const value = lab.inpMs ?? lab.tbtMs;
        const labMetricId = lab.inpMs !== null && lab.inpMs !== undefined ? "INP" : "TBT";
        if (value !== null && value !== undefined) {
          return { value, rating: rateMetric(labMetricId, value), source: "lab" };
        }
      } else {
        const value = labValueFor(metric, lab);
        if (value !== null && value !== undefined) {
          return { value, rating: rateMetric(metric, value), source: "lab" };
        }
      }
    }

    return { value: null, rating: null, source: "none" };
  }

  return {
    LCP: pick("LCP"),
    INP: pick("INP"),
    CLS: pick("CLS"),
    FCP: pick("FCP"),
    TTFB: pick("TTFB"),
    SI: pick("SI"),
    TBT: pick("TBT"),
  };
}

export function getCombinedMetrics(status: PageStatus): CombinedMetrics {
  return combineMetrics(status.crux?.hasData ? status.crux.metrics : null, status.lab?.lab);
}
