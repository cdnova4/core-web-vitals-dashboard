import { formatMetricValue } from "@/lib/cwv/format";
import type { CruxHistoryPeriod } from "@/lib/cwv/types";
import { MetricLabel } from "./MetricLabel";
import styles from "./HistoryTable.module.css";

export function HistoryTable({ periods }: { periods: CruxHistoryPeriod[] }) {
  if (periods.length === 0) return null;

  // Most recent collection period first - that's the one people care about
  // checking first, and it matches how the charts' x-axis reads left-to-right
  // into "now".
  const rows = [...periods].reverse();

  return (
    <details className={styles.details}>
      <summary className={styles.summary}>
        View exact values by collection period ({periods.length} weeks)
      </summary>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Week of</th>
              <th>
                <MetricLabel metric="LCP" />
              </th>
              <th>
                <MetricLabel metric="INP" />
              </th>
              <th>
                <MetricLabel metric="CLS" />
              </th>
              <th>
                <MetricLabel metric="FCP" />
              </th>
              <th>
                <MetricLabel metric="TTFB" align="end" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.firstDate}>
                <td>
                  {p.firstDate} &ndash; {p.lastDate}
                </td>
                <td>{formatMetricValue("LCP", p.lcpP75)}</td>
                <td>{formatMetricValue("INP", p.inpP75)}</td>
                <td>{formatMetricValue("CLS", p.clsP75)}</td>
                <td>{formatMetricValue("FCP", p.fcpP75)}</td>
                <td>{formatMetricValue("TTFB", p.ttfbP75)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
