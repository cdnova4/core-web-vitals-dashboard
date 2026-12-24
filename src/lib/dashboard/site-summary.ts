import { normalizeDomain } from "../discovery/site-config";
import { resultStore } from "../storage/json-store";
import type { CruxHistoryResult, CruxResult, LabMetrics, PageSpeedResult } from "../cwv/types";
import type { DiscoveryResult } from "../discovery/types";

export interface SiteSummary {
  domain: string; // origin, e.g. https://target.com
  hostname: string; // target.com, safe to use as a route segment
  lastDiscoveredAt: string;
  crux: CruxResult | null;
  history: CruxHistoryResult | null;
  // Lab fallback for the dashboard card - only ever the homepage, since
  // that's the one page auto-audited on site add. Lets the card show
  // *something* for a site whose origin-level CrUX has no data yet, rather
  // than "no data" across the board.
  homeLab: LabMetrics | null;
}

async function loadCruxForOrigin(origin: string): Promise<CruxResult | null> {
  return resultStore.get<CruxResult>("crux", `PHONE:${origin}`);
}

async function loadHistoryForOrigin(origin: string): Promise<CruxHistoryResult | null> {
  return resultStore.get<CruxHistoryResult>("crux-history", `PHONE:${origin}`);
}

async function loadHomeLab(discovery: DiscoveryResult): Promise<LabMetrics | null> {
  const homeUrl = discovery.templates.home.sample[0];
  if (!homeUrl) return null;
  const result = await resultStore.get<PageSpeedResult>("pagespeed", `mobile:${homeUrl}`);
  return result?.lab ?? null;
}

/**
 * Lists every site that has been discovered at least once. Reads only from
 * local storage (no live Google calls) so the dashboard's list view stays
 * fast regardless of API quota.
 */
export async function listSiteSummaries(): Promise<SiteSummary[]> {
  const discoveries = await resultStore.list<DiscoveryResult>("discovery");

  const summaries = await Promise.all(
    discoveries.map(async ({ value: discovery }) => {
      const [crux, history, homeLab] = await Promise.all([
        loadCruxForOrigin(discovery.origin),
        loadHistoryForOrigin(discovery.origin),
        loadHomeLab(discovery),
      ]);
      return {
        domain: discovery.origin,
        hostname: new URL(discovery.origin).hostname,
        lastDiscoveredAt: discovery.fetchedAt,
        crux,
        history,
        homeLab,
      };
    })
  );

  summaries.sort((a, b) => a.hostname.localeCompare(b.hostname));
  return summaries;
}

export async function getSiteSummary(domain: string): Promise<SiteSummary | null> {
  const origin = normalizeDomain(domain);
  const discoveries = await resultStore.list<DiscoveryResult>("discovery");
  const match = discoveries.find((d) => d.value.origin === origin);
  if (!match) return null;

  const [crux, history, homeLab] = await Promise.all([
    loadCruxForOrigin(origin),
    loadHistoryForOrigin(origin),
    loadHomeLab(match.value),
  ]);

  return {
    domain: origin,
    hostname: new URL(origin).hostname,
    lastDiscoveredAt: match.value.fetchedAt,
    crux,
    history,
    homeLab,
  };
}
