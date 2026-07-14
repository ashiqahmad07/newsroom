"use client";

import { useState } from "react";
import Link from "next/link";
import { fetchSearch } from "../../lib/delivery";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<
    { id: string; slug: string; headline: string; snippet: string }[]
  >([]);
  const [cursor, setCursor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function runSearch(nextCursor = "") {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSearch(q.trim(), nextCursor || undefined);
      const batch = (data.results ?? []) as typeof results;
      setResults(nextCursor ? [...results, ...batch] : batch);
      setCursor(data.cursor ?? "");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 720, margin: "0 auto", padding: "2rem" }}>
      <h1>Search</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch();
        }}
        style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search headlines and stories (Bangla supported)…"
          style={{ flex: 1, padding: "0.5rem" }}
        />
        <button type="submit" disabled={loading}>
          {loading ? "…" : "Search"}
        </button>
      </form>
      {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {results.map((r) => (
          <li key={r.id} style={{ borderTop: "1px solid #e5e7eb", padding: "1rem 0" }}>
            <Link href={`/stories/${r.slug}`} style={{ fontWeight: 600 }}>
              {r.headline}
            </Link>
            <p style={{ color: "#555", fontSize: "0.9rem", marginTop: "0.25rem" }}>
              {r.snippet}
            </p>
          </li>
        ))}
      </ul>
      {cursor && (
        <button type="button" onClick={() => void runSearch(cursor)} style={{ marginTop: "1rem" }}>
          Load more
        </button>
      )}
    </main>
  );
}
