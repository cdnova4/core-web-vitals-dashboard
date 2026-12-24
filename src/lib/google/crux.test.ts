import { afterEach, describe, expect, it, vi } from "vitest";
import { queryCrux } from "./crux";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("queryCrux", () => {
  it("returns hasData: false (not an error) on a 404, since that means no CrUX data exists", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(404, {})));
    const result = await queryCrux({ url: "https://shop.example.com/cart" }, "key");
    expect(result.hasData).toBe(false);
    expect(result.metrics).toBeNull();
  });

  it("parses all five tracked metrics, coercing CLS's decimal string to a number", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          record: {
            key: { url: "https://shop.example.com/" },
            metrics: {
              largest_contentful_paint: { percentiles: { p75: 2200 } },
              interaction_to_next_paint: { percentiles: { p75: 180 } },
              cumulative_layout_shift: { percentiles: { p75: "0.08" } },
              first_contentful_paint: { percentiles: { p75: 1600 } },
              experimental_time_to_first_byte: { percentiles: { p75: 500 } },
            },
            collectionPeriod: {
              firstDate: { year: 2026, month: 1, day: 1 },
              lastDate: { year: 2026, month: 1, day: 28 },
            },
          },
        })
      )
    );
    const result = await queryCrux({ url: "https://shop.example.com/" }, "key");
    expect(result.hasData).toBe(true);
    expect(result.metrics?.cls.p75).toBe(0.08);
    expect(result.metrics?.cls.rating).toBe("good");
    expect(result.metrics?.fcp?.p75).toBe(1600);
    expect(result.metrics?.ttfb?.p75).toBe(500);
    expect(result.collectionPeriod).toEqual({ firstDate: "2026-01-01", lastDate: "2026-01-28" });
  });

  it("throws on a non-404 API error instead of silently returning no data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(400, { error: { code: 400, message: "Invalid key" } }))
    );
    await expect(queryCrux({ url: "https://shop.example.com/" }, "bad-key")).rejects.toThrow(
      "Invalid key"
    );
  });

  it("requires an origin or a url", async () => {
    await expect(queryCrux({}, "key")).rejects.toThrow();
  });
});
