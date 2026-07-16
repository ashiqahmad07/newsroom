import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { CustomFieldsForm } from "../components/CustomFieldsForm";
import { InternalNotesRail } from "../components/InternalNotesRail";
import { StoryBodyEditor } from "../components/StoryBodyEditor";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { StoryDetail } from "../lib/types";

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  draft: { label: "Draft", tone: "bg-zinc-100 text-zinc-700" },
  review: { label: "In review", tone: "bg-amber-50 text-amber-900 border-amber-200" },
  published: { label: "Published", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

export function StoryEditorPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [detail, setDetail] = useState<StoryDetail | null>(null);
  const [headline, setHeadline] = useState("");
  const [slug, setSlug] = useState("");
  const [primarySectionId, setPrimarySectionId] = useState<string>("");
  const [sections, setSections] = useState<import("../lib/types").SectionRow[]>([]);
  const [body, setBody] = useState<Record<string, unknown>>({ type: "doc", content: [] });
  const [customFields, setCustomFields] = useState<Record<string, unknown>>({});
  const [seo, setSeo] = useState<Record<string, unknown>>({});
  const [publishing, setPublishing] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [openSections, setOpenSections] = useState({
    workflow: true,
    notes: true,
    metadata: true,
    seo: true,
    fields: true,
    history: false,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const data = await api.getStory(id);
    setDetail(data);
    setHeadline(data.story.headline);
    setSlug(data.story.slug ?? "");
    setPrimarySectionId(data.story.primarySectionId ?? "");
    setBody(data.story.body);
    setCustomFields(data.story.customFields);
    setSeo(data.story.seo);
    await api.acquireLock(id).catch(() => undefined);
    const secs = await api.listSections().catch(() => []);
    setSections(secs.filter((s) => s.status === "active"));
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
        .autosaveStory(id, {
          headline,
          slug,
          body,
          customFields,
          seo,
          primarySectionId: primarySectionId || null,
        })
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
  }, [id, dirty, headline, slug, body, customFields, seo, primarySectionId]);

  function markDirty<T>(setter: (v: T) => void, value: T) {
    setter(value);
    setDirty(true);
  }

  function toggleSection(key: keyof typeof openSections) {
    setOpenSections((s) => ({ ...s, [key]: !s[key] }));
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

  async function approveSyndicated() {
    if (!id) return;
    setPublishing(true);
    setError(null);
    try {
      await api.approveSyndicatedStory(id);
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

  const status = STATUS_LABELS[detail.story.status] ?? {
    label: detail.story.status,
    tone: "bg-zinc-100 text-zinc-700",
  };
  const metaDesc = String(seo.metaDescription ?? "");
  const isSyndicated = Boolean(detail.story.sourceName);
  const canSubmit = hasPermission("story.submit");
  const canPublish =
    hasPermission("story.publish") &&
    (!isSyndicated || hasPermission("story.approve.syndicated"));
  const canApproveSyndicated = hasPermission("story.approve.syndicated");
  const publicUrl =
    slug && detail.story.status === "published"
      ? `http://localhost:3001/stories/${slug}`
      : null;

  return (
    <div className="mx-auto max-w-6xl px-6 py-4">
      {/* Top status bar */}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm shadow-sm">
        <Link to="/stories" className="text-zinc-500 hover:text-zinc-800">
          ← Stories
        </Link>
        <span className={`rounded border px-2 py-0.5 text-xs font-medium ${status.tone}`}>
          {status.label}
        </span>
        {detail.lock && (
          <span className="text-xs text-amber-800">Locked by {detail.lock.holderName}</span>
        )}
        {detail.presence.editors.length > 0 && (
          <span className="text-xs text-zinc-500">
            Editing: {detail.presence.editors.map((e) => e.displayName).join(", ")}
          </span>
        )}
        <span className="ml-auto text-xs text-zinc-500">
          {dirty ? "Saving…" : savedAt ? `Saved ${savedAt}` : "Up to date"}
        </span>
        {id && (
          <Link
            to={`/stories/${id}/live`}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            Live blog
          </Link>
        )}
        {publicUrl && (
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-blue-600 hover:underline"
          >
            View live
          </a>
        )}
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div>
          <input
            className="mb-2 w-full border-0 bg-transparent text-3xl font-semibold outline-none placeholder:text-zinc-300"
            value={headline}
            onChange={(e) => markDirty(setHeadline, e.target.value)}
            placeholder="Headline"
          />
          <label className="mb-4 block text-sm text-zinc-500">
            Alternate headline (optional)
            <input
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-800 outline-none focus:border-zinc-400"
              value={String(seo.alternateHeadline ?? "")}
              onChange={(e) =>
                markDirty(setSeo, { ...seo, alternateHeadline: e.target.value })
              }
              placeholder="Social / SEO variant"
            />
          </label>

          <StoryBodyEditor value={body} onChange={(doc) => markDirty(setBody, doc)} />
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start">
          <SidebarPanel
            title="Workflow"
            open={openSections.workflow}
            onToggle={() => toggleSection("workflow")}
          >
            <div className="flex flex-wrap gap-2">
              {detail.story.status === "draft" && canSubmit && !isSyndicated && (
                <ActionButton disabled={publishing} onClick={() => void submitForReview()}>
                  Submit for review
                </ActionButton>
              )}
              {detail.story.status === "draft" && isSyndicated && canSubmit && (
                <ActionButton disabled={publishing} onClick={() => void submitForReview()}>
                  Submit for admin review
                </ActionButton>
              )}
              {detail.story.status === "draft" && isSyndicated && canApproveSyndicated && (
                <ActionButton primary disabled={publishing} onClick={() => void approveSyndicated()}>
                  Approve & publish
                </ActionButton>
              )}
              {detail.story.status === "review" && canPublish && !isSyndicated && (
                <ActionButton primary disabled={publishing} onClick={() => void publishStory()}>
                  Publish
                </ActionButton>
              )}
              {detail.story.status === "review" && isSyndicated && canApproveSyndicated && (
                <ActionButton primary disabled={publishing} onClick={() => void approveSyndicated()}>
                  Approve & publish
                </ActionButton>
              )}
              {detail.story.status === "review" && (
                <ActionButton
                  warn
                  disabled={publishing}
                  onClick={() => void rejectStory()}
                >
                  Reject
                </ActionButton>
              )}
              {detail.story.status === "published" && hasPermission("story.unpublish") && (
                <ActionButton danger disabled={publishing} onClick={() => void unpublishStory()}>
                  Unpublish
                </ActionButton>
              )}
            </div>
            {isSyndicated && (
              <p className="mt-2 text-xs text-violet-700">
                Scraped from {detail.story.sourceName}
                {canApproveSyndicated
                  ? " — you can approve and publish."
                  : " — submit for admin approval when ready."}
              </p>
            )}
          </SidebarPanel>

          {id && (
            <SidebarPanel
              title="Internal notes"
              open={openSections.notes}
              onToggle={() => toggleSection("notes")}
            >
              <InternalNotesRail storyId={id} />
            </SidebarPanel>
          )}

          <SidebarPanel
            title="Metadata"
            open={openSections.metadata}
            onToggle={() => toggleSection("metadata")}
          >
            <label className="block text-sm">
              <span className="text-zinc-500">Slug</span>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm"
                value={slug}
                onChange={(e) => markDirty(setSlug, e.target.value)}
              />
            </label>
            <label className="mt-3 block text-sm">
              <span className="text-zinc-500">Primary section</span>
              <select
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm"
                value={primarySectionId}
                onChange={(e) => markDirty(setPrimarySectionId, e.target.value)}
              >
                <option value="">None</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-2 text-xs text-zinc-400">
              Type v{detail.story.contentTypeVersion} · Updated{" "}
              {new Date(detail.story.updatedAt).toLocaleString()}
            </p>
          </SidebarPanel>

          <SidebarPanel
            title="SEO & social"
            open={openSections.seo}
            onToggle={() => toggleSection("seo")}
          >
            <label className="mb-2 block text-sm">
              <span className="text-zinc-500">Meta title</span>
              <input
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm"
                value={String(seo.metaTitle ?? "")}
                onChange={(e) => markDirty(setSeo, { ...seo, metaTitle: e.target.value })}
              />
            </label>
            <label className="block text-sm">
              <span className="text-zinc-500">Meta description</span>
              <textarea
                className="mt-1 w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm"
                rows={3}
                maxLength={300}
                value={metaDesc}
                onChange={(e) =>
                  markDirty(setSeo, { ...seo, metaDescription: e.target.value })
                }
              />
              <span className="text-xs text-zinc-400">{metaDesc.length}/300</span>
            </label>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={commentsEnabled}
                onChange={(e) =>
                  markDirty(setSeo, { ...seo, commentsEnabled: e.target.checked })
                }
              />
              Comments enabled
            </label>
            {(seo.metaTitle || headline) && (
              <div className="mt-3 rounded-lg border border-zinc-100 bg-zinc-50 p-3">
                <p className="text-[10px] font-semibold uppercase text-zinc-400">
                  Social preview
                </p>
                <p className="mt-1 text-sm font-medium text-blue-700 line-clamp-1">
                  {String(seo.metaTitle || headline)}
                </p>
                <p className="text-xs text-zinc-500 line-clamp-2">
                  {metaDesc || "No description yet"}
                </p>
              </div>
            )}
          </SidebarPanel>

          {detail.definition.fields.length > 0 && (
            <SidebarPanel
              title="Custom fields"
              open={openSections.fields}
              onToggle={() => toggleSection("fields")}
            >
              {detail.definition.fields.some((f) => f.required) && (
                <p className="mb-2 text-xs text-zinc-500">
                  Required (*) checked on submit / publish.
                </p>
              )}
              <CustomFieldsForm
                fields={detail.definition.fields}
                values={customFields}
                onChange={(v) => markDirty(setCustomFields, v)}
              />
            </SidebarPanel>
          )}

          <SidebarPanel
            title={`History (${detail.versions.length})`}
            open={openSections.history}
            onToggle={() => toggleSection("history")}
          >
            <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
              {detail.versions.map((v) => (
                <li
                  key={v.version}
                  className="flex items-start justify-between gap-2 border-b border-zinc-50 pb-2"
                >
                  <div className="min-w-0">
                    <p className="font-medium">v{v.version}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {v.note ?? "snapshot"} · {new Date(v.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 text-xs text-blue-600 hover:underline"
                    onClick={() => void rollback(v.version)}
                  >
                    Restore
                  </button>
                </li>
              ))}
              {detail.versions.length === 0 && (
                <li className="text-xs text-zinc-400">No snapshots yet</li>
              )}
            </ul>
          </SidebarPanel>
        </aside>
      </div>
    </div>
  );
}

function SidebarPanel({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {title}
        </h2>
        <span className="text-zinc-400">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="border-t border-zinc-100 px-4 pb-4 pt-3">{children}</div>}
    </section>
  );
}

function ActionButton({
  children,
  onClick,
  disabled,
  primary,
  warn,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  warn?: boolean;
  danger?: boolean;
}) {
  let cls = "rounded-lg border px-3 py-1.5 text-sm disabled:opacity-40 ";
  if (primary) cls += "border-zinc-900 bg-zinc-900 text-white";
  else if (warn) cls += "border-amber-300 text-amber-900 hover:bg-amber-50";
  else if (danger) cls += "border-red-300 text-red-700 hover:bg-red-50";
  else cls += "border-zinc-300 hover:bg-zinc-50";
  return (
    <button type="button" disabled={disabled} onClick={onClick} className={cls}>
      {children}
    </button>
  );
}
