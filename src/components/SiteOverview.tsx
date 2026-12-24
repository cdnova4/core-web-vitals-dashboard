"use client";

import { useEffect, useState } from "react";
import { formatMetricValue } from "@/lib/cwv/format";
import { combineMetrics, type CombinedMetrics } from "@/lib/dashboard/combined-metric";
import type { CruxResult, PageSpeedResult, Strategy } from "@/lib/cwv/types";
import type { Template } from "@/lib/discovery/types";
import type { FixRollupEntry } from "@/lib/fixes/rollup";
import { Card, CardNote } from "./Card";
import { FixRollupList } from "./FixRollupList";
import { MetricBadge } from "./MetricBadge";
import { MetricLabel } from "./MetricLabel";
import { RealUserVsLab } from "./RealUserVsLab";
import { RunAuditsButton } from "./RunAuditsButton";
import styles from "./SiteOverview.module.css";

const CORE_METRICS = ["LCP", "INP", "CLS"] as const;
const SECONDARY_METRICS = ["FCP", "TTFB", "SI"] as const;
const HEATMAP_METRICS = [...CORE_METRICS, ...SECONDARY_METRICS] as const;
const TEMPLATES: Template[] = ["home", "category", "product", "cart", "other"];

const CELL_CLASS: Record<string, string> = {
  good: styles.cellGood,
  "needs-improvement": styles.cellNeedsImprovement,
  poor: styles.cellPoor,
};

const TEXT_CLASS: Record<string, string> = {
  good: styles.textGood,
  "needs-improvement": styles.textNeedsImprovement,
  poor: styles.textPoor,
};

export interface TemplateHeat extends CombinedMetrics {
  template: Template;
}

export interface PageRow {
  url: string;
  template: Template;
  lastRefreshed: string | null;
  metrics: CombinedMetrics;
}

interface PageDetailResponse {
  url: string;
  strategy: Strategy;
  crux: CruxResult | null;
  lab: PageSpeedResult | null;
  rollup: FixRollupEntry[];
}

