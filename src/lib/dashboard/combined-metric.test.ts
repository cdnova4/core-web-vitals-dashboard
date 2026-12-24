import { describe, expect, it } from "vitest";
import { combineMetrics } from "./combined-metric";
import type { CruxMetrics, LabMetrics } from "../cwv/types";

function cruxMetrics(overrides: Partial<CruxMetrics> = {}): CruxMetrics {
  return {
    lcp: { p75: 2000, rating: "good" },
    inp: { p75: 150, rating: "good" },
    cls: { p75: 0.05, rating: "good" },
    fcp: { p75: 1500, rating: "good" },
    ttfb: { p75: 600, rating: "good" },
    ...overrides,
  };
}

function labMetrics(overrides: Partial<LabMetrics> = {}): LabMetrics {
  return {
    performanceScore: 80,
    lcpMs: 5000,
    tbtMs: 400,
    inpMs: null,
    cls: 0.3,
    fcpMs: 2500,
    ttfbMs: 1000,
    speedIndexMs: 4000,
    ...overrides,
  };
}

describe("combineMetrics", () => {
  it("prefers real-user data over lab data when both are present", () => {
    const result = combineMetrics(cruxMetrics(), labMetrics());
    expect(result.LCP).toEqual({ value: 2000, rating: "good", source: "real-user" });
  });

  it("falls back to lab data when there is no CrUX data at all", () => {
    const result = combineMetrics(null, labMetrics());
    expect(result.LCP.source).toBe("lab");
    expect(result.LCP.value).toBe(5000);
  });

  it("falls back to lab data for a metric CrUX didn't report, even with CrUX data for others", () => {
    const partial = cruxMetrics({ fcp: undefined, ttfb: undefined });
    const result = combineMetrics(partial, labMetrics());
    expect(result.LCP.source).toBe("real-user");
    expect(result.FCP.source).toBe("lab");
    expect(result.FCP.value).toBe(2500);
  });

  it("returns 'none' for a metric missing from both sources", () => {
    const result = combineMetrics(null, null);
    expect(result.LCP).toEqual({ value: null, rating: null, source: "none" });
  });

  it("SI and TBT never pull from CrUX, since Chrome has no real-user equivalent for either", () => {
    const result = combineMetrics(cruxMetrics(), labMetrics({ tbtMs: 400, speedIndexMs: 4000 }));
    expect(result.SI).toEqual({ value: 4000, rating: "needs-improvement", source: "lab" });
    expect(result.TBT).toEqual({ value: 400, rating: "needs-improvement", source: "lab" });
  });

  it("uses lab INP when present, falling back to TBT as Lighthouse's stand-in otherwise", () => {
    const withInp = combineMetrics(null, labMetrics({ inpMs: 180 }));
    expect(withInp.INP).toEqual({ value: 180, rating: "good", source: "lab" });

    const withoutInp = combineMetrics(null, labMetrics({ inpMs: null, tbtMs: 400 }));
    expect(withoutInp.INP).toEqual({ value: 400, rating: "needs-improvement", source: "lab" });
  });

  it("prefers real-user INP over both lab INP and lab TBT", () => {
    const result = combineMetrics(cruxMetrics({ inp: { p75: 150, rating: "good" } }), labMetrics({ inpMs: 900 }));
    expect(result.INP).toEqual({ value: 150, rating: "good", source: "real-user" });
  });

  it("treats a CrUX p75 of null as absent and falls back to lab", () => {
    const result = combineMetrics(cruxMetrics({ lcp: { p75: null, rating: null } }), labMetrics());
    expect(result.LCP.source).toBe("lab");
    expect(result.LCP.value).toBe(5000);
  });
});
