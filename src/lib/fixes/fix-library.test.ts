import { describe, expect, it } from "vitest";
import fixesData from "./fixes.json";
import { getFixEntry } from "./fix-library";

const VALID_METRICS = new Set(["LCP", "INP", "CLS", "TBT"]);

describe("fixes.json", () => {
  const entries = Object.entries(fixesData as Record<string, Record<string, unknown>>);

  it("is not empty", () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)("entry %s has all required fields with the right types", (_id, entry) => {
    expect(typeof entry.title).toBe("string");
    expect((entry.title as string).length).toBeGreaterThan(0);
    expect(VALID_METRICS.has(entry.metric as string)).toBe(true);
    expect(typeof entry.explanation).toBe("string");
    expect((entry.explanation as string).length).toBeGreaterThan(0);
    expect(typeof entry.howToFix).toBe("string");
    expect((entry.howToFix as string).length).toBeGreaterThan(0);
    expect(typeof entry.ecommerceNote).toBe("string");
    expect((entry.ecommerceNote as string).length).toBeGreaterThan(0);
    expect(typeof entry.needsReview).toBe("boolean");
  });
});

describe("getFixEntry", () => {
  it("returns a known entry", () => {
    expect(getFixEntry("unused-javascript")?.title).toBe("Reduce unused JavaScript");
  });

  it("returns null for an unknown audit id", () => {
    expect(getFixEntry("not-a-real-audit-id")).toBeNull();
  });
});
