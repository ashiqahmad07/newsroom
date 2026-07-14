import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { StoryRow } from "../lib/types";

const COLUMNS = [
  { slug: "draft", label: "Draft", hint: "Writing" },
  { slug: "review", label: "In review", hint: "Needs approval" },
  { slug: "published", label: "Published", hint: "Live" },
] as const;

export function WorkflowBoardPage() {
  const { hasPermission } = useAuth();
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    const list = await api.listStories();
    setStories(list);
  }

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, []);

  const byStatus = useMemo(() => {
    const map = {
      draft: [] as StoryRow[],
      review: [] as StoryRow[],
      published: [] as StoryRow[],
    };
    for (const s of stories) {
      if (s.status === "draft" || s.status === "review" || s.status === "published") {
        map[s.status].push(s);
      }
    }
    return map;
  }, [stories]);

  async function move(story: StoryRow, to: string) {
    setBusyId(story.id);
    setError(null);
    try {
      if (story.status === "draft" && to === "review") {
        await api.submitStory(story.id);
      } else if (story.status === "review" && to === "published") {
        await api.publishStory(story.id);
      } else if (story.status === "published" && to === "draft") {
        await api.unpublishStory(story.id);
      } else if (story.status === "review" && to === "draft") {
        // No reject API yet — unpublish path not valid; show hint
        throw new Error("Return-to-draft from review needs reject API (note required) — open story to edit.");
      } else {
        throw new Error(`No transition ${story.status} → ${to}`);
      }
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Workflow board</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Columns mirror workflow states. Moves respect publish permissions.
          </p>
        </div>
        <Link to="/stories" className="text-sm text-blue-600 hover:underline">
          List view
        </Link>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => (
          <section
            key={col.slug}
            className="flex min-h-[420px] flex-col rounded-xl border border-zinc-200 bg-zinc-100/80"
          >
            <header className="border-b border-zinc-200 px-4 py-3">
              <h2 className="font-semibold">{col.label}</h2>
              <p className="text-xs text-zinc-500">
                {col.hint} · {byStatus[col.slug]?.length ?? 0}
              </p>
            </header>
            <ul className="flex flex-1 flex-col gap-2 p-3">
              {(byStatus[col.slug] ?? []).map((s) => (
                <li
                  key={s.id}
                  className="rounded-lg border border-zinc-200 bg-white p-3 shadow-sm"
                >
                  <Link
                    to={`/stories/${s.id}`}
                    className="font-medium hover:underline"
                  >
                    {s.headline || "Untitled"}
                  </Link>
                  <p className="mt-1 text-xs text-zinc-500">
                    {new Date(s.updatedAt).toLocaleString()}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {col.slug === "draft" && hasPermission("story.submit") && (
                      <Action
                        label="Submit"
                        disabled={busyId === s.id}
                        onClick={() => void move(s, "review")}
                      />
                    )}
                    {col.slug === "review" && hasPermission("story.publish") && (
                      <Action
                        label="Publish"
                        disabled={busyId === s.id}
                        onClick={() => void move(s, "published")}
                      />
                    )}
                    {col.slug === "published" && hasPermission("story.unpublish") && (
                      <Action
                        label="Unpublish"
                        disabled={busyId === s.id}
                        onClick={() => void move(s, "draft")}
                      />
                    )}
                  </div>
                </li>
              ))}
              {(byStatus[col.slug] ?? []).length === 0 && (
                <li className="px-2 py-8 text-center text-xs text-zinc-400">Empty</li>
              )}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}

function Action({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50 disabled:opacity-40"
    >
      {label}
    </button>
  );
}
