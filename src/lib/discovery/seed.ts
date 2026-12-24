import { getGoogleApiKey } from "../google/api-key";
import { queryCrux } from "../google/crux";
import { queryCruxHistory } from "../google/crux-history";
import { runPageSpeedAudit } from "../google/pagespeed";
import { resultStore } from "../storage/json-store";
import type { CruxResult, CruxHistoryResult, PageSpeedResult } from "../cwv/types";
import type { DiscoveryResult } from "./types";

// CrUX isn't rate-limited the way PSI is (no observed per-key queuing), so a
// small concurrency here is safe and just saves wall time across the sampled
// URLs - this is unrelated to PSI's own, much stricter, effective
// one-at-a-time throughput (see RunAuditsButton.tsx).
const CRUX_SEED_CONCURRENCY = 5;

async function seedCruxForUrl(url: string, apiKey: string): Promise<void> {
  try {
    const result = await queryCrux({ url, formFactor: "PHONE" }, apiKey);
    await resultStore.set<CruxResult>("crux", `PHONE:${url}`, result);
  } catch {
    // A single page's CrUX gap (low traffic, API hiccup) shouldn't block the
    // rest of seeding - the dashboard already treats missing CrUX as a
    // normal state, not an error.
  }
}

async function mapWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let index = 0;
  async function next(): Promise<void> {
    const current = index++;
    if (current >= items.length) return;
    await worker(items[current]);
    await next();
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}

/**
 * Best-effort initial population for a newly-discovered site: real-user data
 * (origin snapshot + history + every sampled URL) plus a single lab audit for
 * the homepage, so the dashboard shows something immediately instead of
 * requiring a manual "Refresh" or "Run audits" click first. Deeper/repeat
 * audits stay a manual action (including the 3x median mode) - this only
 * ever runs once, right after discovery, and only for mobile.
 */
export async function seedSite(discovery: DiscoveryResult): Promise<void> {
  const apiKey = getGoogleApiKey();
  const origin = discovery.origin;
  const allUrls = Object.values(discovery.templates).flatMap((t) => t.sample);
  const homeUrl = discovery.templates.home.sample[0];

  const originCrux = queryCrux({ origin, formFactor: "PHONE" }, apiKey)
    .then((result) => resultStore.set<CruxResult>("crux", `PHONE:${origin}`, result))
    .catch(() => {});

  const originHistory = queryCruxHistory({ origin, formFactor: "PHONE" }, apiKey)
    .then((result) => resultStore.set<CruxHistoryResult>("crux-history", `PHONE:${origin}`, result))
    .catch(() => {});

  const perUrlCrux = mapWithConcurrency(allUrls, CRUX_SEED_CONCURRENCY, (url) =>
    seedCruxForUrl(url, apiKey)
  );

  const homeAudit = homeUrl
    ? runPageSpeedAudit(homeUrl, "mobile", apiKey)
        .then((result) => resultStore.set<PageSpeedResult>("pagespeed", `mobile:${homeUrl}`, result))
        .catch(() => {})
    : Promise.resolve();

  await Promise.all([originCrux, originHistory, perUrlCrux, homeAudit]);
}
