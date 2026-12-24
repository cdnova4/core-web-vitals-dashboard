import { rateMetric } from "@/lib/cwv/thresholds";
import type { CruxMetrics, LabMetrics } from "@/lib/cwv/types";
import { Card, CardNote } from "./Card";
import { MetricBadge } from "./MetricBadge";
import styles from "./RealUserVsLab.module.css";

export function RealUserVsLab({
  crux,
  lab,
  title = "Real-user vs lab",
}: {
  crux: CruxMetrics | null;
  lab: LabMetrics | null;
  title?: string;
}) {
  const labResponsivenessMetric = lab?.inpMs !== null && lab?.inpMs !== undefined ? "INP" : "TBT";
  const labResponsivenessValue = lab?.inpMs ?? lab?.tbtMs ?? null;

  return (
    <Card title={title}>
      <div className={styles.columns}>
        <div>
          <div className={styles.columnLabel}>Real-user (CrUX)</div>
          {crux ? (
            <div className={styles.badgeRow}>
              <MetricBadge metric="LCP" value={crux.lcp.p75} rating={crux.lcp.rating} />
              <MetricBadge metric="INP" value={crux.inp.p75} rating={crux.inp.rating} />
              <MetricBadge metric="CLS" value={crux.cls.p75} rating={crux.cls.rating} />
            </div>
          ) : (
            <div className={styles.noData}>
              No real-user data available (often means low traffic or a noindex page,
              like a cart) - lab data is the best signal here.
            </div>
          )}
        </div>
        <div>
          <div className={styles.columnLabel}>Lab (PageSpeed Insights)</div>
          {lab ? (
            <div className={styles.badgeRow}>
              <MetricBadge metric="LCP" value={lab.lcpMs} rating={rateMetric("LCP", lab.lcpMs)} />
              <MetricBadge
                metric={labResponsivenessMetric}
                value={labResponsivenessValue}
                rating={rateMetric(labResponsivenessMetric, labResponsivenessValue)}
              />
              <MetricBadge metric="CLS" value={lab.cls} rating={rateMetric("CLS", lab.cls)} />
            </div>
          ) : (
            <div className={styles.noData}>No audit has run for this yet.</div>
          )}
        </div>
      </div>
      <CardNote>
        Real-user numbers reflect actual visitor devices and networks over the past 28 days;
        lab numbers are a single simulated run, so the two can disagree, especially for
        pages with variable network conditions or personalization.
      </CardNote>
    </Card>
  );
}
