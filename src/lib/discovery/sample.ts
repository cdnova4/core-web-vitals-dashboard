import { TEMPLATES, type ClassifiedUrl, type ManualUrl, type Template, type TemplateSample } from "./types";

export interface BuildSamplesOptions {
  homeUrl: string;
  sampleSize: number;
  manualUrls: ManualUrl[];
  excludedUrls: string[];
}

/**
 * Turns the full set of classified URLs into a bounded per-template sample.
 * The homepage and any manually-added URLs (e.g. the cart, which is rarely
 * in a sitemap) always make the sample; the rest is filled from discovered
 * URLs up to sampleSize. Explicitly excluded URLs never appear.
 */
export function buildSamples(
  classified: ClassifiedUrl[],
  opts: BuildSamplesOptions
): Record<Template, TemplateSample> {
  const excluded = new Set(opts.excludedUrls);

  const discoveredByTemplate: Record<Template, string[]> = {
    home: [],
    category: [],
    product: [],
    cart: [],
    other: [],
  };
  for (const entry of classified) {
    if (excluded.has(entry.url)) continue;
    discoveredByTemplate[entry.template].push(entry.url);
  }

  if (!discoveredByTemplate.home.includes(opts.homeUrl) && !excluded.has(opts.homeUrl)) {
    discoveredByTemplate.home.unshift(opts.homeUrl);
  }

  const manualByTemplate: Record<Template, string[]> = {
    home: [],
    category: [],
    product: [],
    cart: [],
    other: [],
  };
  for (const manual of opts.manualUrls) {
    if (excluded.has(manual.url)) continue;
    manualByTemplate[manual.template].push(manual.url);
  }

  const result = {} as Record<Template, TemplateSample>;
  for (const template of TEMPLATES) {
    const discovered = discoveredByTemplate[template];
    const manual = manualByTemplate[template];
    const priority = template === "home" ? [opts.homeUrl, ...manual] : manual;

    const totalFound = new Set([...discovered, ...manual]).size;

    const ordered = [...priority, ...discovered.filter((url) => !priority.includes(url))];
    const sample = [...new Set(ordered)].slice(0, opts.sampleSize);

    result[template] = { template, totalFound, sample };
  }

  return result;
}
