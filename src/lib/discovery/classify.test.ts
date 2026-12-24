import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify";

describe("classifyUrl", () => {
  it("classifies the homepage", () => {
    expect(classifyUrl("https://shop.example.com/")).toBe("home");
    expect(classifyUrl("https://shop.example.com")).toBe("home");
  });

  it("classifies product pages", () => {
    expect(classifyUrl("https://shop.example.com/p/wireless-mouse")).toBe("product");
    expect(classifyUrl("https://shop.example.com/products/wireless-mouse")).toBe("product");
    expect(classifyUrl("https://shop.example.com/dp/B000123")).toBe("product");
    expect(
      classifyUrl("https://www.target.com/p/apple-airpods/-/A-88523210")
    ).toBe("product");
  });

  it("classifies category pages", () => {
    expect(classifyUrl("https://shop.example.com/category/electronics")).toBe("category");
    expect(classifyUrl("https://shop.example.com/collections/sale")).toBe("category");
    expect(classifyUrl("https://shop.example.com/c/shoes")).toBe("category");
  });

  it("classifies cart and checkout pages ahead of product patterns", () => {
    expect(classifyUrl("https://shop.example.com/cart")).toBe("cart");
    expect(classifyUrl("https://shop.example.com/checkout")).toBe("cart");
    expect(classifyUrl("https://shop.example.com/bag")).toBe("cart");
  });

  it("falls back to other for unrecognized paths", () => {
    expect(classifyUrl("https://shop.example.com/about-us")).toBe("other");
    expect(classifyUrl("not a url")).toBe("other");
  });

  it("uses sitemap filename as a hint when the path is ambiguous", () => {
    expect(
      classifyUrl("https://shop.example.com/items/wireless-mouse", {
        sourceSitemap: "sitemap-products-1.xml",
      })
    ).toBe("product");
  });

  it("lets site-specific overrides take priority over defaults", () => {
    expect(
      classifyUrl("https://shop.example.com/goods/wireless-mouse", {
        overrides: { product: ["/goods/"] },
      })
    ).toBe("product");
  });
});
