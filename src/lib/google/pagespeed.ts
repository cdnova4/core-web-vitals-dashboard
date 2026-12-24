import { fetchWithRetry } from "../http";
import type { FailedAudit, LabMetrics, PageSpeedResult, Strategy } from "../cwv/types";

const PSI_ENDPOINT = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

interface LighthouseAuditDetails {
  overallSavingsMs?: number;
  overallSavingsBytes?: number;
  [key: string]: unknown;
}

interface LighthouseAudit {
  id: string;
  title: string;
  description: string;
  score: number | null;
  scoreDisplayMode: string;
  numericValue?: number;
  displayValue?: string;
  details?: LighthouseAuditDetails;
}

interface LighthouseAuditRef {
  id: string;
  weight: number;
  group?: string;
}

interface PsiApiResponse {
  lighthouseResult?: {
    finalUrl?: string;
    lighthouseVersion?: string;
    audits?: Record<string, LighthouseAudit>;
    categories?: {
      performance?: {
        score: number | null;
        auditRefs: LighthouseAuditRef[];
      };
    };
  };
  error?: { code: number; message: string };
}

function numericValueOrNull(audit: LighthouseAudit | undefined): number | null {
  return typeof audit?.numericValue === "number" ? audit.numericValue : null;
}

export class PageSpeedApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "PageSpeedApiError";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// PSI returns these as HTTP 400 (a client error), not 5xx, so the generic
// fetchWithRetry (429/5xx only) never retries them. In practice a chunk of
// these are transient - Google's Lighthouse runner occasionally fails to
// load a page it can load fine moments later (site-side bot-detection
// rate limiting, a slow response that happened to exceed its own timeout,
// etc.) - so it's worth a couple of extra attempts before giving up. A URL
// that's genuinely broken (typo, real 404, dead domain) will still fail
// every attempt and be reported after this short retry budget.
function isTransientLighthouseError(message: string): boolean {
  return /FAILED_DOCUMENT_REQUEST|ERR_TIMED_OUT|ERR_CONNECTION_RESET|ERR_EMPTY_RESPONSE/i.test(
    message
  );
}

async function runPageSpeedAuditOnce(
  url: string,
  strategy: Strategy,
  apiKey: string
): Promise<PageSpeedResult> {
  const endpoint = new URL(PSI_ENDPOINT);
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", strategy);
  endpoint.searchParams.set("category", "performance");
  endpoint.searchParams.set("key", apiKey);

  const res = await fetchWithRetry(endpoint.toString());
  const body = (await res.json()) as PsiApiResponse;

  if (!res.ok || body.error) {
    const message = body.error?.message ?? `PageSpeed Insights request failed (${res.status})`;
    throw new PageSpeedApiError(message, body.error?.code ?? res.status);
  }

  const lighthouse = body.lighthouseResult;
  const audits = lighthouse?.audits ?? {};
  const auditRefs = lighthouse?.categories?.performance?.auditRefs ?? [];
  const performanceScoreRaw = lighthouse?.categories?.performance?.score ?? null;

  const lab: LabMetrics = {
    performanceScore: performanceScoreRaw === null ? null : Math.round(performanceScoreRaw * 100),
    lcpMs: numericValueOrNull(audits["largest-contentful-paint"]),
    tbtMs: numericValueOrNull(audits["total-blocking-time"]),
    inpMs: numericValueOrNull(
      audits["interaction-to-next-paint"] ?? audits["experimental-interaction-to-next-paint"]
    ),
    cls: numericValueOrNull(audits["cumulative-layout-shift"]),
    fcpMs: numericValueOrNull(audits["first-contentful-paint"]),
    ttfbMs: numericValueOrNull(audits["server-response-time"]),
    speedIndexMs: numericValueOrNull(audits["speed-index"]),
  };

  const failedAudits: FailedAudit[] = auditRefs
    .map((ref) => audits[ref.id])
    .filter(
      (audit): audit is LighthouseAudit =>
        !!audit && typeof audit.score === "number" && audit.score < 1
    )
    .map((audit) => ({
      id: audit.id,
      title: audit.title,
      description: audit.description,
      score: audit.score,
      displayValue: audit.displayValue,
      estimatedSavingsMs: audit.details?.overallSavingsMs,
      estimatedSavingsBytes: audit.details?.overallSavingsBytes,
      numericValue: audit.numericValue,
    }));

  return {
    url,
    strategy,
    fetchedAt: new Date().toISOString(),
    finalUrl: lighthouse?.finalUrl ?? null,
    lighthouseVersion: lighthouse?.lighthouseVersion ?? null,
    lab,
    failedAudits,
  };
}

const TRANSIENT_ERROR_RETRIES = 2;
const TRANSIENT_ERROR_DELAY_MS = 4000;

export async function runPageSpeedAudit(
  url: string,
  strategy: Strategy,
  apiKey: string
): Promise<PageSpeedResult> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= TRANSIENT_ERROR_RETRIES; attempt++) {
    try {
      return await runPageSpeedAuditOnce(url, strategy, apiKey);
    } catch (err) {
      lastError = err;
      const retryable = err instanceof PageSpeedApiError && isTransientLighthouseError(err.message);
      if (!retryable || attempt === TRANSIENT_ERROR_RETRIES) {
        throw err;
      }
      await sleep(TRANSIENT_ERROR_DELAY_MS * (attempt + 1));
    }
  }

  throw lastError;
}

/**
 * Runs the audit `runs` times (sequentially - PSI/Lighthouse runs are already
 * slow and this is an opt-in "more accurate" mode, not the default path) and
 * keeps the run whose LCP sits in the middle, rather than averaging fields
 * across runs - a single real Lighthouse run's failedAudits stay internally
 * consistent, which an artificial per-field average wouldn't.  A single lab
 * run can be an outlier from ordinary network/server jitter; this exists so
 * that outlier isn't mistaken for a stable number.
 */
export async function runPageSpeedAuditMedian(
  url: string,
  strategy: Strategy,
  apiKey: string,
  runs: number
): Promise<PageSpeedResult> {
  if (runs <= 1) return runPageSpeedAudit(url, strategy, apiKey);

  const results: PageSpeedResult[] = [];
  for (let i = 0; i < runs; i++) {
    results.push(await runPageSpeedAudit(url, strategy, apiKey));
  }

  const sorted = [...results].sort((a, b) => (a.lab.lcpMs ?? 0) - (b.lab.lcpMs ?? 0));
  const median = sorted[Math.floor(sorted.length / 2)];
  return { ...median, runsSampled: runs };
}
