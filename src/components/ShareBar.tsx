import { formatShare } from "@/lib/cwv/format";
import styles from "./ShareBar.module.css";

export interface SharePart {
  label: string;
  value: number;
  color: string;
}

/**
 * A total split into parts, as a row of proportional pills - the sanctioned
 * replacement for a pie chart (bar/length comparisons read faster than
 * angle or area comparisons per Cleveland & McGill).
 */
export function ShareBar({ parts }: { parts: SharePart[] }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const visible = parts.filter((p) => p.value > 0);

  return (
    <div>
      <div
        className={styles.bar}
        role="img"
        aria-label={visible.map((p) => `${p.label} ${p.value}`).join(", ")}
      >
        {visible.map((p) => (
          <span
            key={p.label}
            className={styles.segment}
            style={{ flex: p.value, background: p.color }}
            title={`${p.label}: ${p.value} (${formatShare(p.value, total)})`}
          />
        ))}
      </div>
      <div className={styles.legend}>
        {visible.map((p) => (
          <span key={p.label} className={styles.legendItem}>
            <span className={styles.swatch} style={{ background: p.color }} aria-hidden="true" />
            {p.label}
            <span className={styles.legendValue}>
              {p.value} - {formatShare(p.value, total)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
