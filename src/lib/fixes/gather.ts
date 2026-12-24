import { resultStore } from "../storage/json-store";
import type { PageSpeedResult, Strategy } from "../cwv/types";
import type { PageAuditSource } from "./rollup";

const NAMESPACE = "pagespeed";

/**
 * Loads the saved PageSpeed Insights result for each URL (if one exists -
 * a page that hasn't been audited yet simply contributes nothing to the
 * rollup rather than erroring) and shapes it for buildFixRollup.
 */
export async function gatherPageAuditSources(
  urls: string[],
  strategy: Strategy
): Promise<PageAuditSource[]> {
  const sources: PageAuditSource[] = [];
  for (const url of urls) {
    const saved = await resultStore.get<PageSpeedResult>(NAMESPACE, `${strategy}:${url}`);
    if (saved) {
      sources.push({ url, failedAudits: saved.failedAudits });
    }
  }
  return sources;
}
