"use client";

import { useState } from "react";
import Link from "next/link";
import { fetchSearch } from "../../lib/delivery";
import { toBengaliNumber } from "../../lib/bn-date";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<
    { id: string; slug: string; headline: string; snippet: string }[]
  >([]);
  const [cursor, setCursor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  async function runSearch(nextCursor = "") {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    setSearched(true);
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
    <main className="search-page">
      <div className="container">
        <h1 className="search-page-title">অনুসন্ধান</h1>
        <form
          className="search-page-bar"
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch();
          }}
        >
          <input
            className="search-page-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="শিরোনাম বা খবর খুঁজুন…"
            aria-label="Search query"
          />
          <button
            className="search-page-submit"
            type="submit"
            disabled={loading}
            aria-label="Search"
          >
            {loading ? "…" : "🔍"}
          </button>
        </form>

        {error ? <p className="search-page-status">{error}</p> : null}

        {searched && !loading && results.length === 0 && !error ? (
          <p className="search-page-status">কোনো ফলাফল পাওয়া যায়নি।</p>
        ) : null}

        {results.length > 0 ? (
          <div className="search-page-meta">
            <span className="search-page-count">
              {toBengaliNumber(results.length)}টি ফলাফল
            </span>
          </div>
        ) : null}

        <div className="search-page-results">
          {results.map((r) => (
            <div key={r.id} className="search-result-card">
              <Link href={`/stories/${r.slug}`} className="search-result-title">
                {r.headline}
              </Link>
              {r.snippet ? (
                <p className="search-result-snippet">{r.snippet}</p>
              ) : null}
            </div>
          ))}
        </div>

        {cursor ? (
          <button
            type="button"
            className="search-page-submit"
            style={{ width: "auto", padding: "10px 24px", marginTop: 24 }}
            onClick={() => void runSearch(cursor)}
          >
            আরও দেখুন
          </button>
        ) : null}
      </div>
    </main>
  );
}
