"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./RunAuditsButton.module.css";

export function RefreshSiteButton({ origin }: { origin: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    await Promise.all([
      fetch("/api/crux", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin, formFactor: "PHONE" }),
      }),
      fetch("/api/crux-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin, formFactor: "PHONE" }),
      }),
    ]);
    setLoading(false);
    router.refresh();
  }

  return (
    <button className={styles.button} onClick={handleClick} disabled={loading}>
      {loading ? "Refreshing..." : "Refresh real-user data"}
    </button>
  );
}
