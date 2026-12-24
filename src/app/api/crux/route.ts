import { NextRequest, NextResponse } from "next/server";
import { getGoogleApiKey } from "@/lib/google/api-key";
import { queryCrux } from "@/lib/google/crux";
import { resultStore } from "@/lib/storage/json-store";
import type { CruxResult, FormFactor } from "@/lib/cwv/types";

const NAMESPACE = "crux";
const VALID_FORM_FACTORS: FormFactor[] = ["PHONE", "DESKTOP", "TABLET", "ALL_FORM_FACTORS"];

function resultKey(target: string, formFactor: FormFactor | null): string {
  return `${formFactor ?? "ALL"}:${target}`;
}

function isFormFactor(value: unknown): value is FormFactor {
  return typeof value === "string" && VALID_FORM_FACTORS.includes(value as FormFactor);
}

export async function POST(request: NextRequest) {
  let body: { url?: unknown; origin?: unknown; formFactor?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  const url = typeof body.url === "string" ? body.url : undefined;
  const origin = typeof body.origin === "string" ? body.origin : undefined;
  const formFactor = isFormFactor(body.formFactor) ? body.formFactor : undefined;

  if (!url && !origin) {
    return NextResponse.json({ error: "Provide either url or origin" }, { status: 400 });
  }

  try {
    const apiKey = getGoogleApiKey();
    const result = await queryCrux({ url, origin, formFactor }, apiKey);
    await resultStore.set<CruxResult>(
      NAMESPACE,
      resultKey(url ?? origin!, formFactor ?? null),
      result
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error querying CrUX";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") ?? undefined;
  const origin = request.nextUrl.searchParams.get("origin") ?? undefined;
  const formFactorParam = request.nextUrl.searchParams.get("formFactor");
  const formFactor = isFormFactor(formFactorParam) ? formFactorParam : null;

  if (!url && !origin) {
    return NextResponse.json({ error: "Provide either url or origin query param" }, { status: 400 });
  }

  const saved = await resultStore.get<CruxResult>(NAMESPACE, resultKey(url ?? origin!, formFactor));
  if (!saved) {
    return NextResponse.json({ error: "No saved CrUX result for this target yet" }, { status: 404 });
  }
  return NextResponse.json(saved);
}
