import { NextRequest, NextResponse } from "next/server";
import { getPageStatus } from "@/lib/dashboard/page-status";
import { buildFixRollup } from "@/lib/fixes/rollup";
import type { Strategy } from "@/lib/cwv/types";

function isStrategy(value: string | null): value is Strategy {
  return value === "mobile" || value === "desktop";
}

/**
 * On-demand detail for a single sampled page - real-user vs lab metrics
 * plus its own ranked fixes. Backs the inline list-and-detail view so
 * drilling into one page never needs a route change.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  const strategyParam = request.nextUrl.searchParams.get("strategy");

  if (!url) {
    return NextResponse.json({ error: "url query param is required" }, { status: 400 });
  }
  const strategy: Strategy = isStrategy(strategyParam) ? strategyParam : "mobile";

  const status = await getPageStatus(url, strategy);
  const rollup = buildFixRollup(status.lab ? [{ url, failedAudits: status.lab.failedAudits }] : []);

  return NextResponse.json({
    url,
    strategy,
    crux: status.crux,
    lab: status.lab,
    rollup,
  });
}
