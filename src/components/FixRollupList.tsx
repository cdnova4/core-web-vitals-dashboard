import type { FixRollupEntry } from "@/lib/fixes/rollup";
import { Card, CardNote } from "./Card";
import styles from "./FixRollupList.module.css";

export function FixRollupList({
  title,
  entries,
  pagesAudited,
  pagesSampled,
}: {
  title: string;
  entries: FixRollupEntry[];
  pagesAudited: number;
  pagesSampled: number;
}) {
  const showCoverageNote = pagesAudited < pagesSampled;

  return (
    <Card title={title}>
      {showCoverageNote && (
        <CardNote>
          {pagesSampled === 1
            ? "No audit has run for this page yet."
            : `Based on ${pagesAudited} of ${pagesSampled} sampled pages audited so far - run more audits for a fuller picture.`}
        </CardNote>
      )}
      {entries.length === 0 ? (
        <p className={styles.empty}>
          No failed audits found yet - run an audit for these pages to see ranked fixes.
        </p>
      ) : (
        <ol className={styles.list}>
          {entries.map((entry, i) => {
            const reachPct = Math.max(
              2,
              (100 * entry.pagesAffected) / Math.max(1, entry.totalPages)
            );
            return (
            <li key={entry.auditId} className={styles.item}>
              <details>
                <summary className={styles.summaryRow}>
                  <span className={styles.reachBar} style={{ width: `${reachPct}%` }} aria-hidden="true" />
                  <span className={styles.summaryText}>
                    <span className={styles.rank}>{i + 1}.</span>
                    {entry.summary}
                    {!entry.hasWriteUp && <span className={styles.draftTag}>no write-up</span>}
                  </span>
                  <span className={styles.metricTag}>{entry.metric}</span>
                </summary>
                {(entry.explanation || entry.howToFix || entry.ecommerceNote) && (
                  <div className={styles.body}>
                    {entry.explanation && (
                      <p>
                        <span className={styles.bodyLabel}>What&apos;s happening: </span>
                        {entry.explanation}
                      </p>
                    )}
                    {entry.howToFix && (
                      <p>
                        <span className={styles.bodyLabel}>How to fix it: </span>
                        {entry.howToFix}
                      </p>
                    )}
                    {entry.ecommerceNote && (
                      <p>
                        <span className={styles.bodyLabel}>On eCommerce sites: </span>
                        {entry.ecommerceNote}
                      </p>
                    )}
                  </div>
                )}
              </details>
            </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
