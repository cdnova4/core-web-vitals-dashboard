import { THRESHOLDS, type MetricId } from "@/lib/cwv/thresholds";
import styles from "./Bullet.module.css";

/**
 * Few's bullet graph, the sanctioned replacement for a gauge/dial: a slim
 * bar against qualitative background zones, with a tick at the target. Our
 * metrics are all lower-is-better, so the "good" zone is the narrow one
 * nearest zero and "poor" is the wide outer zone - the opposite layout from
 * a revenue-style bullet graph, where higher is better.
 */
export function Bullet({ metric, value }: { metric: MetricId; value: number | null }) {
  const { good, poor } = THRESHOLDS[metric];
  const max = poor * 1.4;
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;

  return (
    <div
      className={styles.track}
      role="img"
      aria-label={`${metric}: ${value === null ? "no data" : value} against a good target of ${good}`}
    >
      <span className={`${styles.zone} ${styles.zoneGood}`} style={{ width: pct(good) }} />
      <span className={`${styles.zone} ${styles.zoneFair}`} style={{ width: `${(100 * (poor - good)) / max}%` }} />
      <span className={`${styles.zone} ${styles.zonePoor}`} style={{ width: `${(100 * (max - poor)) / max}%` }} />
      {value !== null && <span className={styles.value} style={{ width: pct(value) }} />}
      <span className={styles.target} style={{ left: pct(good) }} />
    </div>
  );
}
