import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { StoryBodyEditor } from "../components/StoryBodyEditor";
import { api } from "../lib/api";
import type { LiveEntry } from "../lib/types";

const EMPTY_DOC: Record<string, unknown> = { type: "doc", content: [] };

function extractText(body: Record<string, unknown>): string {
  const walk = (nodes: unknown[]): string => {
    const parts: string[] = [];
    for (const raw of nodes) {
      if (!raw || typeof raw !== "object") continue;
      const n = raw as { text?: string; content?: unknown[] };
      if (n.text) parts.push(n.text);
      if (n.content) parts.push(walk(n.content));
    }
    return parts.join(" ");
  };
  const content = body.content;
  if (!Array.isArray(content)) return "";
  return walk(content).trim();
}

function isEmptyDoc(doc: Record<string, unknown>): boolean {
  return !extractText(doc);
}

export function LiveBlogPage() {
  const { id } = useParams<{ id: string }>();
  const [entries, setEntries] = useState<LiveEntry[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown>>(EMPTY_DOC);
  const [keyEvent, setKeyEvent] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [presence, setPresence] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState<Record<string, unknown>>(EMPTY_DOC);
  const [liveEnded, setLiveEnded] = useState(false);
  const [headline, setHeadline] = useState("");
  const [seo, setSeo] = useState<Record<string, unknown>>({});

  const load = useCallback(async () => {
    if (!id) return;
    const [list, pres, story] = await Promise.all([
      api.listLiveEntries(id),
      api.livePresence(id),
      api.getStory(id),
    ]);
    setEntries(list);
    setPresence(pres.editors.map((e) => e.displayName));
    setHeadline(story.story.headline);
    setSeo(story.story.seo ?? {});
    setLiveEnded(story.story.seo?.liveEnded === true);
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
    const t = setInterval(() => {
      void load().catch(() => undefined);
    }, 8_000);
    return () => clearInterval(t);
  }, [load]);

  const drafts = useMemo(
    () => entries.filter((e) => e.status === "draft"),
    [entries],
  );
  const published = useMemo(
    () => entries.filter((e) => e.status !== "draft"),
    [entries],
  );

  async function toggleLiveEnded() {
    if (!id) return;
    const next = !liveEnded;
    const nextSeo = { ...seo, liveEnded: next };
    setBusy(true);
    setError(null);
    try {
      await api.autosaveStory(id, { seo: nextSeo });
      setSeo(nextSeo);
      setLiveEnded(next);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveEntry(publish: boolean) {
    if (!id || isEmptyDoc(draft) || liveEnded) return;
    setBusy(true);
    setError(null);
    try {
      await api.createLiveEntry(id, {
        body: draft,
        keyEvent,
        pinned,
        publish,
      });
      setDraft(EMPTY_DOC);
      setKeyEvent(false);
      setPinned(false);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function publishDraft(entry: LiveEntry) {
    if (!id) return;
    setBusy(true);
    try {
      await api.updateLiveEntry(id, entry.id, { status: "published" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!id || !editingId) return;
    setBusy(true);
    try {
      await api.updateLiveEntry(id, editingId, { body: editBody });
      setEditingId(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(entry: LiveEntry) {
    if (!id) return;
    await api.updateLiveEntry(id, entry.id, { pinned: !entry.pinned });
    await load();
  }

  async function toggleKey(entry: LiveEntry) {
    if (!id) return;
    await api.updateLiveEntry(id, entry.id, { keyEvent: !entry.keyEvent });
    await load();
  }

  async function remove(entry: LiveEntry) {
    if (!id) return;
    if (!confirm("Delete this entry?")) return;
    await api.deleteLiveEntry(id, entry.id);
    await load();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to={`/stories/${id}`} className="text-sm text-zinc-500 hover:underline">
            ← Story editor
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">Live blog</h1>
          <p className="mt-1 text-sm text-zinc-600">{headline || "Untitled"}</p>
          <p className="mt-1 text-xs text-zinc-500">
            Auto-refreshes every 8s · TipTap composer · draft then publish
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {presence.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2 text-xs">
              {presence.map((name) => (
                <span
                  key={name}
                  className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-800"
                >
                  {name}
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void toggleLiveEnded()}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40 ${
              liveEnded
                ? "border-zinc-300 bg-zinc-100 text-zinc-700"
                : "border-red-300 text-red-700 hover:bg-red-50"
            }`}
          >
            {liveEnded ? "Resume live" : "End live blog"}
          </button>
        </div>
      </div>

      {liveEnded && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Live blog ended — saved on the story. New entries blocked until you resume.
        </p>
      )}

      {error && (
        <p className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mb-8 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold text-zinc-700">New entry</h2>
        <StoryBodyEditor value={draft} onChange={setDraft} />
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={keyEvent}
              onChange={(e) => setKeyEvent(e.target.checked)}
              disabled={liveEnded}
            />
            Key event
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              disabled={liveEnded}
            />
            Pin
          </label>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              disabled={busy || isEmptyDoc(draft) || liveEnded}
              onClick={() => void saveEntry(false)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-40"
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={busy || isEmptyDoc(draft) || liveEnded}
              onClick={() => void saveEntry(true)}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
            >
              Publish
            </button>
          </div>
        </div>
      </section>

      {drafts.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Drafts ({drafts.length})
          </h2>
          <ol className="space-y-3">
            {drafts.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                editing={editingId === entry.id}
                editBody={editBody}
                busy={busy}
                onEdit={() => {
                  setEditingId(entry.id);
                  setEditBody(entry.body);
                }}
                onCancelEdit={() => setEditingId(null)}
                onChangeEdit={setEditBody}
                onSaveEdit={() => void saveEdit()}
                onPublish={() => void publishDraft(entry)}
                onPin={() => void togglePin(entry)}
                onKey={() => void toggleKey(entry)}
                onDelete={() => void remove(entry)}
              />
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Timeline ({published.length})
        </h2>
        <ol className="space-y-4">
          {published.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              editing={editingId === entry.id}
              editBody={editBody}
              busy={busy}
              onEdit={() => {
                setEditingId(entry.id);
                setEditBody(entry.body);
              }}
              onCancelEdit={() => setEditingId(null)}
              onChangeEdit={setEditBody}
              onSaveEdit={() => void saveEdit()}
              onPin={() => void togglePin(entry)}
              onKey={() => void toggleKey(entry)}
              onDelete={() => void remove(entry)}
            />
          ))}
          {published.length === 0 && (
            <li className="text-sm text-zinc-500">No published entries yet.</li>
          )}
        </ol>
      </section>
    </main>
  );
}

function EntryCard({
  entry,
  editing,
  editBody,
  busy,
  onEdit,
  onCancelEdit,
  onChangeEdit,
  onSaveEdit,
  onPublish,
  onPin,
  onKey,
  onDelete,
}: {
  entry: LiveEntry;
  editing: boolean;
  editBody: Record<string, unknown>;
  busy: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  onChangeEdit: (doc: Record<string, unknown>) => void;
  onSaveEdit: () => void;
  onPublish?: () => void;
  onPin: () => void;
  onKey: () => void;
  onDelete: () => void;
}) {
  return (
    <li className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        {entry.seq != null && <span>#{entry.seq}</span>}
        <span
          className={`rounded px-1.5 py-0.5 ${
            entry.status === "draft"
              ? "bg-zinc-100 text-zinc-700"
              : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {entry.status}
        </span>
        {entry.keyEvent && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
            key event
          </span>
        )}
        {entry.pinned && (
          <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">pinned</span>
        )}
        <span className="ml-auto">
          {entry.publishedAt
            ? new Date(entry.publishedAt).toLocaleString()
            : new Date(entry.createdAt).toLocaleString()}
        </span>
      </div>

      {editing ? (
        <div className="mb-3 space-y-2">
          <StoryBodyEditor value={editBody} onChange={onChangeEdit} />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onSaveEdit}
              className="rounded bg-zinc-900 px-3 py-1.5 text-xs text-white disabled:opacity-40"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded border px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="mb-3 whitespace-pre-wrap text-sm">
          {extractText(entry.body) || "(empty)"}
        </p>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-2 text-xs">
          {onPublish && entry.status === "draft" && (
            <button
              type="button"
              className="rounded border border-zinc-900 bg-zinc-900 px-2 py-1 text-white"
              onClick={onPublish}
            >
              Publish
            </button>
          )}
          <button type="button" className="rounded border px-2 py-1 hover:bg-zinc-50" onClick={onEdit}>
            Edit
          </button>
          <button type="button" className="rounded border px-2 py-1 hover:bg-zinc-50" onClick={onPin}>
            {entry.pinned ? "Unpin" : "Pin"}
          </button>
          <button type="button" className="rounded border px-2 py-1 hover:bg-zinc-50" onClick={onKey}>
            {entry.keyEvent ? "Unmark key" : "Key event"}
          </button>
          <button
            type="button"
            className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