export function SiteOverview({
  byStrategy,
  defaultStrategy = "mobile",
}: {
  byStrategy: Record<Strategy, { heat: TemplateHeat[]; pages: PageRow[] }>;
  defaultStrategy?: Strategy;
}) {
  const [strategy, setStrategy] = useState<Strategy>(defaultStrategy);
  const [filterTemplate, setFilterTemplate] = useState<Template | "all">("all");
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [detail, setDetail] = useState<PageDetailResponse | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const { heat, pages } = byStrategy[strategy];

  const filteredPages =
    filterTemplate === "all" ? pages : pages.filter((p) => p.template === filterTemplate);

  // Loading is derived, not a separately-set flag: it's true whenever the
  // last-fetched detail doesn't match the current selection yet.
  const loading =
    selectedUrl !== null && (detail?.url !== selectedUrl || detail?.strategy !== strategy);

  useEffect(() => {
    if (!selectedUrl) return;
    let cancelled = false;
    fetch(`/api/page-detail?url=${encodeURIComponent(selectedUrl)}&strategy=${strategy}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // refreshKey isn't read, just bumped to force a re-fetch after running
    // an audit for the currently selected page.
  }, [selectedUrl, strategy, refreshKey]);

  // Switching strategy keeps the same page selected (if it still exists in
  // the new strategy's page list) rather than clearing it, so toggling
  // mobile/desktop on a page you're already looking at just refetches it.
  function handleStrategyChange(next: Strategy) {
    setStrategy(next);
  }

  const selectedPage = pages.find((p) => p.url === selectedUrl) ?? null;

  return (
    <div>
      <div className={styles.strategyRow}>
        <span className={styles.strategyLabel}>Showing</span>
        <div className={styles.strategyToggle}>
          <button
            className={`${styles.strategyButton} ${strategy === "mobile" ? styles.strategyActive : ""}`}
            onClick={() => handleStrategyChange("mobile")}
          >
            Mobile
          </button>
          <button
            className={`${styles.strategyButton} ${strategy === "desktop" ? styles.strategyActive : ""}`}
            onClick={() => handleStrategyChange("desktop")}
          >
            Desktop
          </button>
        </div>
        <span className={styles.strategyNote}>
          The heatmap, list, and audit button below all follow this - CrUX, lab
          results, and sample-check are kept separately per strategy.
        </span>
      </div>

      <div className={styles.heatmapWrap}>
        <div className={styles.heatmap} role="table" aria-label="Rating by template and metric">
          <div className={styles.cornerCell} />
          <div className={styles.groupHeader} style={{ gridColumn: "span 3" }}>
            Core Web Vitals
          </div>
          <div className={styles.groupHeader} style={{ gridColumn: "span 3" }}>
            Other metrics
          </div>
          <div className={styles.cornerCell} />
          {HEATMAP_METRICS.map((m, i) => (
            <MetricLabel
              key={m}
              metric={m}
              className={styles.colHeader}
              align={i === HEATMAP_METRICS.length - 1 ? "end" : "center"}
            />
          ))}
          {heat.map((row) => (
            <RowCells
              key={row.template}
              row={row}
              active={filterTemplate === row.template}
              onClick={() =>
                setFilterTemplate((cur) => (cur === row.template ? "all" : row.template))
              }
            />
          ))}
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.filterRow}>
          <button
            className={`${styles.filterChip} ${filterTemplate === "all" ? styles.filterChipActive : ""}`}
            onClick={() => setFilterTemplate("all")}
          >
            All templates
          </button>
          {TEMPLATES.map((t) => (
            <button
              key={t}
              className={`${styles.filterChip} ${filterTemplate === t ? styles.filterChipActive : ""}`}
              onClick={() => setFilterTemplate((cur) => (cur === t ? "all" : t))}
            >
              {t}
            </button>
          ))}
        </div>
        <span className={styles.resultCount}>{filteredPages.length} pages</span>
      </div>

      <div className={styles.bulkAuditButton}>
        <RunAuditsButton
          urls={filteredPages.map((p) => p.url)}
          strategy={strategy}
          label={
            filterTemplate === "all"
              ? `Run ${strategy} audits for all templates (${filteredPages.length})`
              : `Run ${strategy} audits for ${filterTemplate} (${filteredPages.length})`
          }
          onComplete={() => setRefreshKey((k) => k + 1)}
        />
      </div>

      <div className={styles.explorer}>
        <div className={`${styles.listPane} ${selectedUrl ? styles.detailOpenMobile : ""}`}>
          {filteredPages.map((page) => {
            const path = page.url.replace(/^https?:\/\/[^/]+/, "") || "/";
            return (
              <button
                key={page.url}
                className={`${styles.row} ${selectedUrl === page.url ? styles.rowActive : ""}`}
                onClick={() => setSelectedUrl(page.url)}
              >
                <div className={styles.rowTop}>
                  <span className={styles.rowPath} title={page.url}>
                    {path}
                  </span>
                  <span className={styles.rowTemplate}>{page.template}</span>
                </div>
                <div className={styles.rowMetrics}>
                  {CORE_METRICS.map((m, i) => {
                    const metric = page.metrics[m];
                    const textClass = metric.rating ? TEXT_CLASS[metric.rating] : undefined;
                    return (
                      <span key={m} className={`${styles.rowMetric} ${textClass ?? ""}`}>
                        <MetricLabel
                          metric={m}
                          className={styles.rowMetricLabel}
                          align={i === 0 ? "start" : "center"}
                        />{" "}
                        {formatMetricValue(m, metric.value)}
                      </span>
                    );
                  })}
                </div>
              </button>
            );
          })}
          {filteredPages.length === 0 && (
            <div className={styles.detailEmpty}>No pages for this template yet.</div>
          )}
        </div>

        <div className={styles.detailPane}>
          {!selectedUrl || !selectedPage ? (
            <div className={styles.detailEmpty}>Select a page from the list to see its detail.</div>
          ) : (
            <PageDetail
              page={selectedPage}
              strategy={strategy}
              onBack={() => setSelectedUrl(null)}
              loading={loading}
              detail={detail}
              onAuditComplete={() => setRefreshKey((k) => k + 1)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function RowCells({
  row,
  active,
  onClick,
}: {
  row: TemplateHeat;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <>
      <button
        className={`${styles.rowButton} ${active ? styles.rowButtonActive : ""}`}
        onClick={onClick}
      >
        {row.template}
      </button>
      {HEATMAP_METRICS.map((m) => {
        const metric = row[m];
        const cellClass = metric.rating ? CELL_CLASS[metric.rating] : styles.cellGood;
        return (
          <div key={m} className={`${styles.cell} ${cellClass}`}>
            {metric.value === null ? (
              <span className={styles.cellNoData}>No data</span>
            ) : (
              formatMetricValue(m, metric.value)
            )}
          </div>
        );
      })}
    </>
  );
}

function PageDetail({
  page,
  strategy,
  onBack,
  loading,
  detail,
  onAuditComplete,
}: {
  page: PageRow;
  strategy: Strategy;
  onBack: () => void;
  loading: boolean;
  detail: PageDetailResponse | null;
  onAuditComplete: () => void;
}) {
  return (
    <div>
      <button className={styles.backButton} onClick={onBack}>
        &larr; Back to list
      </button>
      <div className={styles.detailHeader}>
        <div className={styles.detailUrl}>{page.url}</div>
        <div className={styles.detailMeta}>
          Template: {page.template} - Strategy: {strategy}
        </div>
        <div className={styles.detailAuditButton}>
          <RunAuditsButton
            urls={[page.url]}
            strategy={strategy}
            label={`Run ${strategy} audit for this page`}
            onComplete={onAuditComplete}
          />
        </div>
      </div>

      {loading || !detail ? (
        <div className={styles.detailEmpty}>Loading...</div>
      ) : (
        <div className={styles.detailStack}>
          <RealUserVsLab
            crux={detail.crux?.hasData ? detail.crux.metrics : null}
            lab={detail.lab?.lab ?? null}
          />
          {(detail.crux?.hasData || detail.lab) &&
            (() => {
              const combined = combineMetrics(
                detail.crux?.hasData ? detail.crux.metrics : null,
                detail.lab?.lab
              );
              return (
                <Card title="Other metrics Google tracks (not official Core Web Vitals)">
                  <div className={styles.badgeRow}>
                    {SECONDARY_METRICS.map((m) => (
                      <MetricBadge
                        key={m}
                        metric={m}
                        value={combined[m].value}
                        rating={combined[m].rating}
                      />
                    ))}
                  </div>
                  <CardNote>
                    FCP and TTFB use real-user data when available, same as the Core Web Vitals
                    above; Speed Index is lab-only - Chrome has no real-user equivalent for it.
                    All three are diagnostic metrics Google publishes alongside the Core Web
                    Vitals, but LCP, INP, and CLS are what Search actually scores.
                  </CardNote>
                </Card>
              );
            })()}
          <FixRollupList
            title="Fixes for this page"
            entries={detail.rollup}
            pagesAudited={detail.lab ? 1 : 0}
            pagesSampled={1}
          />
        </div>
      )}
    </div>
  );
}
