import { resultStore } from "../storage/json-store";
import { classifyUrl } from "./classify";
import { fetchRobotsInfo, isDisallowed } from "./robots";
import { buildSamples } from "./sample";
import { getSiteConfig, normalizeDomain } from "./site-config";
import { crawlSitemaps } from "./sitemap";
import type { ClassifiedUrl, DiscoveryResult, SiteConfig } from "./types";
import { DISCOVERY_USER_AGENT } from "./user-agent";

const NAMESPACE = "discovery";
const DEFAULT_MAX_URLS = 600;
// A single leaf sitemap file can hold thousands of URLs of one template
// (e.g. all products). Capping how many we take per file, combined with
// crawl-order priority for product/category-looking paths, spreads the
// overall budget across templates instead of one file draining it all.
const DEFAULT_MAX_URLS_PER_FILE = 40;
const DEFAULT_PAUSE_MS = 300;

export interface DiscoverSiteOptions {
  maxUrls?: number;
  maxUrlsPerFile?: number;
  pauseMs?: number;
}

export async function discoverSite(
  domain: string,
  opts: DiscoverSiteOptions = {}
): Promise<DiscoveryResult> {
  const origin = normalizeDomain(domain);
  const config: SiteConfig = await getSiteConfig(origin);
  const userAgent = DISCOVERY_USER_AGENT;
  const maxUrls = opts.maxUrls ?? DEFAULT_MAX_URLS;
  const maxUrlsPerFile = opts.maxUrlsPerFile ?? DEFAULT_MAX_URLS_PER_FILE;
  const pauseMs = opts.pauseMs ?? DEFAULT_PAUSE_MS;
  const warnings: string[] = [];

  const robots = await fetchRobotsInfo(origin, userAgent);
  let sitemapRoots = robots.sitemapUrls;
  if (sitemapRoots.length === 0) {
    sitemapRoots = [new URL("/sitemap.xml", origin).toString()];
    warnings.push("No Sitemap: line in robots.txt, falling back to /sitemap.xml");
  }

  const crawl = await crawlSitemaps(sitemapRoots, { maxUrls, maxUrlsPerFile, pauseMs, userAgent });

  if (crawl.truncated) {
    warnings.push(`Sitemap crawl hit the ${maxUrls}-URL cap and stopped early`);
  }
  if (crawl.failedSitemaps.length > 0) {
    warnings.push(`${crawl.failedSitemaps.length} sitemap file(s) could not be fetched or parsed`);
  }

  const allowed: typeof crawl.urls = [];
  let disallowedCount = 0;
  for (const entry of crawl.urls) {
    let pathname: string;
    try {
      pathname = new URL(entry.loc).pathname;
    } catch {
      continue;
    }
    if (isDisallowed(pathname, robots.disallowedPaths)) {
      disallowedCount += 1;
      continue;
    }
    allowed.push(entry);
  }
  if (disallowedCount > 0) {
    warnings.push(`${disallowedCount} sitemap URL(s) skipped - disallowed by robots.txt`);
  }

  const classified: ClassifiedUrl[] = allowed.map((entry) => ({
    url: entry.loc,
    sourceSitemap: entry.sourceSitemap,
    template: classifyUrl(entry.loc, {
      sourceSitemap: entry.sourceSitemap,
      overrides: config.templatePatterns,
    }),
  }));

  const templates = buildSamples(classified, {
    homeUrl: origin + "/",
    sampleSize: config.sampleSize,
    manualUrls: config.manualUrls,
    excludedUrls: config.excludedUrls,
  });

  if (templates.cart.sample.length === 0) {
    warnings.push(
      "No cart page found - it's usually excluded from sitemaps, add one manually via /api/site-config"
    );
  }

  const result: DiscoveryResult = {
    domain: origin,
    origin,
    fetchedAt: new Date().toISOString(),
    userAgent,
    sitemapsFetched: crawl.sitemapsFetched,
    totalUrlsFound: allowed.length,
    disallowedCount,
    truncated: crawl.truncated,
    warnings,
    templates,
  };

  await resultStore.set<DiscoveryResult>(NAMESPACE, origin, result);
  return result;
}

export async function getSavedDiscovery(domain: string): Promise<DiscoveryResult | null> {
  return resultStore.get<DiscoveryResult>(NAMESPACE, normalizeDomain(domain));
}

/**
 * Removes a site and every saved result keyed off it or one of its sampled
 * URLs (CrUX, CrUX history, PageSpeed audits, site config overrides) - so
 * trashing a site doesn't leave orphaned data sitting on disk that
 * re-appears if the same domain is added again later.
 */
export async function deleteSite(domain: string): Promise<void> {
  const origin = normalizeDomain(domain);
  const discovery = await getSavedDiscovery(origin);

  const urls = discovery
    ? Object.values(discovery.templates).flatMap((t) => t.sample)
    : [];

  await Promise.all([
    resultStore.delete(NAMESPACE, origin),
    resultStore.delete("site-config", origin),
    resultStore.delete("crux", `PHONE:${origin}`),
    resultStore.delete("crux", `DESKTOP:${origin}`),
    resultStore.delete("crux-history", `PHONE:${origin}`),
    resultStore.delete("crux-history", `DESKTOP:${origin}`),
    ...urls.flatMap((url) => [
      resultStore.delete("crux", `PHONE:${url}`),
      resultStore.delete("crux", `DESKTOP:${url}`),
      resultStore.delete("pagespeed", `mobile:${url}`),
      resultStore.delete("pagespeed", `desktop:${url}`),
    ]),
  ]);
}
