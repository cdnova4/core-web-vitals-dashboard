import { gunzipSync } from "node:zlib";
import { fetchWithRetry } from "../http";

export interface SitemapCrawlOptions {
  maxUrls: number;
  pauseMs: number;
  userAgent: string;
  // Large sites chunk sitemaps into many files; a single leaf file can hold
  // thousands of URLs of one template (e.g. just products), which would
  // drain the whole maxUrls budget before the crawl ever reaches another
  // template's files. Capping URLs taken per file forces breadth across
  // files (and therefore templates) within the same overall budget.
  maxUrlsPerFile?: number;
}

export interface SitemapUrlEntry {
  loc: string;
  sourceSitemap: string;
}

export interface SitemapCrawlResult {
  urls: SitemapUrlEntry[];
  sitemapsFetched: string[];
  failedSitemaps: string[];
  truncated: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Pulls every <loc> value out of a sitemap XML document. This is a
 * regex-based extraction rather than a full XML parser - it assumes
 * well-formed, standard sitemap markup (the overwhelmingly common case)
 * rather than handling arbitrary XML, which keeps this dependency-free.
 */
function extractLocs(xml: string): string[] {
  const matches = xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi);
  return [...matches].map((m) => decodeXmlEntities(m[1].trim())).filter(Boolean);
}

function isSitemapIndex(xml: string): boolean {
  return /<sitemapindex[\s>]/i.test(xml);
}

function sitemapFilename(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    return pathname.split("/").pop() || url;
  } catch {
    return url;
  }
}

// Some platforms (Salesforce Commerce Cloud among them) serve the sitemap
// index URL as an HTML page with a <meta http-equiv="refresh"> pointing at
// the real, versioned asset path, rather than a real HTTP redirect or the
// XML itself. fetch() follows true HTTP redirects automatically but has no
// concept of this client-side-only mechanism, so without handling it we'd
// silently "successfully" parse an HTML page and find zero <loc> entries.
function extractMetaRefreshUrl(html: string, baseUrl: string): string | null {
  const match = html.match(
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["']?[^"'>]*url=([^"'>\s]+)/i
  );
  if (!match) return null;
  try {
    return new URL(match[1], baseUrl).toString();
  } catch {
    return null;
  }
}

async function fetchSitemapXml(url: string, userAgent: string, depth = 0): Promise<string> {
  const res = await fetchWithRetry(url, {
    headers: { "User-Agent": userAgent, "Accept-Encoding": "gzip" },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch sitemap ${url}: HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  // Detect gzip by magic bytes only, not the .gz extension: fetch() already
  // transparently decompresses when the server sends Content-Encoding: gzip
  // (common for CDN-served .xml.gz sitemaps), so the buffer may already be
  // plain XML even though the URL ends in .gz.
  const isGzip = buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b;
  const xmlBuffer = isGzip ? gunzipSync(buffer) : buffer;
  const text = xmlBuffer.toString("utf-8");

  if (depth === 0 && !isGzip && /<html[\s>]/i.test(text)) {
    const redirectUrl = extractMetaRefreshUrl(text, url);
    if (redirectUrl) {
      return fetchSitemapXml(redirectUrl, userAgent, depth + 1);
    }
  }

  return text;
}

/**
 * Crawls a sitemap or sitemap index, recursing into nested sitemaps and
 * stopping once maxUrls page URLs have been collected. Each top-level
 * Sitemap: entry (robots.txt commonly lists several, e.g. one for products,
 * one for categories, one for search/keyword pages, one for store
 * locations) gets its own queue, and files are fetched round-robin, one
 * per branch per round. Without this isolation, a single branch that
 * happens to be huge (a large catalog's product sitemap, say) can drain
 * the whole budget before the crawl ever reaches another branch's
 * template entirely - round-robin guarantees every branch gets a fair
 * share regardless of its size or naming. Pauses between sitemap file
 * fetches (not between every page URL - we only ever fetch the sitemap
 * files themselves, never the pages) to be polite.
 */
export async function crawlSitemaps(
  rootSitemapUrls: string[],
  opts: SitemapCrawlOptions
): Promise<SitemapCrawlResult> {
  const branches: string[][] = rootSitemapUrls.map((url) => [url]);
  const visited = new Set<string>();
  const collected: SitemapUrlEntry[] = [];
  const failedSitemaps: string[] = [];
  let truncated = false;

  const hasRemainingWork = () => branches.some((branch) => branch.length > 0);

  outer: while (hasRemainingWork()) {
    let progressedThisRound = false;

    for (const branch of branches) {
      if (collected.length >= opts.maxUrls) {
        truncated = true;
        break outer;
      }

      let sitemapUrl: string | undefined;
      while (branch.length > 0) {
        const candidate = branch.shift()!;
        if (!visited.has(candidate)) {
          sitemapUrl = candidate;
          break;
        }
      }
      if (!sitemapUrl) continue; // this branch is empty or fully visited

      visited.add(sitemapUrl);
      progressedThisRound = true;

      let xml: string;
      try {
        xml = await fetchSitemapXml(sitemapUrl, opts.userAgent);
      } catch {
        // One bad sitemap shouldn't fail the whole discovery run, but
        // surface it so a dashboard user can see it.
        failedSitemaps.push(sitemapUrl);
        continue;
      }

      const locs = extractLocs(xml);

      if (isSitemapIndex(xml)) {
        for (const loc of locs) {
          if (!visited.has(loc)) branch.push(loc);
        }
      } else {
        const sourceSitemap = sitemapFilename(sitemapUrl);
        // The per-file cap exists to stop one huge file from draining the
        // whole budget while other branches are still waiting their turn.
        // When few or no other branches have work left, there's nothing to
        // protect - scale the limit up to the fair share of the remaining
        // budget instead, so a single-sitemap site (common on smaller
        // platforms) isn't needlessly truncated to the baseline cap.
        const activeBranches = Math.max(
          1,
          branches.filter((b) => b.length > 0).length
        );
        const remainingBudget = Math.max(0, opts.maxUrls - collected.length);
        const fairShare = Math.floor(remainingBudget / activeBranches);
        const fileLimit = Math.max(opts.maxUrlsPerFile ?? locs.length, fairShare);
        for (const loc of locs.slice(0, fileLimit)) {
          if (collected.length >= opts.maxUrls) {
            truncated = true;
            break;
          }
          collected.push({ loc, sourceSitemap });
        }
      }

      await sleep(opts.pauseMs);
    }

    if (!progressedThisRound) break;
  }

  return { urls: collected, sitemapsFetched: [...visited], failedSitemaps, truncated };
}
