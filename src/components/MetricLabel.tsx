import { formatMetricValue } from "@/lib/cwv/format";
import { METRIC_DESCRIPTION } from "@/lib/cwv/metric-descriptions";
import { METRIC_FULL_NAME } from "@/lib/cwv/metric-kind";
import { THRESHOLDS, type MetricId } from "@/lib/cwv/thresholds";
import styles from "./MetricLabel.module.css";

/**
 * Metric abbreviation with a hover/focus tooltip explaining what it is.
 * Pure CSS (no JS) so it works the same whether or not the page has
 * hydrated yet - tabIndex makes it reachable by keyboard without a click handler.
 */
export function MetricLabel({
  metric,
  className,
  align = "center",
}: {
  metric: MetricId;
  className?: string;
  /** Which edge the tooltip hangs from - "center" can clip inside a
   * horizontally-scrolling ancestor (the heatmap, the history table) when
   * the trigger sits near its edge, so callers there pass "start"/"end". */
  align?: "center" | "start" | "end";
}) {
  const alignClass =
    align === "start" ? styles.alignStart : align === "end" ? styles.alignEnd : "";
  return (
    <span className={`${styles.wrap} ${className ?? ""}`} tabIndex={0}>
      {metric}
      <span className={`${styles.tooltip} ${alignClass}`} role="tooltip">
        <strong className={styles.tooltipTitle}>{METRIC_FULL_NAME[metric]}</strong>
        <span>{METRIC_DESCRIPTION[metric]}</span>
        <span className={styles.tooltipThreshold}>
          Good: &le; {formatMetricValue(metric, THRESHOLDS[metric].good)}
        </span>
      </span>
    </span>
  );
}
