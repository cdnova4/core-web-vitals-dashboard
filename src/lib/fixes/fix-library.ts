import fixesData from "./fixes.json";

export interface FixEntry {
  title: string;
  metric: "LCP" | "INP" | "CLS" | "TBT";
  explanation: string;
  howToFix: string;
  ecommerceNote: string;
  needsReview: boolean;
}

const fixes: Record<string, FixEntry> = fixesData as Record<string, FixEntry>;

export function getFixEntry(auditId: string): FixEntry | null {
  return fixes[auditId] ?? null;
}

// Lighthouse's own metric-score audits (the numbers already shown directly
// as lab metrics elsewhere). They show up in the failed-audits list because
// their score can be below 1, but there's nothing to "fix" about the audit
// itself beyond fixing whatever diagnostic/opportunity audits are slowing
// that metric down - so they're excluded from the fix rollup.
export const METRIC_AUDIT_IDS = new Set([
  "first-contentful-paint",
  "largest-contentful-paint",
  "speed-index",
  "total-blocking-time",
  "cumulative-layout-shift",
  "interactive",
  "interaction-to-next-paint",
  "experimental-interaction-to-next-paint",
  "first-meaningful-paint",
  "max-potential-fid",
]);
