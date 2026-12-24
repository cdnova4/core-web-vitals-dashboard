import { NextRequest, NextResponse } from "next/server";
import { getSiteConfig, saveSiteConfig } from "@/lib/discovery/site-config";
import { TEMPLATES, type ManualUrl, type Template, type TemplatePatternOverrides } from "@/lib/discovery/types";

function isTemplate(value: unknown): value is Template {
  return typeof value === "string" && TEMPLATES.includes(value as Template);
}

function isManualUrl(value: unknown): value is ManualUrl {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.url === "string" && isTemplate(v.template);
}

interface SiteConfigPatchBody {
  domain?: unknown;
  sampleSize?: unknown;
  templatePatterns?: unknown;
  manualUrls?: { add?: unknown; remove?: unknown };
  excludedUrls?: { add?: unknown; remove?: unknown };
}

export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain");
  if (!domain) {
    return NextResponse.json({ error: "domain query param is required" }, { status: 400 });
  }
  try {
    const config = await getSiteConfig(domain);
    return NextResponse.json(config);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid domain";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  let body: SiteConfigPatchBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (typeof body.domain !== "string" || !body.domain) {
    return NextResponse.json({ error: "domain is required" }, { status: 400 });
  }

  let config;
  try {
    config = await getSiteConfig(body.domain);
  } catch {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }

  if (typeof body.sampleSize === "number" && body.sampleSize > 0) {
    config.sampleSize = Math.floor(body.sampleSize);
  }

  if (typeof body.templatePatterns === "object" && body.templatePatterns !== null) {
    const patterns = body.templatePatterns as TemplatePatternOverrides;
    config.templatePatterns = {
      product: Array.isArray(patterns.product) ? patterns.product : config.templatePatterns.product,
      category: Array.isArray(patterns.category) ? patterns.category : config.templatePatterns.category,
      cart: Array.isArray(patterns.cart) ? patterns.cart : config.templatePatterns.cart,
    };
  }

  const manualAdd = Array.isArray(body.manualUrls?.add) ? body.manualUrls!.add : [];
  const manualRemove = Array.isArray(body.manualUrls?.remove) ? body.manualUrls!.remove : [];
  for (const entry of manualAdd) {
    if (isManualUrl(entry) && !config.manualUrls.some((m) => m.url === entry.url)) {
      config.manualUrls.push(entry);
    }
  }
  if (manualRemove.length > 0) {
    const removeSet = new Set(manualRemove.filter((u: unknown) => typeof u === "string"));
    config.manualUrls = config.manualUrls.filter((m) => !removeSet.has(m.url));
  }

  const excludeAdd = Array.isArray(body.excludedUrls?.add) ? body.excludedUrls!.add : [];
  const excludeRemove = Array.isArray(body.excludedUrls?.remove) ? body.excludedUrls!.remove : [];
  for (const url of excludeAdd) {
    if (typeof url === "string" && !config.excludedUrls.includes(url)) {
      config.excludedUrls.push(url);
    }
  }
  if (excludeRemove.length > 0) {
    const removeSet = new Set(excludeRemove.filter((u: unknown) => typeof u === "string"));
    config.excludedUrls = config.excludedUrls.filter((u) => !removeSet.has(u));
  }

  const saved = await saveSiteConfig(config);
  return NextResponse.json(saved);
}
