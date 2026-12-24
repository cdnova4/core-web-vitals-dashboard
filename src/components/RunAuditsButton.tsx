"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Strategy } from "@/lib/cwv/types";
import styles from "./RunAuditsButton.module.css";

// PageSpeed Insights runs a full Lighthouse pass against the live page on
// Google's own servers. Measured directly (concurrent requests to PSI from
// this same API key, timed): Google's backend does NOT run them in true
// parallel - one request lands in the normal 30-60s window while the other(s)
// queue behind it for several more minutes, regardless of client-side
// concurrency. A generic concurrent-fetch test against an unrelated host
// confirmed this isn't our own fetch/connection-pooling - it's PSI's backend
// serializing work per API key. So raising this past ~2 buys little and may
// make the queuing worse; total wall time for a batch is closer to
// (page count) x 30-90s than (page count / CONCURRENCY) x 30-60s.
const CONCURRENCY = 2;

// Each audited URL makes one CrUX call and one PageSpeed Insights call, both
// against your Google Cloud project's own daily quota. Quota limits vary by
// project and change over time, so this deliberately doesn't claim a number -
// it just flags that a big batch is worth being aware of before you click.
const QUOTA_WARNING_THRESHOLD = 15;

// A single Lighthouse run can land as an outlier from ordinary network/server
// jitter. 3 is enough to pick a median that isn't one freak run, without
// tripling quota/time cost for every audit by default.
const MEDIAN_RUNS = 3;

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>,
  onProgress: () => void
): Promise<void> {
  let index = 0;
  async function next(): Promise<void> {
    const current = index++;
    if (current >= items.length) return;
    await worker(items[current]);
    onProgress();
    await next();
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => next()));
}

export function RunAuditsButton({
  urls,
  strategy,
  label = "Run audits",
  onComplete,
}: {
  urls: string[];
  strategy: Strategy;
  label?: string;
  onComplete?: () => void;
}) {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [median, setMedian] = useState(false);
  const startRef = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [running]);

  async function handleClick() {
    setRunning(true);
    setCompleted(0);
    setElapsed(0);
    setErrors([]);
    startRef.current = Date.now();

    const formFactor = strategy === "mobile" ? "PHONE" : "DESKTOP";
    const failures: string[] = [];

    await runWithConcurrency(
      urls,
      CONCURRENCY,
      async (url) => {
        try {
          await fetch("/api/crux", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url, formFactor }),
          });
        } catch {
          // CrUX gaps are expected (low-traffic pages) - don't block the audit on this.
        }
        const auditRes = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, strategy, runs: median ? MEDIAN_RUNS : 1 }),
        });
        if (!auditRes.ok) {
          const data = await auditRes.json().catch(() => ({}));
          failures.push(`${url}: ${data.error ?? "audit failed"}`);
        }
      },
      () => setCompleted((c) => c + 1)
    );

    setErrors(failures);
    setRunning(false);
    router.refresh();
    onComplete?.();
  }

  const percent = urls.length === 0 ? 0 : Math.round((completed / urls.length) * 100);

  return (
    <div className={styles.wrapper}>
      <button className={styles.button} onClick={handleClick} disabled={running || urls.length === 0}>
        {running ? `Running ${completed}/${urls.length}...` : label}
      </button>
      {!running && (
        <label className={styles.medianToggle}>
          <input type="checkbox" checked={median} onChange={(e) => setMedian(e.target.checked)} />
          Run each page {MEDIAN_RUNS}x and use the median (more reliable, ~{MEDIAN_RUNS}x slower - a
          single lab run can be an outlier)
        </label>
      )}
      {!running && urls.length > QUOTA_WARNING_THRESHOLD && (
        <span className={styles.quotaNote}>
          This will make {urls.length + urls.length * (median ? MEDIAN_RUNS : 1)} API calls (
          {urls.length} CrUX + {urls.length * (median ? MEDIAN_RUNS : 1)} PageSpeed Insights) against
          your Google Cloud project&apos;s daily quota.
        </span>
      )}
      {running && (
        <>
          <div className={styles.progressTrack}>
            <div className={styles.progressFill} style={{ width: `${percent}%` }} />
          </div>
          <span className={styles.progressLabel}>
            {completed} of {urls.length} pages audited - {elapsed}s elapsed - each page takes
            30-90s on Google&apos;s side{median ? ` x${MEDIAN_RUNS} runs` : ""} and Google doesn&apos;t
            run them fully in parallel, so this scales with page count more than with concurrency
          </span>
        </>
      )}
      {errors.length > 0 && (
        <ul className={styles.errorList}>
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
