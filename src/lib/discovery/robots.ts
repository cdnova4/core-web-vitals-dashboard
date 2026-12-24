import { fetchWithRetry } from "../http";

export interface RobotsInfo {
  sitemapUrls: string[];
  disallowedPaths: string[];
}

/**
 * Minimal robots.txt parser: collects Sitemap: directives (which apply
 * regardless of user-agent block) and Disallow: rules scoped to the
 * wildcard "*" user-agent group. Disallow matching is a simple path-prefix
 * check, not full robots.txt wildcard/$ semantics - good enough to steer
 * clear of obviously blocked sections like /checkout or /account.
 */
export function parseRobotsTxt(text: string, origin: string): RobotsInfo {
  const sitemapUrls: string[] = [];
  const disallowedPaths: string[] = [];
  let appliesToWildcard = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;

    const separatorIndex = line.indexOf(":");
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();
    if (!value) continue;

    if (key === "user-agent") {
      appliesToWildcard = value === "*";
    } else if (key === "sitemap") {
      try {
        sitemapUrls.push(new URL(value, origin).toString());
      } catch {
        // malformed Sitemap line, skip it
      }
    } else if (key === "disallow" && appliesToWildcard) {
      disallowedPaths.push(value);
    }
  }

  return { sitemapUrls, disallowedPaths };
}

export function isDisallowed(pathname: string, disallowedPaths: string[]): boolean {
  return disallowedPaths.some((rule) => rule !== "" && pathname.startsWith(rule));
}

export async function fetchRobotsInfo(origin: string, userAgent: string): Promise<RobotsInfo> {
  const robotsUrl = new URL("/robots.txt", origin).toString();
  try {
    const res = await fetchWithRetry(robotsUrl, { headers: { "User-Agent": userAgent } });
    if (!res.ok) {
      return { sitemapUrls: [], disallowedPaths: [] };
    }
    const text = await res.text();
    return parseRobotsTxt(text, origin);
  } catch {
    // No robots.txt reachable - treat as "allow all, no sitemap hints".
    return { sitemapUrls: [], disallowedPaths: [] };
  }
}
