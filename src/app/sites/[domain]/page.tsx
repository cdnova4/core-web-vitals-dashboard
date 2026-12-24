import Link from "next/link";
import { Card } from "@/components/Card";
import { FixRollupList } from "@/components/FixRollupList";
import { HistoryChart } from "@/components/HistoryChart";
import { HistoryTable } from "@/components/HistoryTable";
import { MetricLabel } from "@/components/MetricLabel";
import { RealUserVsLab } from "@/components/RealUserVsLab";
import { RefreshSiteButton } from "@/components/RefreshSiteButton";
import { ShareBar } from "@/components/ShareBar";
import { SiteOverview, type PageRow, type TemplateHeat } from "@/components/SiteOverview";
import { aggregateCrux, aggregateLab } from "@/lib/dashboard/aggregate";
import { combineMetrics, getCombinedMetrics } from "@/lib/dashboard/combined-metric";
import { getSiteSummary } from "@/lib/dashboard/site-summary";
import { getPageStatuses, type PageStatus } from "@/lib/dashboard/page-status";
import { getSavedDiscovery } from "@/lib/discovery/discover";
import { TEMPLATES, type Template } from "@/lib/discovery/types";
import { gatherPageAuditSources } from "@/lib/fixes/gather";
import { buildFixRollup } from "@/lib/fixes/rollup";
import { formatRelativeTime } from "@/lib/format-time";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const TEMPLATE_COLOR: Record<Template, string> = {
  home: "var(--accent)",
  category: "#7c5cff",
  product: "#0ea394",
  cart: "#c98a00",
  other: "var(--text-muted)",
};

export default async function SiteDetailPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain } = await params;
  const [summary, discovery] = await Promise.all([
    getSiteSummary(domain),
    getSavedDiscovery(domain),
  ]);

  if (!summary || !discovery) {
    return (
      <div>
        <p className={styles.notFound}>
          No data yet for &quot;{domain}&quot;. <Link href="/sites">Go back</Link> and add it.
        </p>
      </div>
    );
  }

  const byStrategy: Record<"mobile" | "desktop", { heat: TemplateHeat[]; pages: PageRow[] }> = {
    mobile: { heat: [], pages: [] },
    desktop: { heat: [], pages: [] },
  };
  let homeLab: PageStatus["lab"] = null;

  for (const strategy of ["mobile", "desktop"] as const) {
    for (const template of TEMPLATES) {
      const sample = discovery.templates[template];
      const statuses = await getPageStatuses(sample.sample, strategy);

      if (strategy === "mobile" && template === "home" && statuses.length > 0) {
        homeLab = statuses[0].lab;
      }

      byStrategy[strategy].heat.push({
        template,
        ...combineMetrics(aggregateCrux(statuses), aggregateLab(statuses)),
      });

      for (const status of statuses) {
        byStrategy[strategy].pages.push({
          url: status.url,
          template,
          lastRefreshed: status.lab?.fetchedAt ?? status.crux?.fetchedAt ?? null,
          metrics: getCombinedMetrics(status),
        });
      }
    }
  }

  const allSampleUrls = [...new Set(TEMPLATES.flatMap((t) => discovery.templates[t].sample))];
  const sources = await gatherPageAuditSources(allSampleUrls, "mobile");
  const rollup = buildFixRollup(sources);

  const history = summary.history?.periods ?? [];
  const historySeries = {
    lcp: history.map((p) => ({ date: p.firstDate.slice(5), value: p.lcpP75 })),
    inp: history.map((p) => ({ date: p.firstDate.slice(5), value: p.inpP75 })),
    cls: history.map((p) => ({ date: p.firstDate.slice(5), value: p.clsP75 })),
    fcp: history.map((p) => ({ date: p.firstDate.slice(5), value: p.fcpP75 ?? null })),
    ttfb: history.map((p) => ({ date: p.firstDate.slice(5), value: p.ttfbP75 ?? null })),
  };

  const shareParts = TEMPLATES.map((template) => ({
    label: template,
    value: discovery.templates[template].totalFound,
    color: TEMPLATE_COLOR[template],
  }));

  return (
    <div>
      <div className={styles.breadcrumb}>
        <Link href="/sites">Sites</Link> / {summary.hostname}
      </div>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>{summary.hostname}</h1>
          <div className={styles.updated}>
            Discovered {formatRelativeTime(summary.lastDiscoveredAt)} - real-user data refreshed{" "}
            {formatRelativeTime(summary.crux?.fetchedAt)}
          </div>
        </div>
        <RefreshSiteButton origin={discovery.origin} />
      </div>

      <div className={styles.stack}>
        <RealUserVsLab
          title="Site-level: origin real-user data vs homepage lab run (mobile)"
          crux={summary.crux?.hasData ? summary.crux.metrics : null}
          lab={homeLab?.lab ?? null}
        />

        <Card title="Real-user history (mobile, weekly)">
          <div className={styles.historyGrid}>
            <div>
              <MetricLabel metric="LCP" className={styles.historyLabel} />
              <HistoryChart metric="LCP" color="var(--series-lcp)" data={historySeries.lcp} />
            </div>
            <div>
              <MetricLabel metric="INP" className={styles.historyLabel} />
              <HistoryChart metric="INP" color="var(--series-inp)" data={historySeries.inp} />
            </div>
            <div>
              <MetricLabel metric="CLS" className={styles.historyLabel} />
              <HistoryChart metric="CLS" color="var(--series-cls)" data={historySeries.cls} />
            </div>
            <div>
              <MetricLabel metric="FCP" className={styles.historyLabel} />
              <HistoryChart metric="FCP" color="var(--series-fcp)" data={historySeries.fcp} />
            </div>
            <div>
              <MetricLabel metric="TTFB" className={styles.historyLabel} />
              <HistoryChart metric="TTFB" color="var(--series-ttfb)" data={historySeries.ttfb} />
            </div>
          </div>
          <HistoryTable periods={history} />
        </Card>

        <Card title="Pages by template">
          <ShareBar parts={shareParts} />
        </Card>

        <Card title="Who needs attention">
          <SiteOverview byStrategy={byStrategy} />
        </Card>

        <FixRollupList
          title="Site-wide ranked fixes (mobile)"
          entries={rollup}
          pagesAudited={sources.length}
          pagesSampled={allSampleUrls.length}
        />
      </div>
    </div>
  );
}
