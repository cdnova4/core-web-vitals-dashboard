import type { Template, TemplatePatternOverrides } from "./types";

type PatternTemplate = "cart" | "product" | "category";

const DEFAULT_PATTERNS: Record<PatternTemplate, RegExp[]> = {
  // Checked before product/category since "add to cart" style paths can
  // otherwise collide with product patterns.
  cart: [/\/(cart|basket|bag|checkout)(\/|$)/i],
  product: [/\/(p|products?|item|dp|ip|pd)\/[^/]+/i, /-\/a-\d+/i],
  category: [/\/(category|categories|collections?|c|shop|catalog|browse)\//i],
};

const PATTERN_ORDER: PatternTemplate[] = ["cart", "product", "category"];

function compilePatterns(overrides?: TemplatePatternOverrides): Record<PatternTemplate, RegExp[]> {
  const compiled = { cart: [], product: [], category: [] } as Record<PatternTemplate, RegExp[]>;
  for (const key of PATTERN_ORDER) {
    const custom = (overrides?.[key] ?? [])
      .map((source) => {
        try {
          return new RegExp(source, "i");
        } catch {
          return null;
        }
      })
      .filter((r): r is RegExp => r !== null);
    // Custom patterns win: checked first.
    compiled[key] = [...custom, ...DEFAULT_PATTERNS[key]];
  }
  return compiled;
}

export interface ClassifyOptions {
  sourceSitemap?: string | null;
  overrides?: TemplatePatternOverrides;
}

export function classifyUrl(url: string, opts: ClassifyOptions = {}): Template {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return "other";
  }

  if (pathname === "" || pathname === "/") {
    return "home";
  }

  const patterns = compilePatterns(opts.overrides);
  for (const key of PATTERN_ORDER) {
    if (patterns[key].some((regex) => regex.test(pathname))) {
      return key;
    }
  }

  if (opts.sourceSitemap) {
    const name = opts.sourceSitemap.toLowerCase();
    if (/product/.test(name)) return "product";
    if (/categor|collection/.test(name)) return "category";
  }

  return "other";
}
