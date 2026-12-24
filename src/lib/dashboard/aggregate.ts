import { rateMetric } from "../cwv/thresholds";
import { average } from "../fixes/rollup";
import type { CruxMetrics, LabMetrics } from "../cwv/types";
import type { PageStatus } from "./page-status";

function numbers(values: (number | null | undefined)[]): number[] {
  return values.filter((v): v is number => v !== null && v !== undefined);
}

/** Averages per-URL CrUX p75s across a template's sampled pages that have field data. */
export function aggregateCrux(statuses: PageStatus[]): CruxMetrics | null {
  const withData = statuses.filter((s) => s.crux?.hasData && s.crux.metrics);
  if (withData.length === 0) return null;

  const lcpP75 = average(numbers(withData.map((s) => s.crux!.metrics!.lcp.p75)));
  const inpP75 = average(numbers(withData.map((s) => s.crux!.metrics!.inp.p75)));
  const clsP75 = average(numbers(withData.map((s) => s.crux!.metrics!.cls.p75)));
  const fcpP75 = average(numbers(withData.map((s) => s.crux!.metrics!.fcp?.p75)));
  const ttfbP75 = average(numbers(withData.map((s) => s.crux!.metrics!.ttfb?.p75)));

  return {
    lcp: { p75: lcpP75, rating: rateMetric("LCP", lcpP75) },
    inp: { p75: inpP75, rating: rateMetric("INP", inpP75) },
    cls: { p75: clsP75, rating: rateMetric("CLS", clsP75) },
    fcp: { p75: fcpP75, rating: rateMetric("FCP", fcpP75) },
    ttfb: { p75: ttfbP75, rating: rateMetric("TTFB", ttfbP75) },
  };
}

/** Averages lab metrics across a template's sampled pages that have been audited. */
export function aggregateLab(statuses: PageStatus[]): LabMetrics | null {
  const labs = statuses.map((s) => s.lab?.lab).filter((l): l is LabMetrics => !!l);
  if (labs.length === 0) return null;

  return {
    performanceScore: average(numbers(labs.map((l) => l.performanceScore))),
    lcpMs: average(numbers(labs.map((l) => l.lcpMs))),
    tbtMs: average(numbers(labs.map((l) => l.tbtMs))),
    inpMs: average(numbers(labs.map((l) => l.inpMs))),
    cls: average(numbers(labs.map((l) => l.cls))),
    fcpMs: average(numbers(labs.map((l) => l.fcpMs))),
    ttfbMs: average(numbers(labs.map((l) => l.ttfbMs))),
    speedIndexMs: average(numbers(labs.map((l) => l.speedIndexMs))),
  };
}
