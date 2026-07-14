import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { AlertRow, StoryRow } from "../lib/types";

export function DashboardPage() {
  const { me, hasPermission, primaryRole } = useAuth();
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listStories(), api.listAlerts().catch(() => [])])
      .then(([s, a]) => {
        setStories(s);
        setAlerts(Array.isArray(a) ? a : []);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const isEditor =
    hasPermission("story.publish", "story.edit.any") ||
    primaryRole === "admin" ||
    primaryRole === "editor" ||
    primaryRole === "desk_lead";

  const grouped = useMemo(() => {
    const map = {
      draft: [] as StoryRow[],
      review: [] as StoryRow[],
      published: [] as StoryRow[],
      other: [] as StoryRow[],
    };
    for (const s of stories) {
      if (s.status === "draft" || s.status === "review" || s.status === "published") {
        map[s.status].push(s);
      } else {
        map.other.push(s);
      }
    }
    return map;
  }, [stories]);

  const liveAlerts = alerts.filter((a) => a.status === "live" || a.status === "sent");
  const publishedToday = stories.filter((s) => {
    if (s.status !== "published") return false;
    const d = new Date(s.updatedAt);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  }).length;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8">
        <p className="text-sm text-zinc-500">
          {primaryRole ? `Role: ${primaryRole}` : "Staff"} ·{" "}
          {me?.user.displayName ?? me?.user.email}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          {isEditor ? "What needs attention" : "My work"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-600">
          Role-aware home from the newsroom panel UX spec — queues first, zero hunting.
        </p>
      </header>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      {/* Live strip */}
      <section className="mb-8 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
            Live alerts
          </p>
          <p className="mt-1 text-2xl font-semibold text-amber-950">{liveAlerts.length}</p>
          <Link to="/alerts" className="mt-2 inline-block text-sm text-amber-900 underline">
            Open alerts
          </Link>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            In review
          </p>
          <p className="mt-1 text-2xl font-semibold text-emerald-950">
            {grouped.review.length}
          </p>
          <Link to="/workflow" className="mt-2 inline-block text-sm text-emerald-900 underline">
            Workflow board
          </Link>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Published today
          </p>
          <p className="mt-1 text-2xl font-semibold">{publishedToday}</p>
          <Link to="/stories" className="mt-2 inline-block text-sm text-zinc-700 underline">
            All stories
          </Link>
        </div>
      </section>

      {isEditor ? (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Approval queue</h2>
            <Link to="/workflow" className="text-sm text-blue-600 hover:underline">
              Kanban view →
            </Link>
          </div>
          <StoryList
            stories={grouped.review}
            empty="Nothing awaiting review."
            badge="review"
          />
          <h2 className="mb-3 mt-8 text-lg font-semibold">Recent drafts</h2>
          <StoryList stories={grouped.draft.slice(0, 8)} empty="No drafts." badge="draft" />
        </section>
      ) : (
        <section className="space-y-8">
          <div>
            <h2 className="mb-3 text-lg font-semibold">My drafts</h2>
            <StoryList stories={grouped.draft} empty="No drafts yet." badge="draft" />
          </div>
          <div>
            <h2 className="mb-3 text-lg font-semibold">Awaiting review</h2>
            <StoryList stories={grouped.review} empty="Nothing in review." badge="review" />
          </div>
          <div>
            <h2 className="mb-3 text-lg font-semibold">Published</h2>
            <StoryList
              stories={grouped.published.slice(0, 10)}
              empty="No published stories."
              badge="published"
            />
          </div>
        </section>
      )}

      <section className="mt-10 rounded-xl border border-dashed border-zinc-300 bg-white/60 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Analytics slot
        </p>
        <p className="mt-1 text-sm text-zinc-600">
          Placeholder for Chartbeat / Parse.ly embed (spec §9) — first-party metrics later.
        </p>
      </section>
    </main>
  );
}

function StoryList({
  stories,
  empty,
  badge,
}: {
  stories: StoryRow[];
  empty: string;
  badge: string;
}) {
  if (stories.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white px-4 py-8 text-center text-sm text-zinc-500">
        {empty}
      </div>
    );
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl border border-zinc-200 bg-white">
      {stories.map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{s.headline || "Untitled"}</p>
            <p className="text-xs text-zinc-500">
              <span className="mr-2 inline-block rounded bg-zinc-100 px-1.5 py-0.5 uppercase">
                {badge}
              </span>
              {new Date(s.updatedAt).toLocaleString()}
            </p>
          </div>
          <Link
            to={`/stories/${s.id}`}
            className="shrink-0 text-sm font-medium text-blue-600 hover:underline"
          >
            Open
          </Link>
        </li>
      ))}
    </ul>
  );
}
