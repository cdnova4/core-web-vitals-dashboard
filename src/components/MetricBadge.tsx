import type { MetricId, Rating } from "@/lib/cwv/thresholds";
import { formatMetricValue, formatRatingLabel } from "@/lib/cwv/format";
import { Bullet } from "./Bullet";
import { MetricLabel } from "./MetricLabel";
import styles from "./MetricBadge.module.css";

const STATUS_CLASS: Record<string, string> = {
  good: styles.statusGood,
  "needs-improvement": styles.statusNeedsImprovement,
  poor: styles.statusPoor,
};

const DOT_CLASS: Record<string, string> = {
  good: styles.dotGood,
  "needs-improvement": styles.dotNeedsImprovement,
  poor: styles.dotPoor,
};

export function MetricBadge({
  metric,
  value,
  rating,
}: {
  metric: MetricId;
  value: number | null;
  rating: Rating | null;
}) {
  const statusClass = rating ? STATUS_CLASS[rating] : styles.statusNoData;
  const dotClass = rating ? DOT_CLASS[rating] : undefined;
  return (
    <div className={styles.tile}>
      <MetricLabel metric={metric} className={styles.label} />
      <span className={styles.value}>{formatMetricValue(metric, value)}</span>
      <span className={`${styles.statusRow} ${statusClass}`}>
        {dotClass && <span className={`${styles.dot} ${dotClass}`} aria-hidden="true" />}
        {formatRatingLabel(rating)}
      </span>
      <Bullet metric={metric} value={value} />
    </div>
  );
}
