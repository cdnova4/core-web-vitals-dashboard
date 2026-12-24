import { describe, expect, it } from "vitest";
import { buildSamples } from "./sample";
import type { ClassifiedUrl } from "./types";

function product(n: number): ClassifiedUrl {
  return { url: `https://shop.example.com/p/item-${n}`, template: "product", sourceSitemap: null };
}

describe("buildSamples", () => {
  it("always includes the homepage even if not discovered", () => {
    const result = buildSamples([], {
      homeUrl: "https://shop.example.com/",
      sampleSize: 8,
      manualUrls: [],
      excludedUrls: [],
    });
    expect(result.home.sample).toContain("https://shop.example.com/");
  });

  it("caps the sample at sampleSize but reports the full count found", () => {
    const classified = Array.from({ length: 20 }, (_, i) => product(i));
    const result = buildSamples(classified, {
      homeUrl: "https://shop.example.com/",
      sampleSize: 5,
      manualUrls: [],
      excludedUrls: [],
    });
    expect(result.product.totalFound).toBe(20);
    expect(result.product.sample).toHaveLength(5);
  });

  it("always keeps manually added urls in the sample, like a cart page missing from the sitemap", () => {
    const result = buildSamples([], {
      homeUrl: "https://shop.example.com/",
      sampleSize: 8,
      manualUrls: [{ url: "https://shop.example.com/cart", template: "cart" }],
      excludedUrls: [],
    });
    expect(result.cart.sample).toEqual(["https://shop.example.com/cart"]);
  });

  it("excludes urls the user removed by hand, even if discovered", () => {
    const classified = [product(1), product(2)];
    const result = buildSamples(classified, {
      homeUrl: "https://shop.example.com/",
      sampleSize: 8,
      manualUrls: [],
      excludedUrls: ["https://shop.example.com/p/item-1"],
    });
    expect(result.product.sample).not.toContain("https://shop.example.com/p/item-1");
    expect(result.product.sample).toContain("https://shop.example.com/p/item-2");
  });
});
