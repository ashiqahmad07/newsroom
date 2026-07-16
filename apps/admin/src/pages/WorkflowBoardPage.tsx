import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useDraggable } from "@dnd-kit/core";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { StoryRow } from "../lib/types";

const COLUMNS = [
  { slug: "draft", label: "Draft", hint: "Writing" },
  { slug: "review", label: "In review", hint: "Needs approval" },
  { slug: "published", label: "Published", hint: "Live" },
] as const;

type ColumnSlug = (typeof COLUMNS)[number]["slug"];

function canDrop(
  story: StoryRow,
  to: ColumnSlug,
  has: (p: string) => boolean,
): boolean {
  const from = story.status as ColumnSlug;
  if (from === to) return false;
  if (from === "draft" && to === "review") return has("story.submit");
  if (from === "review" && to === "published") {
    if (story.sourceName) return has("story.approve.syndicated");
    return has("story.publish");
  }
  if (from === "review" && to === "draft") return has("story.edit.any");
  if (from === "published" && to === "draft") return has("story.unpublish");
  return false;
}

function dropHint(from: ColumnSlug, to: ColumnSlug): string {
  if (from === "draft" && to === "review") return "Submit for review";
  if (from === "review" && to === "published") return "Publish";
  if (from === "review" && to === "draft") return "Reject (note required)";
  if (from === "published" && to === "draft") return "Unpublish";
  return "Not allowed";
}

