import { fetchWithRetry } from "../http";
import { rateMetric } from "../cwv/thresholds";
import type { CruxResult, FormFactor } from "../cwv/types";

const CRUX_ENDPOINT = "https://chromeuxreport.googleapis.com/v1/records:queryRecord";

interface CruxApiDate {
  year: number;
  month: number;
  day: number;
}

interface CruxApiResponse {
  record?: {
    key: { origin?: string; url?: string; formFactor?: string };
    metrics: Record<string, { percentiles?: { p75?: number | string } }>;
    collectionPeriod: { firstDate: CruxApiDate; lastDate: CruxApiDate };
  };
  error?: { code: number; message: string; status: string };
}

function formatDate(d: CruxApiDate): string {
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

// CrUX returns CLS as a decimal string (e.g. "0.33") while LCP/INP come back
// as numbers. Coerce everything so callers always get a real number.
function toNumber(value: number | string | undefined | null): number | null {
  if (value === undefined || value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export interface CruxQueryParams {
  origin?: string;
  url?: string;
  formFactor?: FormFactor;
}

/**
 * Queries real-user p75 metrics for an origin or a specific URL. A 404 from
 * CrUX means the target has no data in the dataset (low traffic, noindex,
 * etc.) - that is returned as hasData: false, not thrown as an error.
 */
export async function queryCrux(
  params: CruxQueryParams,
  apiKey: string
): Promise<CruxResult> {
  if (!params.origin && !params.url) {
    throw new Error("queryCrux requires an origin or a url");
  }

  const endpoint = `${CRUX_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;
  const body: Record<string, unknown> = {};
  if (params.url) {
    body.url = params.url;
  } else {
    body.origin = params.origin;
  }
  if (params.formFactor) {
    body.formFactor = params.formFactor;
  }

  const res = await fetchWithRetry(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const requestedTarget = params.url ?? (params.origin as string);
  const targetType = params.url ? "url" : "origin";
  const fetchedAt = new Date().toISOString();
  const formFactor = params.formFactor ?? null;

  if (res.status === 404) {
    return {
      requestedTarget,
      targetType,
      formFactor,
      hasData: false,
      collectionPeriod: null,
      metrics: null,
      fetchedAt,
    };
  }

  const json = (await res.json()) as CruxApiResponse;

  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `CrUX API request failed (${res.status})`);
  }

  const record = json.record;
  if (!record) {
    return {
      requestedTarget,
      targetType,
      formFactor,
      hasData: false,
      collectionPeriod: null,
      metrics: null,
      fetchedAt,
    };
  }

  const lcpP75 = toNumber(record.metrics["largest_contentful_paint"]?.percentiles?.p75);
  const inpP75 = toNumber(record.metrics["interaction_to_next_paint"]?.percentiles?.p75);
  const clsP75 = toNumber(record.metrics["cumulative_layout_shift"]?.percentiles?.p75);
  // CrUX returns every metric it has for a record by default (we don't
  // filter the request) - FCP and TTFB just weren't being read out before.
  const fcpP75 = toNumber(record.metrics["first_contentful_paint"]?.percentiles?.p75);
  const ttfbP75 = toNumber(record.metrics["experimental_time_to_first_byte"]?.percentiles?.p75);

  return {
    requestedTarget,
    targetType,
    formFactor,
    hasData: true,
    collectionPeriod: {
      firstDate: formatDate(record.collectionPeriod.firstDate),
      lastDate: formatDate(record.collectionPeriod.lastDate),
    },
    metrics: {
      lcp: { p75: lcpP75, rating: rateMetric("LCP", lcpP75) },
      inp: { p75: inpP75, rating: rateMetric("INP", inpP75) },
      cls: { p75: clsP75, rating: rateMetric("CLS", clsP75) },
      fcp: { p75: fcpP75, rating: rateMetric("FCP", fcpP75) },
      ttfb: { p75: ttfbP75, rating: rateMetric("TTFB", ttfbP75) },
    },
    fetchedAt,
  };
}
