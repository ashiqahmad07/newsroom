import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { ContentType, StoryRow } from "../lib/types";

function isSyndicated(story: StoryRow): boolean {
  return Boolean(story.sourceName);
}

export function StoriesPage() {
  const { hasPermission } = useAuth();
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [types, setTypes] = useState<ContentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const canSubmit = hasPermission("story.submit");
  const canApproveSyndicated = hasPermission("story.approve.syndicated");
  const canDelete = hasPermission("story.delete");

  async function loadStories() {
    const params =
      sourceFilter !== "all" ? { source: sourceFilter } : undefined;
    const s = await api.listStories(params);
    setStories(s);
    setSelected(new Set());
  }

  useEffect(() => {
    Promise.all([loadStories(), api.listContentTypes()])
      .then(([, t]) => setTypes(t))
      .catch((e: Error) => setError(e.message));
  }, [sourceFilter]);

  const filtered = useMemo(() => {
    return stories.filter((s) => {
      if (filter !== "all" && s.status !== filter) return false;
      if (q && !s.headline.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
  }, [stories, filter, q]);

  const syndicatedDrafts = useMemo(
    () => filtered.filter((s) => isSyndicated(s) && s.status === "draft"),
    [filtered],
  );
  const syndicatedReview = useMemo(
    () => filtered.filter((s) => isSyndicated(s) && s.status === "review"),
    [filtered],
  );

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((s) => selected.has(s.id));

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(filtered.map((s) => s.id)));
  }

  async function createStory(contentTypeId: string) {
    try {
      const story = await api.createStory({ contentTypeId, headline: "Untitled article" });
      window.location.href = `/stories/${story.id}`;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create story");
    }
  }

  function approvableSyndicatedIds(ids: string[]): string[] {
    const allowed = new Set(
      [...syndicatedDrafts, ...syndicatedReview].map((s) => s.id),
    );
    return ids.filter((id) => allowed.has(id));
  }

  async function runBulk(
    label: string,
    fn: (ids: string[]) => Promise<{
      approved?: number;
      submitted?: number;
      deleted?: number;
      failed: number;
      errors?: { id: string; error: string }[];
    }>,
    ids: string[],
  ) {
    if (!ids.length) return;
    if (!confirm(`${label} for ${ids.length} selected stories?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await fn(ids);
      const okKey = Object.keys(result).find((k) =>
        ["approved", "submitted", "deleted"].includes(k),
      );
      const ok = okKey ? (result[okKey] as number) : 0;
      let summary = `${label}: ${ok} succeeded, ${result.failed} failed.`;
      if (result.failed > 0 && result.errors?.length) {
        const detail = result.errors
          .slice(0, 3)
          .map((e) => e.error)
          .join(" · ");
        summary += ` ${detail}`;
      }
      setMessage(summary);
      await loadStories();
    } catch (e) {
      setError(e instanceof Error ? e.message : `${label} failed`);
    } finally {
      setBusy(false);
    }
  }

  async function approveAllDrafts() {
    const ids = syndicatedDrafts.map((s) => s.id);
    if (!ids.length) return;
    if (!confirm(`Approve and publish all ${ids.length} Ittefaq drafts?`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await api.approveSyndicatedBulk(ids);
      setMessage(
        `Approved ${result.approved} stories, ${result.failed} failed.`,
      );
      await loadStories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bulk approve failed");
    } finally {
      setBusy(false);
    }
  }

  async function approveOne(id: string) {
    setBusy(true);
    setError(null);
    try {
      await api.approveSyndicatedStory(id);
      setMessage("Story approved and published.");
      await loadStories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Approve failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitOne(id: string) {
    setBusy(true);
    setError(null);
    try {
      await api.submitStory(id);
      setMessage("Story submitted for admin review.");
      await loadStories();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSelected() {
    const ids = [...selected];
    if (!ids.length) return;
    void runBulk(
      "Delete",
      api.bulkDeleteStories,
      ids,
    );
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
      {message && (
        <p className="mb-4 rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </p>
      )}

      {(canSubmit || canApproveSyndicated) &&
      (syndicatedDrafts.length > 0 || syndicatedReview.length > 0) ? (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="font-medium text-amber-950">Scraped stories workflow</p>
          <p className="mt-1 text-amber-900">
            Editors edit drafts and submit for review. Only admins can approve and
            publish syndicated stories.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {canSubmit && syndicatedDrafts.length > 0 && (
              <button
                type="button"
                disabled={busy || selected.size === 0}
                onClick={() => {
                  const ids = approvableSyndicatedIds(
                    [...selected].filter((id) =>
                      syndicatedDrafts.some((s) => s.id === id),
                    ),
                  );
                  void runBulk("Submit for review", api.submitSyndicatedBulk, ids);
                }}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 hover:bg-amber-100 disabled:opacity-50"
              >
                Submit selected ({selected.size || 0})
              </button>
            )}
            {canApproveSyndicated && (
              <>
                <button
                  type="button"
                  disabled={busy || selected.size === 0}
                  onClick={() => {
                    const ids = approvableSyndicatedIds([...selected]);
                    void runBulk("Approve & publish", api.approveSyndicatedBulk, ids);
                  }}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  Approve selected ({selected.size || 0})
                </button>
                {syndicatedDrafts.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void approveAllDrafts()}
                    className="rounded-lg bg-emerald-800 px-3 py-1.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve all Ittefaq drafts ({syndicatedDrafts.length})
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : null}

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
          <option value="review">Review</option>
          <option value="published">Published</option>
        </select>
        <select
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="all">All sources</option>
          <option value="ittefaq">Ittefaq</option>
        </select>
        {canDelete && (
          <button
            type="button"
            disabled={busy || selected.size === 0}
            onClick={() => void deleteSelected()}
            className="rounded-lg bg-red-700 px-3 py-1.5 text-sm text-white hover:bg-red-600 disabled:opacity-50"
          >
            Delete selected ({selected.size})
          </button>
        )}
      </div>

      <ul className="divide-y overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <li className="flex items-center gap-3 bg-zinc-50 px-4 py-2 text-xs text-zinc-500">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAllVisible}
            aria-label="Select all visible stories"
          />
          <span className="flex-1">Select visible rows for bulk actions</span>
        </li>
        {filtered.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.has(s.id)}
                onChange={() => toggleOne(s.id)}
                aria-label={`Select ${s.headline}`}
              />
              <div className="min-w-0">
                <p className="truncate font-medium">{s.headline || "Untitled"}</p>
                <p className="text-sm text-zinc-500">
                  <StatusPill status={s.status} />
                  {isSyndicated(s) ? (
                    <span className="ml-2 rounded bg-violet-100 px-1.5 py-0.5 text-xs font-medium text-violet-800">
                      {s.sourceName}
                    </span>
                  ) : null}
                  <span className="ml-2">{new Date(s.updatedAt).toLocaleString()}</span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 text-sm">
              {isSyndicated(s) && s.status === "draft" && canSubmit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitOne(s.id)}
                  className="text-amber-800 hover:underline disabled:opacity-50"
                >
                  Submit
                </button>
              )}
              {isSyndicated(s) &&
                (s.status === "draft" || s.status === "review") &&
                canApproveSyndicated && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void approveOne(s.id)}
                    className="font-medium text-emerald-700 hover:underline disabled:opacity-50"
                  >
                    Approve
                  </button>
                )}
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
