"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import styles from "./AddSiteForm.module.css";

export function AddSiteForm() {
  const router = useRouter();
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const startRef = useRef(0);

  useEffect(() => {
    if (!loading) return;
    startRef.current = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [loading]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!domain.trim()) return;
    setLoading(true);
    setElapsed(0);
    setError(null);
    try {
      const res = await fetch("/api/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: domain.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Could not discover this site");
      }
      const hostname = new URL(data.origin).hostname;
      // Stay on this page instead of jumping into the (still-empty) site
      // detail page - the new card appears right here and fills in as its
      // background-seeded data (CrUX, one homepage audit) comes in.
      setDomain("");
      router.push(`/sites?justAdded=${encodeURIComponent(hostname)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.row}>
        <input
          className={styles.input}
          type="text"
          placeholder="shop.example.com"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          disabled={loading}
        />
        <button className={styles.button} type="submit" disabled={loading}>
          {loading ? `Discovering... ${elapsed}s` : "Add site"}
        </button>
      </div>
      {loading && (
        <span className={styles.loadingNote}>
          Crawling the sitemap and sampling pages by template. Its card will appear below and
          fill in with real-user data and one homepage lab audit over the next minute or so.
        </span>
      )}
      {error && <span className={styles.error}>{error}</span>}
    </form>
  );
}
