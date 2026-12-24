import { describe, expect, it } from "vitest";
import { aggregateCrux, aggregateLab } from "./aggregate";
import type { PageStatus } from "./page-status";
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
    lcpMs: 2200,
    tbtMs: 150,
    inpMs: null,
    cls: 0.05,
    fcpMs: 1600,
    ttfbMs: 650,
    speedIndexMs: 3000,
    ...overrides,
  };
}

function status(overrides: Partial<PageStatus> = {}): PageStatus {
  return { url: "https://shop.example.com/p", strategy: "mobile", crux: null, lab: null, ...overrides };
}

describe("aggregateCrux", () => {
  it("returns null when no sampled page has CrUX data", () => {
    const statuses = [status(), status({ crux: { requestedTarget: "x", targetType: "url", formFactor: "PHONE", hasData: false, collectionPeriod: null, metrics: null, fetchedAt: "" } })];
    expect(aggregateCrux(statuses)).toBeNull();
  });

  it("averages p75s across pages that have data, ignoring pages that don't", () => {
    const withData = (lcp: number): PageStatus =>
      status({
        crux: {
          requestedTarget: "x",
          targetType: "url",
          formFactor: "PHONE",
          hasData: true,
          collectionPeriod: null,
          metrics: cruxMetrics({ lcp: { p75: lcp, rating: "good" } }),
          fetchedAt: "",
        },
      });
    const statuses = [withData(1000), withData(3000), status()];
    const result = aggregateCrux(statuses);
    expect(result?.lcp.p75).toBe(2000);
  });

  it("averages fcp/ttfb only across pages that have them, since older saved data may lack them", () => {
    const base = (fcp?: number, ttfb?: number): PageStatus =>
      status({
        crux: {
          requestedTarget: "x",
          targetType: "url",
          formFactor: "PHONE",
          hasData: true,
          collectionPeriod: null,
          metrics: {
            lcp: { p75: 2000, rating: "good" },
            inp: { p75: 150, rating: "good" },
            cls: { p75: 0.05, rating: "good" },
            ...(fcp !== undefined ? { fcp: { p75: fcp, rating: "good" as const } } : {}),
            ...(ttfb !== undefined ? { ttfb: { p75: ttfb, rating: "good" as const } } : {}),
          },
          fetchedAt: "",
        },
      });
    const statuses = [base(1000, 500), base(undefined, undefined)];
    const result = aggregateCrux(statuses);
    expect(result?.fcp?.p75).toBe(1000);
    expect(result?.ttfb?.p75).toBe(500);
  });
});

describe("aggregateLab", () => {
  it("returns null when no page has been audited", () => {
    expect(aggregateLab([status(), status()])).toBeNull();
  });

  it("averages lab metrics across audited pages only", () => {
    const audited = (lcpMs: number): PageStatus =>
      status({
        lab: {
          url: "https://shop.example.com/p",
          strategy: "mobile",
          fetchedAt: "",
          finalUrl: null,
          lighthouseVersion: null,
          lab: labMetrics({ lcpMs }),
          failedAudits: [],
        },
      });
    const statuses = [audited(2000), audited(4000), status()];
    const result = aggregateLab(statuses);
    expect(result?.lcpMs).toBe(3000);
  });
});
