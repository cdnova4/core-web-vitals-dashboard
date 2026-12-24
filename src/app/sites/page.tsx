import { AddSiteForm } from "@/components/AddSiteForm";
import { SitesGrid } from "@/components/SitesGrid";
import { listSiteSummaries } from "@/lib/dashboard/site-summary";
import styles from "./page.module.css";

// Reads live local storage (audit/discovery results change whenever an
// audit runs), so this must render per-request, never be statically cached.
export const dynamic = "force-dynamic";

export default async function SitesPage({
  searchParams,
}: {
  searchParams: Promise<{ justAdded?: string }>;
}) {
  const { justAdded } = await searchParams;
  const summaries = await listSiteSummaries();

  return (
    <div>
      <div className={styles.pageHeader}>
        <h1 className={styles.title}>Sites</h1>
        <p className={styles.subtitle}>
          Core Web Vitals by page template, with real-user and lab data side by side.
        </p>
        <AddSiteForm />
      </div>

      {summaries.length === 0 ? (
        <p className={styles.empty}>
          No sites yet. Add a domain above to discover its sitemap and sample pages by
          template.
        </p>
      ) : (
        <SitesGrid summaries={summaries} justAddedHostname={justAdded} />
      )}
    </div>
  );
}
