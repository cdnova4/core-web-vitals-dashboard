"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatMetricValue, formatRatingLabel } from "@/lib/cwv/format";
import { formatRelativeTime } from "@/lib/format-time";
import { combineMetrics } from "@/lib/dashboard/combined-metric";
import type { SiteSummary } from "@/lib/dashboard/site-summary";
import { Bullet } from "./Bullet";
import { DeleteSiteButton } from "./DeleteSiteButton";
import styles from "./SiteCard.module.css";

const METRICS = [
  { key: "lcp" as const, label: "LCP" },
  { key: "inp" as const, label: "INP" },
  { key: "cls" as const, label: "CLS" },
];

const STATUS_CLASS: Record<string, string> = {
  good: styles.statusGood,
  "needs-improvement": styles.statusNeedsImprovement,
  poor: styles.statusPoor,
};

export function SiteCard({
  summary,
  isNew = false,
  isPending = false,
}: {
  summary: SiteSummary;
  /** Just added this page load - plays a one-shot appear animation. */
  isNew?: boolean;
  /** Background seeding (CrUX + homepage audit) hasn't produced data yet. */
  isPending?: boolean;
}) {
  const router = useRouter();
  // Real-user origin data first; if CrUX has nothing yet, fall back to the
  // homepage's lab audit (the one page auto-audited on add) rather than
  // showing "no data" across the board.
  const combined = combineMetrics(summary.crux?.hasData ? summary.crux.metrics : null, summary.homeLab);
  const href = `/sites/${summary.hostname}`;

  return (
    <div
      className={`${styles.card} ${isNew ? styles.cardAppear : ""} ${isPending ? styles.cardPending : ""}`}
      role="link"
      tabIndex={0}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(href);
      }}
    >
      <div className={styles.header}>
        <Link href={href} className={styles.hostname} onClick={(e) => e.stopPropagation()}>
          {summary.hostname}
        </Link>
        <span className={styles.updated}>
          {isPending
            ? "fetching real-user data & running first audit..."
            : `discovered ${formatRelativeTime(summary.lastDiscoveredAt)}`}
        </span>
        <DeleteSiteButton hostname={summary.hostname} origin={summary.domain} />
      </div>
      <div className={styles.metricsRow}>
        {isPending
          ? METRICS.map(({ key, label }) => (
              <div key={key} className={styles.tile}>
                <span className={styles.label}>{label}</span>
                <span className={styles.skeletonValue} />
                <span className={styles.skeletonStatus} />
              </div>
            ))
          : METRICS.map(({ key, label }) => {
              const metricId = key.toUpperCase() as "LCP" | "INP" | "CLS";
              const metric = combined[metricId];
              const statusClass = metric.rating ? STATUS_CLASS[metric.rating] : styles.statusNoData;
              return (
                <div key={key} className={styles.tile}>
                  <span className={styles.label}>{label}</span>
                  <span className={`${styles.value} ${statusClass}`}>
                    {formatMetricValue(metricId, metric.value)}
                  </span>
                  <span className={`${styles.status} ${statusClass}`}>
                    {formatRatingLabel(metric.rating)}
                  </span>
                  {metric.source === "lab" && <span className={styles.sourceTag}>homepage lab</span>}
                  <Bullet metric={metricId} value={metric.value} />
                </div>
              );
            })}
      </div>
    </div>
  );
}
