import { afterEach, describe, expect, it, vi } from "vitest";
import { queryCruxHistory } from "./crux-history";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("queryCruxHistory", () => {
  it("returns hasData: false on a 404", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(404, {})));
    const result = await queryCruxHistory({ origin: "https://shop.example.com" }, "key");
    expect(result.hasData).toBe(false);
    expect(result.periods).toEqual([]);
  });

  it("zips each metric's timeseries with its collection period by index", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          record: {
            key: { origin: "https://shop.example.com" },
            metrics: {
              largest_contentful_paint: { percentilesTimeseries: { p75s: [2000, 2100] } },
              interaction_to_next_paint: { percentilesTimeseries: { p75s: [180, 190] } },
              cumulative_layout_shift: { percentilesTimeseries: { p75s: ["0.05", "0.08"] } },
              first_contentful_paint: { percentilesTimeseries: { p75s: [1500, 1600] } },
              experimental_time_to_first_byte: { percentilesTimeseries: { p75s: [500, 520] } },
            },
            collectionPeriods: [
              { firstDate: { year: 2026, month: 1, day: 1 }, lastDate: { year: 2026, month: 1, day: 28 } },
              { firstDate: { year: 2026, month: 1, day: 8 }, lastDate: { year: 2026, month: 2, day: 4 } },
            ],
          },
        })
      )
    );
    const result = await queryCruxHistory({ origin: "https://shop.example.com" }, "key");
    expect(result.periods).toHaveLength(2);
    expect(result.periods[0]).toEqual({
      firstDate: "2026-01-01",
      lastDate: "2026-01-28",
      lcpP75: 2000,
      inpP75: 180,
      clsP75: 0.05,
      fcpP75: 1500,
      ttfbP75: 500,
    });
    expect(result.periods[1].clsP75).toBe(0.08);
  });

  it("treats a missing metric entry as nulls rather than throwing, for backward-compat with older saved data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(200, {
          record: {
            key: { origin: "https://shop.example.com" },
            metrics: {
              largest_contentful_paint: { percentilesTimeseries: { p75s: [2000] } },
            },
            collectionPeriods: [
              { firstDate: { year: 2026, month: 1, day: 1 }, lastDate: { year: 2026, month: 1, day: 28 } },
            ],
          },
        })
      )
    );
    const result = await queryCruxHistory({ origin: "https://shop.example.com" }, "key");
    expect(result.periods[0].lcpP75).toBe(2000);
    expect(result.periods[0].fcpP75).toBeNull();
    expect(result.periods[0].ttfbP75).toBeNull();
  });
});
