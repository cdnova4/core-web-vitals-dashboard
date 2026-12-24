import { resultStore } from "../storage/json-store";
import type { SiteConfig } from "./types";

const NAMESPACE = "site-config";
export const DEFAULT_SAMPLE_SIZE = 8;

// Bare apex domains (e.g. "merrell.com") frequently aren't the origin CrUX
// actually has traffic data for - real-user traffic often lives under
// "www.<domain>", and CrUX treats apex and www as different origins
// entirely. A bare domain (no subdomain already) gets "www." added; a host
// that already has a subdomain (www or otherwise, e.g. "shop.example.com")
// is left alone since prepending would just mangle it.
function withWww(hostname: string): string {
  if (hostname.startsWith("www.")) return hostname;
  const labelCount = hostname.split(".").length;
  return labelCount === 2 ? `www.${hostname}` : hostname;
}

export function normalizeDomain(domain: string): string {
  const withScheme = /^https?:\/\//i.test(domain) ? domain : `https://${domain}`;
  const url = new URL(withScheme);
  url.hostname = withWww(url.hostname);
  return url.origin;
}

function defaultSiteConfig(domain: string): SiteConfig {
  return {
    domain: normalizeDomain(domain),
    sampleSize: DEFAULT_SAMPLE_SIZE,
    templatePatterns: {},
    manualUrls: [],
    excludedUrls: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function getSiteConfig(domain: string): Promise<SiteConfig> {
  const key = normalizeDomain(domain);
  const saved = await resultStore.get<SiteConfig>(NAMESPACE, key);
  return saved ?? defaultSiteConfig(key);
}

export async function saveSiteConfig(config: SiteConfig): Promise<SiteConfig> {
  const key = normalizeDomain(config.domain);
  const toSave: SiteConfig = { ...config, domain: key, updatedAt: new Date().toISOString() };
  await resultStore.set(NAMESPACE, key, toSave);
  return toSave;
}