export function WorkflowBoardPage() {
  const { hasPermission } = useAuth();
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<StoryRow | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  async function load() {
    const list = await api.listStories();
    setStories(list);
  }

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, []);

  const byStatus = useMemo(() => {
    const map: Record<ColumnSlug, StoryRow[]> = {
      draft: [],
      review: [],
      published: [],
    };
    for (const s of stories) {
      if (s.status === "draft" || s.status === "review" || s.status === "published") {
        map[s.status].push(s);
      }
    }
    return map;
  }, [stories]);

  const activeStory = activeId ? stories.find((s) => s.id === activeId) : null;

  async function applyMove(story: StoryRow, to: ColumnSlug, note?: string) {
    setBusyId(story.id);
    setError(null);
    try {
      if (story.status === "draft" && to === "review") {
        await api.submitStory(story.id);
      } else if (story.status === "review" && to === "published") {
        if (story.sourceName) {
          await api.approveSyndicatedStory(story.id);
        } else {
          await api.publishStory(story.id);
        }
      } else if (story.status === "published" && to === "draft") {
        await api.unpublishStory(story.id);
      } else if (story.status === "review" && to === "draft") {
        if (!note?.trim()) {
          setRejectTarget(story);
          return;
        }
        await api.rejectStory(story.id, note.trim());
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

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const storyId = String(event.active.id);
    const overId = event.over?.id ? String(event.over.id) : null;
    if (!overId) return;

    const story = stories.find((s) => s.id === storyId);
    if (!story) return;

    const to = (
      overId.startsWith("col:")
        ? overId.slice(4)
        : stories.find((s) => s.id === overId)?.status
    ) as ColumnSlug | undefined;

    if (!to || !COLUMNS.some((c) => c.slug === to)) return;
    if (story.status === to) return;

    if (!canDrop(story, to, hasPermission)) {
      setError(dropHint(story.status as ColumnSlug, to));
      return;
    }

    if (story.status === "review" && to === "draft") {
      setRejectTarget(story);
      return;
    }

    void applyMove(story, to);
  }

  async function confirmReject(note: string) {
    if (!rejectTarget) return;
    const target = rejectTarget;
    setRejectTarget(null);
    await applyMove(target, "draft", note);
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Workflow board</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Drag cards between columns, or use the buttons. Reject requires a note.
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

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => (
            <Column
              key={col.slug}
              slug={col.slug}
              label={col.label}
              hint={col.hint}
              stories={byStatus[col.slug]}
              busyId={busyId}
              activeId={activeId}
              hasPermission={hasPermission}
              onMove={(story, to) => {
                if (story.status === "review" && to === "draft") {
                  setRejectTarget(story);
                  return;
                }
                void applyMove(story, to);
              }}
            />
          ))}
        </div>
        <DragOverlay>
          {activeStory ? (
            <div className="rounded-lg border border-blue-300 bg-white p-3 shadow-lg ring-2 ring-blue-200">
              <p className="font-medium">{activeStory.headline || "Untitled"}</p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {rejectTarget && (
        <RejectModal
          headline={rejectTarget.headline || "Untitled"}
          onCancel={() => setRejectTarget(null)}
          onConfirm={(note) => void confirmReject(note)}
        />
      )}
    </main>
  );
}

function Column({
  slug,
  label,
  hint,
  stories,
  busyId,
  activeId,
  hasPermission,
  onMove,
}: {
  slug: ColumnSlug;
  label: string;
  hint: string;
  stories: StoryRow[];
  busyId: string | null;
  activeId: string | null;
  hasPermission: (p: string) => boolean;
  onMove: (story: StoryRow, to: ColumnSlug) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${slug}` });

  return (
    <section
      ref={setNodeRef}
      className={`flex min-h-[420px] flex-col rounded-xl border bg-zinc-100/80 transition-colors ${
        isOver ? "border-blue-400 bg-blue-50/40" : "border-zinc-200"
      }`}
    >
      <header className="border-b border-zinc-200 px-4 py-3">
        <h2 className="font-semibold">{label}</h2>
        <p className="text-xs text-zinc-500">
          {hint} · {stories.length}
        </p>
      </header>
      <ul className="flex flex-1 flex-col gap-2 p-3">
        {stories.map((s) => (
          <StoryCard
            key={s.id}
            story={s}
            column={slug}
            disabled={busyId === s.id || activeId === s.id}
            hasPermission={hasPermission}
            onMove={onMove}
          />
        ))}
        {stories.length === 0 && (
          <li className="px-2 py-8 text-center text-xs text-zinc-400">
            Drop stories here
          </li>
        )}
      </ul>
    </section>
  );
}

function StoryCard({
  story,
  column,
  disabled,
  hasPermission,
  onMove,
}: {
  story: StoryRow;
  column: ColumnSlug;
  disabled?: boolean;
  hasPermission: (p: string) => boolean;
  onMove: (story: StoryRow, to: ColumnSlug) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: story.id,
    disabled: !!disabled,
  });
  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border border-zinc-200 bg-white p-3 shadow-sm ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 cursor-grab touch-none rounded px-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 active:cursor-grabbing"
          aria-label="Drag story"
          {...listeners}
          {...attributes}
        >
          ⋮⋮
        </button>
        <div className="min-w-0 flex-1">
          <Link
            to={`/stories/${story.id}`}
            className="font-medium hover:underline"
          >
            {story.headline || "Untitled"}
          </Link>
          <p className="mt-1 text-xs text-zinc-500">
            {new Date(story.updatedAt).toLocaleString()}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {column === "draft" && hasPermission("story.submit") && (
              <Action
                label="Submit"
                disabled={!!disabled}
                onClick={() => onMove(story, "review")}
              />
            )}
            {column === "review" &&
              (story.sourceName
                ? hasPermission("story.approve.syndicated")
                : hasPermission("story.publish")) && (
              <Action
                label={story.sourceName ? "Approve" : "Publish"}
                disabled={!!disabled}
                onClick={() => onMove(story, "published")}
              />
            )}
            {column === "review" && hasPermission("story.edit.any") && (
              <Action
                label="Reject"
                disabled={!!disabled}
                onClick={() => onMove(story, "draft")}
              />
            )}
            {column === "published" && hasPermission("story.unpublish") && (
              <Action
                label="Unpublish"
                disabled={!!disabled}
                onClick={() => onMove(story, "draft")}
              />
            )}
          </div>
        </div>
      </div>
    </li>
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

function RejectModal({
  headline,
  onCancel,
  onConfirm,
}: {
  headline: string;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSubmitting(true);
    onConfirm(note.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-xl"
      >
        <h3 className="text-lg font-semibold">Reject story</h3>
        <p className="mt-1 text-sm text-zinc-600">
          Send <span className="font-medium">{headline}</span> back to draft. A note is
          required.
        </p>
        <label className="mt-4 block text-sm font-medium text-zinc-700">
          Feedback
          <textarea
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            maxLength={500}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-500"
            placeholder="What’s missing or needs revision?"
          />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!note.trim() || submitting}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
          >
            Reject to draft
          </button>
        </div>
      </form>
    </div>
  );
}
