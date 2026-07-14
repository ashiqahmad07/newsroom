import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { ContentType, StoryRow } from "../lib/types";

export function StoriesPage() {
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [types, setTypes] = useState<ContentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    Promise.all([api.listStories(), api.listContentTypes()])
      .then(([s, t]) => {
        setStories(s);
        setTypes(t);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    return stories.filter((s) => {
      if (filter !== "all" && s.status !== filter) return false;
      if (q && !s.headline.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [stories, filter, q]);

  async function createStory(contentTypeId: string) {
    try {
      const story = await api.createStory({ contentTypeId, headline: "Untitled article" });
      window.location.href = `/stories/${story.id}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create story");
    }
  }

  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Stories</h1>
          <p className="mt-1 text-sm text-zinc-600">
            {stories.length} total ·{" "}
            <Link to="/workflow" className="text-blue-600 hover:underline">
              Open workflow board
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => createStory(t.id)}
              className="rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white hover:bg-zinc-800"
            >
              New {t.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          placeholder="Filter by headline…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="review">In review</option>
          <option value="published">Published</option>
        </select>
      </div>

      <ul className="divide-y overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {filtered.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{s.headline || "Untitled"}</p>
              <p className="text-sm text-zinc-500">
                <StatusPill status={s.status} />
                <span className="ml-2">{new Date(s.updatedAt).toLocaleString()}</span>
              </p>
            </div>
            <div className="flex shrink-0 gap-3 text-sm">
              <Link className="text-emerald-700 hover:underline" to={`/stories/${s.id}/live`}>
                Live
              </Link>
              <Link className="font-medium text-blue-600 hover:underline" to={`/stories/${s.id}`}>
                Edit
              </Link>
            </div>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="px-4 py-10 text-center text-sm text-zinc-500">
            {types.length === 0
              ? "Create a content type first, then start a story."
              : "No stories match this filter."}
          </li>
        )}
      </ul>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: "bg-zinc-100 text-zinc-700",
    review: "bg-amber-100 text-amber-900",
    published: "bg-emerald-100 text-emerald-900",
  };
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium uppercase ${colors[status] ?? "bg-zinc-100"}`}
    >
      {status}
    </span>
  );
}
