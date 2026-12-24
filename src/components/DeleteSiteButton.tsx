"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./DeleteSiteButton.module.css";

const CONFIRM_WINDOW_MS = 4000;

export function DeleteSiteButton({ hostname, origin }: { hostname: string; origin: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const id = setTimeout(() => setConfirming(false), CONFIRM_WINDOW_MS);
    return () => clearTimeout(id);
  }, [confirming]);

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setDeleting(true);
    await fetch(`/api/discover?domain=${encodeURIComponent(origin)}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <button
      className={`${styles.button} ${confirming ? styles.confirming : ""}`}
      onClick={handleClick}
      disabled={deleting}
      title={confirming ? `Click again to permanently remove ${hostname}` : `Remove ${hostname}`}
    >
      {deleting ? "Removing..." : confirming ? "Confirm remove?" : "Remove"}
    </button>
  );
}
