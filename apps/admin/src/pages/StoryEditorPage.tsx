import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CustomFieldsForm } from "../components/CustomFieldsForm";
import { StoryBodyEditor } from "../components/StoryBodyEditor";
import { api } from "../lib/api";
import type { StoryDetail } from "../lib/types";

export function StoryEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<StoryDetail | null>(null);
  const [headline, setHeadline] = useState("");
  const [slug, setSlug] = useState("");
  const [body, setBody] = useState<Record<string, unknown>>({ type: "doc", content: [] });
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [seo, setSeo] = useState<Record<string, unknown>>({});
  const [publishing, setPublishing] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const data = await api.getStory(id);
    setDetail(data);
    setHeadline(data.story.headline);
    setSlug(data.story.slug ?? "");
    setBody(data.story.body);
    setCustomFields(data.story.customFields);
    setSeo(data.story.seo);
    await api.acquireLock(id).catch(() => undefined);
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
    return () => {
      if (id) void api.releaseLock(id);
    };
  }, [id, load]);

  useEffect(() => {
    if (!id || !dirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void api
        .autosaveStory(id, { headline, slug, body, customFields, seo })
        .then(() => {
          setSavedAt(new Date().toLocaleTimeString());
          setDirty(false);
          setError(null);
        })
        .catch((e: Error) => setError(e.message));
    }, 1500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [id, dirty, headline, slug, body, customFields, seo]);

  function markDirty<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setDirty(true);
  }

  async function rollback(version: number) {
    if (!id) return;
    await api.rollback(id, version);
    setDirty(false);
    await load();
  }

  async function submitForReview() {
    if (!id) return;
    setPublishing(true);
    setError(null);
    try {
      await api.submitStory(id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  async function publishStory() {
    if (!id) return;
    setPublishing(true);
    setError(null);
    try {
      const commentsEnabled = seo.commentsEnabled !== false;
      await api.publishStory(id, { commentsEnabled });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  async function unpublishStory() {
    if (!id) return;
    if (!confirm("Unpublish this story?")) return;
    setPublishing(true);
    try {
      await api.unpublishStory(id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  async function rejectStory() {
    if (!id) return;
    const note = window.prompt("Reject note (required) — why is this returning to draft?");
    if (note === null) return;
    if (!note.trim()) {
      setError("Reject note is required");
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      await api.rejectStory(id, note.trim());
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPublishing(false);
    }
  }

  const commentsEnabled = seo.commentsEnabled !== false;

  if (!detail) {
    return <div className="p-6 text-sm text-zinc-500">Loading story…</div>;
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[1fr_320px]">
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/stories" className="text-sm text-blue-600 hover:underline">
              ← Stories
            </Link>
            {id && (
              <Link
                to={`/stories/${id}/live`}
                className="text-sm font-medium text-emerald-700 hover:underline"
              >
                Live blog →
              </Link>
            )}
          </div>
          <span className="text-xs text-zinc-500">
            {savedAt ? `Saved ${savedAt}` : dirty ? "Unsaved changes…" : "Up to date"}
          </span>
        </div>

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        <input
          className="mb-4 w-full border-0 text-3xl font-semibold outline-none"
          value={headline}
          onChange={(e) => markDirty(setHeadline, e.target.value)}
          placeholder="Headline"
        />

        <StoryBodyEditor
          value={body}
          onChange={(doc) => markDirty(setBody, doc)}
        />
      </div>

      <aside className="space-y-6">
        {detail.lock && (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Locked by {detail.lock.holderName}
          </div>
        )}
        {detail.presence.editors.length > 0 && (
          <div className="rounded border border-zinc-200 bg-white p-3 text-sm">
            <p className="mb-1 font-medium">Editing now</p>
            {detail.presence.editors.map((e) => (
              <p key={e.displayName}>{e.displayName}</p>
            ))}
          </div>
        )}

        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Workflow
          </h2>
          <p className="mb-3 text-sm text-zinc-600">Status: {detail.story.status}</p>
          <div className="flex flex-wrap gap-2">
            {detail.story.status === "draft" && (
              <button
                type="button"
                disabled={publishing}
                onClick={() => void submitForReview()}
                className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50 disabled:opacity-40"
              >
                Submit for review
              </button>
            )}
            {detail.story.status === "review" && (
              <>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void publishStory()}
                  className="rounded bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-40"
                >
                  Publish
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void rejectStory()}
                  className="rounded border border-amber-400 px-3 py-1.5 text-sm text-amber-900 hover:bg-amber-50 disabled:opacity-40"
                >
                  Reject to draft
                </button>
              </>
            )}
            {detail.story.status === "published" && (
              <button
                type="button"
                disabled={publishing}
                onClick={() => void unpublishStory()}
                className="rounded border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-40"
              >
                Unpublish
              </button>
            )}
          </div>
        </section>

        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Custom fields
          </h2>
          {detail.definition.fields.some((f) => f.required) && (
            <p className="mb-3 text-xs text-zinc-500">
              Required fields (*) can be filled while drafting; they are checked on submit /
              publish.
            </p>
          )}
          <CustomFieldsForm
            fields={detail.definition.fields}
            values={customFields}
            onChange={(v) => markDirty(setCustomFields, v)}
          />
        </section>

        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Metadata
          </h2>
          <label className="mb-3 block text-sm">
            Slug
            <input
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1"
              value={slug}
              onChange={(e) => markDirty(setSlug, e.target.value)}
            />
          </label>
        </section>

        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">SEO</h2>
          <label className="mb-2 block text-sm">
            Meta title
            <input
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1"
              value={String(seo.metaTitle ?? "")}
              onChange={(e) => markDirty(setSeo, { ...seo, metaTitle: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Meta description
            <textarea
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1"
              rows={3}
              value={String(seo.metaDescription ?? "")}
              onChange={(e) => markDirty(setSeo, { ...seo, metaDescription: e.target.value })}
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={commentsEnabled}
              onChange={(e) =>
                markDirty(setSeo, { ...seo, commentsEnabled: e.target.checked })
              }
            />
            Comments enabled (Coral)
          </label>
        </section>

        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
            Version history
          </h2>
          <ul className="space-y-2 text-sm">
            {detail.versions.map((v) => (
              <li key={v.version} className="flex items-center justify-between">
                <span>
                  v{v.version} · {v.note ?? "snapshot"} ·{" "}
                  {new Date(v.createdAt).toLocaleString()}
                </span>
                <button
                  type="button"
                  className="text-blue-600 hover:underline"
                  onClick={() => rollback(v.version)}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
