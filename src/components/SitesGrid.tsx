"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { SiteSummary } from "@/lib/dashboard/site-summary";
import { SiteCard } from "./SiteCard";
import styles from "@/app/sites/page.module.css";

const POLL_INTERVAL_MS = 4000;
// Matches the rough ceiling of a single PSI run per the concurrency findings
// in RunAuditsButton.tsx - past this, seeding has either finished or failed,
// and polling further wouldn't help.
const MAX_POLL_MS = 120000;

function hasRealData(summary: SiteSummary | undefined): boolean {
  return Boolean(summary?.crux?.hasData) || Boolean(summary?.homeLab);
}

/**
 * Renders the site card grid and, when a site was just added
 * (justAddedHostname), polls via router.refresh() until its background-seeded
 * CrUX/lab data shows up - so "Add site" can stay on this page and show the
 * new card filling in, instead of navigating straight to an empty detail page.
 */
export function SitesGrid({
  summaries,
  justAddedHostname,
}: {
  summaries: SiteSummary[];
  justAddedHostname?: string;
}) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);

  const pendingSummary = summaries.find((s) => s.hostname === justAddedHostname);
  const stillWaiting = !!justAddedHostname && !hasRealData(pendingSummary) && !timedOut;

  useEffect(() => {
    if (!justAddedHostname) return;
    const id = setTimeout(() => setTimedOut(true), MAX_POLL_MS);
    return () => clearTimeout(id);
  }, [justAddedHostname]);

  useEffect(() => {
    if (!stillWaiting) return;
    const id = setTimeout(() => router.refresh(), POLL_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [stillWaiting, router, summaries]);

  return (
    <div className={styles.grid}>
      {summaries.map((summary) => (
        <SiteCard
          key={summary.domain}
          summary={summary}
          isNew={summary.hostname === justAddedHostname}
          isPending={summary.hostname === justAddedHostname && stillWaiting}
        />
      ))}
    </div>
  );
}
