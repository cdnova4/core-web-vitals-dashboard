import { NextRequest, NextResponse } from "next/server";
import { getGoogleApiKey } from "@/lib/google/api-key";
import { runPageSpeedAuditMedian, PageSpeedApiError } from "@/lib/google/pagespeed";
import { resultStore } from "@/lib/storage/json-store";
import type { PageSpeedResult, Strategy } from "@/lib/cwv/types";

const NAMESPACE = "pagespeed";
const MAX_RUNS = 5;

function resultKey(url: string, strategy: Strategy): string {
  return `${strategy}:${url}`;
}

function isStrategy(value: unknown): value is Strategy {
  return value === "mobile" || value === "desktop";
}

export async function POST(request: NextRequest) {
  let body: { url?: unknown; strategy?: unknown; runs?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const { url, strategy, runs } = body;
  if (typeof url !== "string" || !url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }
  if (!isStrategy(strategy)) {
    return NextResponse.json({ error: 'strategy must be "mobile" or "desktop"' }, { status: 400 });
  }
  const runCount = typeof runs === "number" ? Math.min(Math.max(Math.round(runs), 1), MAX_RUNS) : 1;

  try {
    const apiKey = getGoogleApiKey();
    const result = await runPageSpeedAuditMedian(url, strategy, apiKey, runCount);
    await resultStore.set<PageSpeedResult>(NAMESPACE, resultKey(url, strategy), result);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof PageSpeedApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status >= 400 ? err.status : 502 });
    }
    const message = err instanceof Error ? err.message : "Unknown error running audit";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  const strategy = request.nextUrl.searchParams.get("strategy");

  if (!url || !isStrategy(strategy)) {
    return NextResponse.json(
      { error: "url and strategy (mobile|desktop) query params are required" },
      { status: 400 }
    );
  }

  const saved = await resultStore.get<PageSpeedResult>(NAMESPACE, resultKey(url, strategy));
  if (!saved) {
    return NextResponse.json({ error: "No saved audit for this url and strategy yet" }, { status: 404 });
  }
  return NextResponse.json(saved);
}
