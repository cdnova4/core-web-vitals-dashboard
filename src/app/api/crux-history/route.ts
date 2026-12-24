import { NextRequest, NextResponse } from "next/server";
import { getGoogleApiKey } from "@/lib/google/api-key";
import { queryCruxHistory } from "@/lib/google/crux-history";
import { resultStore } from "@/lib/storage/json-store";
import type { CruxHistoryResult, FormFactor } from "@/lib/cwv/types";

const NAMESPACE = "crux-history";
const VALID_FORM_FACTORS: FormFactor[] = ["PHONE", "DESKTOP", "TABLET", "ALL_FORM_FACTORS"];
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // CrUX history updates weekly on Mondays

function resultKey(origin: string, formFactor: FormFactor | null): string {
  return `${formFactor ?? "ALL"}:${origin}`;
}

function isFormFactor(value: unknown): value is FormFactor {
  return typeof value === "string" && VALID_FORM_FACTORS.includes(value as FormFactor);
}

function isFresh(result: CruxHistoryResult): boolean {
  return Date.now() - new Date(result.fetchedAt).getTime() < CACHE_TTL_MS;
}

export async function POST(request: NextRequest) {
  let body: { origin?: unknown; formFactor?: unknown; force?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const origin = typeof body.origin === "string" ? body.origin : undefined;
  const formFactor = isFormFactor(body.formFactor) ? body.formFactor : undefined;
  const force = body.force === true;

  if (!origin) {
    return NextResponse.json({ error: "origin is required" }, { status: 400 });
  }

  const key = resultKey(origin, formFactor ?? null);

  if (!force) {
    const cached = await resultStore.get<CruxHistoryResult>(NAMESPACE, key);
    if (cached && isFresh(cached)) {
      return NextResponse.json(cached);
    }
  }

  try {
    const apiKey = getGoogleApiKey();
    const result = await queryCruxHistory({ origin, formFactor }, apiKey);
    await resultStore.set<CruxHistoryResult>(NAMESPACE, key, result);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error querying CrUX history";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.searchParams.get("origin");
  const formFactorParam = request.nextUrl.searchParams.get("formFactor");
  const formFactor = isFormFactor(formFactorParam) ? formFactorParam : null;

  if (!origin) {
    return NextResponse.json({ error: "origin query param is required" }, { status: 400 });
  }

  const saved = await resultStore.get<CruxHistoryResult>(NAMESPACE, resultKey(origin, formFactor));
  if (!saved) {
    return NextResponse.json({ error: "No saved history for this origin yet" }, { status: 404 });
  }
  return NextResponse.json(saved);
}
