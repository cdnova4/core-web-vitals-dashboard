import { describe, expect, it } from "vitest";
import { rateMetric } from "./thresholds";

describe("rateMetric", () => {
  it("rates LCP", () => {
    expect(rateMetric("LCP", 2000)).toBe("good");
    expect(rateMetric("LCP", 2500)).toBe("good");
    expect(rateMetric("LCP", 3000)).toBe("needs-improvement");
    expect(rateMetric("LCP", 4000)).toBe("needs-improvement");
    expect(rateMetric("LCP", 4500)).toBe("poor");
  });

  it("rates INP", () => {
    expect(rateMetric("INP", 150)).toBe("good");
    expect(rateMetric("INP", 300)).toBe("needs-improvement");
    expect(rateMetric("INP", 600)).toBe("poor");
  });

  it("rates CLS", () => {
    expect(rateMetric("CLS", 0.05)).toBe("good");
    expect(rateMetric("CLS", 0.2)).toBe("needs-improvement");
    expect(rateMetric("CLS", 0.3)).toBe("poor");
  });

  it("returns null for missing values", () => {
    expect(rateMetric("LCP", null)).toBeNull();
    expect(rateMetric("LCP", undefined)).toBeNull();
    expect(rateMetric("LCP", NaN)).toBeNull();
  });
});
