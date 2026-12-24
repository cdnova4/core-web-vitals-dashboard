import { NextRequest, NextResponse } from "next/server";
import { deleteSite, discoverSite, getSavedDiscovery } from "@/lib/discovery/discover";
import { seedSite } from "@/lib/discovery/seed";

export async function POST(request: NextRequest) {
  let body: { domain?: unknown; maxUrls?: unknown; maxUrlsPerFile?: unknown; pauseMs?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (typeof body.domain !== "string" || !body.domain) {
    return NextResponse.json({ error: "domain is required" }, { status: 400 });
  }

  const maxUrls = typeof body.maxUrls === "number" && body.maxUrls > 0 ? body.maxUrls : undefined;
  const maxUrlsPerFile =
    typeof body.maxUrlsPerFile === "number" && body.maxUrlsPerFile > 0
      ? body.maxUrlsPerFile
      : undefined;
  const pauseMs = typeof body.pauseMs === "number" && body.pauseMs >= 0 ? body.pauseMs : undefined;

  try {
    const result = await discoverSite(body.domain, { maxUrls, maxUrlsPerFile, pauseMs });
    // Deliberately not awaited: the site already exists (discovery is saved)
    // the instant this responds, so anyone loading the dashboard can see it
    // immediately. Awaiting seedSite here would block the response on the
    // homepage PSI audit, which - per the concurrency findings in
    // RunAuditsButton.tsx - can itself take minutes, during which the site
    // would already be visible to a fresh page load while this request was
    // still "in progress". Running it detached avoids that mismatch. This
    // relies on the Node process staying alive after the response is sent,
    // which holds for `next dev`/`next start` but not a serverless deploy -
    // same caveat as the rest of this app's storage (see README).
    seedSite(result).catch(() => {});
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error during discovery";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain");
  if (!domain) {
    return NextResponse.json({ error: "domain query param is required" }, { status: 400 });
  }

  try {
    const saved = await getSavedDiscovery(domain);
    if (!saved) {
      return NextResponse.json({ error: "No saved discovery for this domain yet" }, { status: 404 });
    }
    return NextResponse.json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid domain";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain");
  if (!domain) {
    return NextResponse.json({ error: "domain query param is required" }, { status: 400 });
  }

  try {
    await deleteSite(domain);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid domain";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
