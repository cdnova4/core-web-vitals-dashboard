import type { FailedAudit } from "../cwv/types";
import { getFixEntry, METRIC_AUDIT_IDS } from "./fix-library";

export interface PageAuditSource {
  url: string;
  failedAudits: FailedAudit[];
}

export interface FixRollupEntry {
  auditId: string;
  title: string;
  metric: string;
  explanation: string;
  howToFix: string;
  ecommerceNote: string;
  needsReview: boolean;
  hasWriteUp: boolean;
  pagesAffected: number;
  totalPages: number;
  avgEstimatedSavingsMs: number | null;
  avgEstimatedSavingsBytes: number | null;
  score: number;
  summary: string;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function buildSummary(
  title: string,
  avgMs: number | null,
  pagesAffected: number,
  totalPages: number,
  hasWriteUp: boolean
): string {
  // At a single page, "on 1 of 1 pages" is trivially true and reads as
  // filler - the pages-affected framing only earns its keep once there's
  // more than one page to compare across.
  const base =
    totalPages === 1
      ? avgMs !== null && avgMs > 0
        ? `${title} adds about ${(avgMs / 1000).toFixed(1)}s.`
        : `${title}.`
      : (() => {
          const scope = `${pagesAffected} of ${totalPages} pages`;
          return avgMs !== null && avgMs > 0
            ? `${title} adds about ${(avgMs / 1000).toFixed(1)}s on ${scope}.`
            : `${title} appears on ${scope}.`;
        })();
  return hasWriteUp ? base : `${base} No write-up yet for this audit.`;
}

/**
 * Merges failed audits across any set of pages (a single template's sample,
 * or every sampled page across a whole site - the caller decides scope by
 * what it passes in) and ranks them by pages affected times estimated
 * savings, so the fix with the broadest, most impactful reach sorts first.
 */
export function buildFixRollup(pages: PageAuditSource[]): FixRollupEntry[] {
  const totalPages = pages.length;

  interface Bucket {
    pageUrls: Set<string>;
    savingsMs: number[];
    savingsBytes: number[];
    lighthouseTitle: string;
  }

  const byAudit = new Map<string, Bucket>();

  for (const page of pages) {
    for (const audit of page.failedAudits) {
      if (METRIC_AUDIT_IDS.has(audit.id)) continue;

      const bucket = byAudit.get(audit.id) ?? {
        pageUrls: new Set<string>(),
        savingsMs: [],
        savingsBytes: [],
        lighthouseTitle: audit.title,
      };
      bucket.pageUrls.add(page.url);
      if (typeof audit.estimatedSavingsMs === "number") {
        bucket.savingsMs.push(audit.estimatedSavingsMs);
      }
      if (typeof audit.estimatedSavingsBytes === "number") {
        bucket.savingsBytes.push(audit.estimatedSavingsBytes);
      }
      byAudit.set(audit.id, bucket);
    }
  }

  const entries: FixRollupEntry[] = [];
  for (const [auditId, bucket] of byAudit) {
    const fix = getFixEntry(auditId);
    const pagesAffected = bucket.pageUrls.size;
    const avgEstimatedSavingsMs = average(bucket.savingsMs);
    const avgEstimatedSavingsBytes = average(bucket.savingsBytes);
    const title = fix?.title ?? bucket.lighthouseTitle;

    entries.push({
      auditId,
      title,
      metric: fix?.metric ?? "Overall",
      explanation: fix?.explanation ?? "",
      howToFix: fix?.howToFix ?? "",
      ecommerceNote: fix?.ecommerceNote ?? "",
      needsReview: fix?.needsReview ?? true,
      hasWriteUp: fix !== null,
      pagesAffected,
      totalPages,
      avgEstimatedSavingsMs,
      avgEstimatedSavingsBytes,
      score: pagesAffected * (avgEstimatedSavingsMs ?? 0),
      summary: buildSummary(title, avgEstimatedSavingsMs, pagesAffected, totalPages, fix !== null),
    });
  }

  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.pagesAffected !== a.pagesAffected) return b.pagesAffected - a.pagesAffected;
    // Lighthouse sometimes reports 0ms time savings for an audit while
    // still reporting large byte savings (its own judgment that the bytes
    // aren't on this trace's critical path) - break ties on byte savings
    // so a multi-megabyte issue doesn't rank the same as a trivial one.
    return (b.avgEstimatedSavingsBytes ?? 0) - (a.avgEstimatedSavingsBytes ?? 0);
  });

  return entries;
}
