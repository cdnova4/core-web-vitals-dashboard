import { NextRequest, NextResponse } from "next/server";
import { getSavedDiscovery } from "@/lib/discovery/discover";
import { TEMPLATES, type Template } from "@/lib/discovery/types";
import { gatherPageAuditSources } from "@/lib/fixes/gather";
import { buildFixRollup } from "@/lib/fixes/rollup";
import type { Strategy } from "@/lib/cwv/types";

function isTemplate(value: unknown): value is Template {
  return typeof value === "string" && TEMPLATES.includes(value as Template);
}

function isStrategy(value: unknown): value is Strategy {
  return value === "mobile" || value === "desktop";
}

export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain");
  const templateParam = request.nextUrl.searchParams.get("template");
  const strategyParam = request.nextUrl.searchParams.get("strategy") ?? "mobile";

  if (!domain) {
    return NextResponse.json({ error: "domain query param is required" }, { status: 400 });
  }
  if (!isStrategy(strategyParam)) {
    return NextResponse.json({ error: 'strategy must be "mobile" or "desktop"' }, { status: 400 });
  }
  if (templateParam && templateParam !== "site" && !isTemplate(templateParam)) {
    return NextResponse.json(
      { error: `template must be "site" or one of: ${TEMPLATES.join(", ")}` },
      { status: 400 }
    );
  }

  let discovery;
  try {
    discovery = await getSavedDiscovery(domain);
  } catch {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }
  if (!discovery) {
    return NextResponse.json(
      { error: "No saved discovery for this domain yet - run POST /api/discover first" },
      { status: 404 }
    );
  }

  const scope: Template | "site" = isTemplate(templateParam) ? templateParam : "site";
  const urls =
    scope === "site"
      ? [...new Set(TEMPLATES.flatMap((t) => discovery.templates[t].sample))]
      : discovery.templates[scope].sample;

  const sources = await gatherPageAuditSources(urls, strategyParam);
  const rollup = buildFixRollup(sources);

  return NextResponse.json({
    domain: discovery.domain,
    scope,
    strategy: strategyParam,
    pagesConsidered: urls.length,
    pagesWithAuditData: sources.length,
    rollup,
  });
}
