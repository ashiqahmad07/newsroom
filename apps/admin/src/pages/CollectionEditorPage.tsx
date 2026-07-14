import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import type {
  CollectionItemInput,
  CollectionRow,
  StoryPickerRow,
} from "../lib/types";

const LAYOUTS = ["", "HeroRow", "FourColGrid"] as const;

type TrayState = CollectionItemInput & {
  _key: string;
  headline?: string;
};

export function CollectionEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [collection, setCollection] = useState<CollectionRow | null>(null);
  const [trays, setTrays] = useState<TrayState[]>([]);
  const [stories, setStories] = useState<StoryPickerRow[]>([]);
  const [sections, setSections] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [detail, picker, sects] = await Promise.all([
      api.getCollection(id),
      api.pickerStories(),
      api.listSections().catch(() => []),
    ]);
    setCollection(detail.collection);
    setStories(picker);
    setSections(
      sects.map((s) => ({ id: s.id, name: s.name, slug: s.slug })),
    );
    setTrays(
      detail.items.map((item, i) => {
        const tray: TrayState = {
          _key: item.id ?? `item-${i}`,
          itemType: item.itemType,
          associatedMetadata: item.associatedMetadata ?? {},
        };
        if (item.storyId) tray.storyId = item.storyId;
        if (item.childCollectionId) tray.childCollectionId = item.childCollectionId;
        const headline = item.itemType === "story"
          ? picker.find((s) => s.id === item.storyId)?.headline
          : undefined;
        if (headline) tray.headline = headline;
        return tray;
      }),
    );
  }, [id]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  function moveTray(index: number, dir: -1 | 1) {
    const next = index + dir;
    if (next < 0 || next >= trays.length) return;
    const copy = [...trays];
    const a = copy[index];
    const b = copy[next];
    if (!a || !b) return;
    copy[index] = b;
    copy[next] = a;
    setTrays(copy);
    setSaved(false);
  }

  function updateTray(index: number, patch: Partial<TrayState>) {
    setTrays((prev) =>
      prev.map((t, i) => (i === index ? { ...t, ...patch } : t)),
    );
    setSaved(false);
  }

  function addStoryTray() {
    setTrays((prev) => [
      ...prev,
      {
        _key: `new-${Date.now()}`,
        itemType: "story",
        associatedMetadata: { layout: "FourColGrid", storyLimit: 4 },
      },
    ]);
    setSaved(false);
  }

  function removeTray(index: number) {
    setTrays((prev) => prev.filter((_, i) => i !== index));
    setSaved(false);
  }

  async function saveItems() {
    if (!id) return;
    setBusy(true);
    setError(null);
    try {
      const items: CollectionItemInput[] = trays.map((t) => {
        const item: CollectionItemInput = { itemType: t.itemType };
        if (t.storyId) item.storyId = t.storyId;
        if (t.childCollectionId) item.childCollectionId = t.childCollectionId;
        if (t.associatedMetadata && Object.keys(t.associatedMetadata).length > 0) {
          item.associatedMetadata = t.associatedMetadata;
        }
        return item;
      });
      await api.replaceCollectionItems(id, items);
      setSaved(true);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveAutomatedRules(sectionId: string, limit: number) {
    if (!id) return;
    setBusy(true);
    try {
      await api.updateCollection(id, {
        type: "automated",
        rules: { sectionId, sort: "publishedAt", limit },
      });
      setSaved(true);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!collection) {
    return <div className="p-6 text-sm text-zinc-500">Loading collection…</div>;
  }

  const isAutomated = collection.type === "automated";
  const rules = (collection.rules ?? {}) as { sectionId?: string; limit?: number };

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link to="/collections" className="text-sm text-zinc-500 hover:underline">
            ← Collections
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">{collection.name}</h1>
          <p className="text-sm text-zinc-500">
            <code>{collection.slug}</code> · {collection.type}
            {collection.slug === "home" && (
              <span className="ml-2 text-emerald-700">(homepage)</span>
            )}
          </p>
        </div>
        {!isAutomated && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveItems()}
            className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
          >
            {saved ? "Saved" : "Save trays"}
          </button>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      {isAutomated ? (
        <section className="rounded border border-zinc-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-medium">Automated rules</h2>
          <label className="mb-3 block text-sm">
            Section
            <select
              className="mt-1 block w-full rounded border border-zinc-300 px-2 py-1"
              value={rules.sectionId ?? ""}
              onChange={(e) =>
                void saveAutomatedRules(e.target.value, rules.limit ?? 12)
              }
            >
              <option value="">Select section…</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.slug})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Story limit
            <input
              type="number"
              min={1}
              max={50}
              className="mt-1 block w-24 rounded border border-zinc-300 px-2 py-1"
              defaultValue={rules.limit ?? 12}
              onBlur={(e) => {
                const limit = Number(e.target.value) || 12;
                if (rules.sectionId) void saveAutomatedRules(rules.sectionId, limit);
              }}
            />
          </label>
        </section>
      ) : (
        <>
          <button
            type="button"
            onClick={addStoryTray}
            className="mb-4 rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
          >
            + Add story tray
          </button>

          <ol className="space-y-4">
            {trays.map((tray, index) => (
              <li
                key={tray._key}
                className="rounded border border-zinc-200 bg-white p-4"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-zinc-500">
                    Tray {index + 1}
                  </span>
                  <button
                    type="button"
                    className="rounded border px-2 py-0.5 text-xs"
                    onClick={() => moveTray(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="rounded border px-2 py-0.5 text-xs"
                    onClick={() => moveTray(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="ml-auto text-xs text-red-600"
                    onClick={() => removeTray(index)}
                  >
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    Story
                    <select
                      className="mt-1 block w-full rounded border border-zinc-300 px-2 py-1"
                      value={tray.storyId ?? ""}
                      onChange={(e) => {
                        const story = stories.find((s) => s.id === e.target.value);
                        const patch: Partial<TrayState> = {
                          itemType: "story",
                        };
                        if (e.target.value) patch.storyId = e.target.value;
                        if (story?.headline) patch.headline = story.headline;
                        updateTray(index, patch);
                      }}
                    >
                      <option value="">Pick story…</option>
                      {stories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.headline}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-sm">
                    Layout
                    <select
                      className="mt-1 block w-full rounded border border-zinc-300 px-2 py-1"
                      value={tray.associatedMetadata?.layout ?? ""}
                      onChange={(e) => {
                        const meta = { ...tray.associatedMetadata };
                        if (e.target.value) meta.layout = e.target.value;
                        else delete meta.layout;
                        updateTray(index, { associatedMetadata: meta });
                      }}
                    >
                      {LAYOUTS.map((l) => (
                        <option key={l || "default"} value={l}>
                          {l || "Default list"}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-sm">
                    Story limit
                    <input
                      type="number"
                      min={1}
                      max={24}
                      className="mt-1 block w-full rounded border border-zinc-300 px-2 py-1"
                      value={tray.associatedMetadata?.storyLimit ?? ""}
                      onChange={(e) => {
                        const meta = { ...tray.associatedMetadata };
                        if (e.target.value) meta.storyLimit = Number(e.target.value);
                        else delete meta.storyLimit;
                        updateTray(index, { associatedMetadata: meta });
                      }}
                    />
                  </label>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
