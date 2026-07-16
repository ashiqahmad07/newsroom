import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../lib/api";
import type { StoryNoteRow } from "../lib/types";

type Props = {
  storyId: string;
};

export function InternalNotesRail({ storyId }: Props) {
  const [notes, setNotes] = useState<StoryNoteRow[]>([]);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api.listStoryNotes(storyId);
    setNotes(list);
  }, [storyId]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  const roots = useMemo(
    () => notes.filter((n) => !n.parentId),
    [notes],
  );
  const repliesByParent = useMemo(() => {
    const map = new Map<string, StoryNoteRow[]>();
    for (const n of notes) {
      if (!n.parentId) continue;
      const list = map.get(n.parentId) ?? [];
      list.push(n);
      map.set(n.parentId, list);
    }
    return map;
  }, [notes]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.createStoryNote(storyId, body.trim(), replyTo ?? undefined);
      setBody("");
      setReplyTo(null);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(noteId: string) {
    if (!confirm("Delete this note?")) return;
    setBusy(true);
    try {
      await api.deleteStoryNote(storyId, noteId);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-500">
        Internal only — not published, not Coral comments.
      </p>
      {error && <p className="text-xs text-red-600">{error}</p>}

      <ul className="max-h-56 space-y-3 overflow-y-auto">
        {roots.map((note) => (
          <li key={note.id} className="rounded-lg border border-zinc-100 bg-zinc-50 p-2.5">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-zinc-800">{note.authorName}</span>
              <span className="text-[10px] text-zinc-400">
                {new Date(note.createdAt).toLocaleString()}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-sm text-zinc-700">{note.body}</p>
            <div className="mt-1.5 flex gap-2 text-[11px]">
              <button
                type="button"
                className="text-blue-600 hover:underline"
                onClick={() => setReplyTo(note.id)}
              >
                Reply
              </button>
              <button
                type="button"
                className="text-red-600 hover:underline"
                disabled={busy}
                onClick={() => void onDelete(note.id)}
              >
                Delete
              </button>
            </div>
            {(repliesByParent.get(note.id) ?? []).map((reply) => (
              <div
                key={reply.id}
                className="mt-2 ml-3 border-l-2 border-zinc-200 pl-2"
              >
                <div className="mb-0.5 flex justify-between gap-2">
                  <span className="text-[11px] font-medium">{reply.authorName}</span>
                  <span className="text-[10px] text-zinc-400">
                    {new Date(reply.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-xs text-zinc-600">
                  {reply.body}
                </p>
                <button
                  type="button"
                  className="mt-1 text-[11px] text-red-600 hover:underline"
                  disabled={busy}
                  onClick={() => void onDelete(reply.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </li>
        ))}
        {roots.length === 0 && (
          <li className="text-xs text-zinc-400">No notes yet</li>
        )}
      </ul>

      <form onSubmit={onSubmit} className="space-y-2 border-t border-zinc-100 pt-3">
        {replyTo && (
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Replying…</span>
            <button type="button" className="hover:underline" onClick={() => setReplyTo(null)}>
              Cancel
            </button>
          </div>
        )}
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={4000}
          placeholder="Leave an editorial note…"
          className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm outline-none focus:border-zinc-400"
        />
        <button
          type="submit"
          disabled={busy || !body.trim()}
          className="w-full rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
        >
          {replyTo ? "Post reply" : "Add note"}
        </button>
      </form>
    </div>
  );
}
