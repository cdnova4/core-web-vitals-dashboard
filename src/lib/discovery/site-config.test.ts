import { describe, expect, it } from "vitest";
import { normalizeDomain } from "./site-config";

describe("normalizeDomain", () => {
  it("adds www. to a bare apex domain, since that's usually where real traffic (and CrUX data) lives", () => {
    expect(normalizeDomain("merrell.com")).toBe("https://www.merrell.com");
  });

  it("adds a scheme when none is given", () => {
    expect(normalizeDomain("merrell.com")).toMatch(/^https:\/\//);
  });

  it("leaves an already-www domain alone", () => {
    expect(normalizeDomain("www.chacos.com")).toBe("https://www.chacos.com");
    expect(normalizeDomain("https://www.chacos.com")).toBe("https://www.chacos.com");
  });

  it("leaves a real subdomain alone rather than mangling it into www.<subdomain>.<domain>", () => {
    expect(normalizeDomain("shop.example.com")).toBe("https://shop.example.com");
  });

  it("preserves an explicitly-given scheme", () => {
    expect(normalizeDomain("http://merrell.com")).toBe("http://www.merrell.com");
  });
});
