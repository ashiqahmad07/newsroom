"use client";

import { BodyRenderer } from "../blocks/BodyRenderer";
import { useLiveEntries } from "../../hooks/useLiveEntries";

export function LiveTimeline({ slug }: { slug: string }) {
  const { entries, pendingCount, error, showUpdates } = useLiveEntries(slug);

  return (
    <section style={{ marginTop: "2.5rem" }} aria-live="polite">
      <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Live updates</h2>

      {pendingCount > 0 && (
        <button
          type="button"
          onClick={showUpdates}
          style={{
            position: "sticky",
            top: 12,
            zIndex: 10,
            display: "block",
            margin: "0 auto 1rem",
            padding: "0.5rem 1rem",
            border: "none",
            borderRadius: 999,
            background: "#0f172a",
            color: "#fff",
            cursor: "pointer",
            fontSize: "0.875rem",
          }}
        >
          {pendingCount} new update{pendingCount === 1 ? "" : "s"} — tap to show
        </button>
      )}

      {error && (
        <p style={{ color: "#b91c1c", fontSize: "0.875rem" }}>
          Live feed unavailable ({error})
        </p>
      )}

      <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {entries.map((entry) => (
          <li
            key={entry.id}
            style={{
              borderTop: "1px solid #e5e7eb",
              padding: "1rem 0",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                fontSize: "0.75rem",
                color: "#6b7280",
                marginBottom: "0.5rem",
              }}
            >
              <span>#{entry.seq}</span>
              {entry.keyEvent && <span>KEY EVENT</span>}
              {entry.pinned && <span>PINNED</span>}
              {entry.publishedAt && (
                <span style={{ marginLeft: "auto" }}>
                  {new Date(entry.publishedAt).toLocaleString()}
                </span>
              )}
            </div>
            <BodyRenderer doc={entry.body} />
          </li>
        ))}
      </ol>

      {entries.length === 0 && !error && (
        <p style={{ color: "#6b7280", fontSize: "0.875rem" }}>
          Waiting for live updates…
        </p>
      )}
    </section>
  );
}
