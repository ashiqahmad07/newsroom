import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { LiveEntry } from "../lib/types";

function plainBody(text: string): Record<string, unknown> {
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: text.trim() ? [{ type: "text", text }] : [],
      },
    ],
  };
}

function extractText(body: Record<string, unknown>): string {
  const content = body.content as Array<{ content?: Array<{ text?: string }> }> | undefined;
  if (!content?.length) return "";
  return (content[0]?.content ?? []).map((n) => n.text ?? "").join("");
}

export function LiveBlogPage() {
  const { id } = useParams<{ id: string }>();
  const [entries, setEntries] = useState<LiveEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [keyEvent, setKeyEvent] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [presence, setPresence] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [list, pres] = await Promise.all([
      api.listLiveEntries(id),
      api.livePresence(id),
    ]);
    setEntries(list);
    setPresence(pres.editors.map((e) => e.displayName));
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
    const t = setInterval(() => {
      if (!id) return;
      void api.livePresence(id).then((p) => {
        setPresence(p.editors.map((e) => e.displayName));
      });
    }, 20_000);
    return () => clearInterval(t);
  }, [id, load]);

  async function publishEntry() {
    if (!id || !draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.createLiveEntry(id, {
        body: plainBody(draft),
        keyEvent,
        pinned,
        publish: true,
      });
      setDraft("");
      setKeyEvent(false);
      setPinned(false);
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
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <Link to={`/stories/${id}`} className="text-sm text-zinc-500 hover:underline">
            ← Story editor
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">Live blog</h1>
        </div>
        {presence.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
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
      </div>

      {error && (
        <p className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mb-8 rounded border border-zinc-200 bg-white p-4 shadow-sm">
        <textarea
          className="mb-3 w-full min-h-[100px] rounded border border-zinc-300 p-3 text-sm"
          placeholder="Write a live update… (Ctrl+Enter to publish)"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void publishEntry();
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={keyEvent}
              onChange={(e) => setKeyEvent(e.target.checked)}
            />
            Key event
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            Pin
          </label>
          <button
            type="button"
            disabled={busy || !draft.trim()}
            onClick={() => void publishEntry()}
            className="ml-auto rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
          >
            Publish entry
          </button>
        </div>
      </section>

      <ol className="space-y-4">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="rounded border border-zinc-200 bg-white p-4"
          >
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              {entry.seq != null && <span>#{entry.seq}</span>}
              <span>{entry.status}</span>
              {entry.keyEvent && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                  key event
                </span>
              )}
              {entry.pinned && (
                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-900">
                  pinned
                </span>
              )}
              <span className="ml-auto">
                {entry.publishedAt
                  ? new Date(entry.publishedAt).toLocaleString()
                  : new Date(entry.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="mb-3 whitespace-pre-wrap text-sm">
              {extractText(entry.body) || "(empty)"}
            </p>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                className="rounded border px-2 py-1 hover:bg-zinc-50"
                onClick={() => void togglePin(entry)}
              >
                {entry.pinned ? "Unpin" : "Pin"}
              </button>
              <button
                type="button"
                className="rounded border px-2 py-1 hover:bg-zinc-50"
                onClick={() => void toggleKey(entry)}
              >
                {entry.keyEvent ? "Unmark key" : "Key event"}
              </button>
              <button
                type="button"
                className="rounded border border-red-200 px-2 py-1 text-red-700 hover:bg-red-50"
                onClick={() => void remove(entry)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
        {entries.length === 0 && (
          <li className="text-sm text-zinc-500">No entries yet.</li>
        )}
      </ol>
    </main>
  );
}
