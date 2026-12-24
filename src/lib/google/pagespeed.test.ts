import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PageSpeedApiError, runPageSpeedAudit, runPageSpeedAuditMedian } from "./pagespeed";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

function lighthouseResponse(
  overrides: { performanceScore?: number | null; lcpMs?: number } = {}
) {
  return jsonResponse(200, {
    lighthouseResult: {
      finalUrl: "https://shop.example.com/",
      lighthouseVersion: "11.0.0",
      categories: {
        performance: {
          score: overrides.performanceScore ?? 0.42,
          auditRefs: [{ id: "unused-javascript", weight: 1 }, { id: "largest-contentful-paint", weight: 1 }],
        },
      },
      audits: {
        "largest-contentful-paint": { id: "largest-contentful-paint", title: "LCP", description: "", score: 0.3, scoreDisplayMode: "numeric", numericValue: overrides.lcpMs ?? 4200 },
        "total-blocking-time": { id: "total-blocking-time", title: "TBT", description: "", score: 0.5, scoreDisplayMode: "numeric", numericValue: 350 },
        "cumulative-layout-shift": { id: "cumulative-layout-shift", title: "CLS", description: "", score: 1, scoreDisplayMode: "numeric", numericValue: 0.02 },
        "first-contentful-paint": { id: "first-contentful-paint", title: "FCP", description: "", score: 0.8, scoreDisplayMode: "numeric", numericValue: 1700 },
        "server-response-time": { id: "server-response-time", title: "TTFB", description: "", score: 0.9, scoreDisplayMode: "numeric", numericValue: 400 },
        "speed-index": { id: "speed-index", title: "SI", description: "", score: 0.6, scoreDisplayMode: "numeric", numericValue: 3800 },
        "unused-javascript": {
          id: "unused-javascript",
          title: "Reduce unused JavaScript",
          description: "",
          score: 0.2,
          scoreDisplayMode: "numeric",
          displayValue: "1.2 s",
          numericValue: 1200,
          details: { overallSavingsMs: 1200, overallSavingsBytes: 50000 },
        },
      },
    },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("runPageSpeedAudit", () => {
  it("extracts all seven lab metrics and rounds the 0-1 performance score to 0-100", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(lighthouseResponse()));
    const result = await runPageSpeedAudit("https://shop.example.com/", "mobile", "key");
    expect(result.lab).toEqual({
      performanceScore: 42,
      lcpMs: 4200,
      tbtMs: 350,
      inpMs: null,
      cls: 0.02,
      fcpMs: 1700,
      ttfbMs: 400,
      speedIndexMs: 3800,
    });
  });

  it("only includes audits scored below 1 (actual findings) in failedAudits, in auditRefs order", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(lighthouseResponse()));
    const result = await runPageSpeedAudit("https://shop.example.com/", "mobile", "key");
    const ids = result.failedAudits.map((a) => a.id);
    expect(ids).toContain("unused-javascript");
    expect(ids).toContain("largest-contentful-paint");
    const unusedJs = result.failedAudits.find((a) => a.id === "unused-javascript");
    expect(unusedJs?.estimatedSavingsMs).toBe(1200);
  });

  it("retries a transient Lighthouse error (e.g. FAILED_DOCUMENT_REQUEST) and succeeds on a later attempt", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(200, { error: { code: 500, message: "Lighthouse returned error: FAILED_DOCUMENT_REQUEST." } })
      )
      .mockResolvedValueOnce(lighthouseResponse());
    vi.stubGlobal("fetch", fetchMock);

    const promise = runPageSpeedAudit("https://shop.example.com/", "mobile", "key");
    await vi.runAllTimersAsync();
    const result = await promise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.lab.lcpMs).toBe(4200);
  });

  it("does not retry a non-transient error, surfacing it immediately", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(200, { error: { code: 400, message: "Invalid URL" } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(runPageSpeedAudit("not-a-url", "mobile", "key")).rejects.toThrow(PageSpeedApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("runPageSpeedAuditMedian", () => {
  it("runs the audit `runs` times and keeps the run whose LCP is the middle value", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(lighthouseResponse({ lcpMs: 5000 }))
      .mockResolvedValueOnce(lighthouseResponse({ lcpMs: 2000 }))
      .mockResolvedValueOnce(lighthouseResponse({ lcpMs: 3000 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await runPageSpeedAuditMedian("https://shop.example.com/", "mobile", "key", 3);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.lab.lcpMs).toBe(3000);
    expect(result.runsSampled).toBe(3);
  });

  it("runs() of 1 behaves exactly like a single audit, with no runsSampled field", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(lighthouseResponse()));
    const result = await runPageSpeedAuditMedian("https://shop.example.com/", "mobile", "key", 1);
    expect(result.runsSampled).toBeUndefined();
  });
});
