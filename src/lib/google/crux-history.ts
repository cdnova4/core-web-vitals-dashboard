import { fetchWithRetry } from "../http";
import type { CruxHistoryPeriod, CruxHistoryResult, FormFactor } from "../cwv/types";

const CRUX_HISTORY_ENDPOINT =
  "https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord";

const MAX_COLLECTION_PERIODS = 40;

interface CruxApiDate {
  year: number;
  month: number;
  day: number;
}

interface CruxHistoryApiResponse {
  record?: {
    key: { origin?: string; formFactor?: string };
    metrics: Record<string, { percentilesTimeseries?: { p75s?: (number | string | null)[] } }>;
    collectionPeriods: { firstDate: CruxApiDate; lastDate: CruxApiDate }[];
  };
  error?: { code: number; message: string; status: string };
}

function formatDate(d: CruxApiDate): string {
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

// CrUX returns CLS as decimal strings (e.g. "0.33") in the timeseries too.
function toNumber(value: number | string | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export interface CruxHistoryQueryParams {
  origin: string;
  formFactor?: FormFactor;
}

/**
 * Queries weekly origin-level history, asking for the maximum 40 collection
 * periods. CrUX history updates weekly on Mondays, so callers should cache
 * this for about a week (handled by the route handler via the result store).
 */
export async function queryCruxHistory(
  params: CruxHistoryQueryParams,
  apiKey: string
): Promise<CruxHistoryResult> {
  const endpoint = `${CRUX_HISTORY_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;
  const body: Record<string, unknown> = {
    origin: params.origin,
    metrics: [
      "largest_contentful_paint",
      "interaction_to_next_paint",
      "cumulative_layout_shift",
      "first_contentful_paint",
      "experimental_time_to_first_byte",
    ],
    collectionPeriodCount: MAX_COLLECTION_PERIODS,
  };
  if (params.formFactor) {
    body.formFactor = params.formFactor;
  }

  const res = await fetchWithRetry(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const fetchedAt = new Date().toISOString();
  const formFactor = params.formFactor ?? null;

  if (res.status === 404) {
    return { origin: params.origin, formFactor, hasData: false, periods: [], fetchedAt };
  }

  const json = (await res.json()) as CruxHistoryApiResponse;

  if (!res.ok || json.error) {
    throw new Error(json.error?.message ?? `CrUX History API request failed (${res.status})`);
  }

  const record = json.record;
  if (!record) {
    return { origin: params.origin, formFactor, hasData: false, periods: [], fetchedAt };
  }

  const lcpSeries = record.metrics["largest_contentful_paint"]?.percentilesTimeseries?.p75s ?? [];
  const inpSeries = record.metrics["interaction_to_next_paint"]?.percentilesTimeseries?.p75s ?? [];
  const clsSeries = record.metrics["cumulative_layout_shift"]?.percentilesTimeseries?.p75s ?? [];
  const fcpSeries = record.metrics["first_contentful_paint"]?.percentilesTimeseries?.p75s ?? [];
  const ttfbSeries =
    record.metrics["experimental_time_to_first_byte"]?.percentilesTimeseries?.p75s ?? [];

  const periods: CruxHistoryPeriod[] = record.collectionPeriods.map((period, i) => ({
    firstDate: formatDate(period.firstDate),
    lastDate: formatDate(period.lastDate),
    lcpP75: toNumber(lcpSeries[i]),
    inpP75: toNumber(inpSeries[i]),
    clsP75: toNumber(clsSeries[i]),
    fcpP75: toNumber(fcpSeries[i]),
    ttfbP75: toNumber(ttfbSeries[i]),
  }));

  return { origin: params.origin, formFactor, hasData: true, periods, fetchedAt };
}
