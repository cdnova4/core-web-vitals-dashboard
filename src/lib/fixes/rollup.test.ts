import { describe, expect, it } from "vitest";
import { buildFixRollup, type PageAuditSource } from "./rollup";
import type { FailedAudit } from "../cwv/types";

function audit(id: string, overrides: Partial<FailedAudit> = {}): FailedAudit {
  return {
    id,
    title: `Lighthouse title for ${id}`,
    description: "",
    score: 0.3,
    ...overrides,
  };
}

describe("buildFixRollup", () => {
  it("merges the same audit across pages into one entry with pagesAffected count", () => {
    const pages: PageAuditSource[] = [
      { url: "https://shop.example.com/p/1", failedAudits: [audit("unused-javascript")] },
      { url: "https://shop.example.com/p/2", failedAudits: [audit("unused-javascript")] },
      { url: "https://shop.example.com/p/3", failedAudits: [] },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup).toHaveLength(1);
    expect(rollup[0].auditId).toBe("unused-javascript");
    expect(rollup[0].pagesAffected).toBe(2);
    expect(rollup[0].totalPages).toBe(3);
  });

  it("ranks by pages affected times average estimated savings", () => {
    const pages: PageAuditSource[] = [
      // low-reach, high-savings audit: 1 page, 3000ms
      { url: "https://shop.example.com/p/1", failedAudits: [audit("render-blocking-resources", { estimatedSavingsMs: 3000 })] },
      // high-reach, low-savings audit: 3 pages, 100ms each -> score 300 vs 3000 above
      { url: "https://shop.example.com/p/2", failedAudits: [audit("unminified-css", { estimatedSavingsMs: 100 })] },
      { url: "https://shop.example.com/p/3", failedAudits: [audit("unminified-css", { estimatedSavingsMs: 100 })] },
      { url: "https://shop.example.com/p/4", failedAudits: [audit("unminified-css", { estimatedSavingsMs: 100 })] },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup[0].auditId).toBe("render-blocking-resources");
    expect(rollup[0].score).toBe(3000);
    expect(rollup[1].auditId).toBe("unminified-css");
    expect(rollup[1].score).toBe(300);
  });

  it("averages estimated savings across pages that have it", () => {
    const pages: PageAuditSource[] = [
      { url: "https://shop.example.com/p/1", failedAudits: [audit("unused-css-rules", { estimatedSavingsMs: 200 })] },
      { url: "https://shop.example.com/p/2", failedAudits: [audit("unused-css-rules", { estimatedSavingsMs: 600 })] },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup[0].avgEstimatedSavingsMs).toBe(400);
  });

  it("excludes pure metric-score audits from the rollup", () => {
    const pages: PageAuditSource[] = [
      {
        url: "https://shop.example.com/p/1",
        failedAudits: [audit("largest-contentful-paint"), audit("total-blocking-time"), audit("unused-javascript")],
      },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup.map((r) => r.auditId)).toEqual(["unused-javascript"]);
  });

  it("falls back to the Lighthouse title and flags no write-up for unknown audit ids", () => {
    const pages: PageAuditSource[] = [
      {
        url: "https://shop.example.com/p/1",
        failedAudits: [audit("some-brand-new-audit-id", { title: "Some brand new audit" })],
      },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup[0].hasWriteUp).toBe(false);
    expect(rollup[0].title).toBe("Some brand new audit");
    expect(rollup[0].summary).toContain("No write-up yet");
  });

  it("fills in real numbers in the summary sentence", () => {
    const pages: PageAuditSource[] = [
      { url: "https://shop.example.com/p/1", failedAudits: [audit("unused-javascript", { estimatedSavingsMs: 1200 })] },
      { url: "https://shop.example.com/p/2", failedAudits: [audit("unused-javascript", { estimatedSavingsMs: 1200 })] },
      { url: "https://shop.example.com/p/3", failedAudits: [] },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup[0].summary).toBe("Reduce unused JavaScript adds about 1.2s on 2 of 3 pages.");
  });

  it("drops the trivial 'on 1 of 1 pages' framing for a single-page rollup", () => {
    const pages: PageAuditSource[] = [
      { url: "https://shop.example.com/p/1", failedAudits: [audit("unused-javascript", { estimatedSavingsMs: 1200 })] },
    ];
    const rollup = buildFixRollup(pages);
    expect(rollup[0].summary).toBe("Reduce unused JavaScript adds about 1.2s.");
    expect(rollup[0].summary).not.toContain("of 1 page");
  });
});
