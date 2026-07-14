import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { ContentType } from "../lib/types";

/** Starter schemas for a general newspaper newsroom (not domain demos). */
const NEWSPAPER_STARTERS: Array<{
  slug: string;
  label: string;
  definition: Record<string, unknown>;
}> = [
  {
    slug: "article",
    label: "Article",
    definition: {
      fields: [
        {
          name: "dek",
          type: "text",
          label: "Dek / standfirst",
          required: false,
          queryable: false,
        },
        {
          name: "dateline",
          type: "text",
          label: "Dateline",
          required: false,
          queryable: true,
        },
      ],
      allowedBlocks: ["paragraph", "heading", "image", "embed", "quote", "storyRef"],
      template: "article-default",
    },
  },
  {
    slug: "opinion",
    label: "Opinion",
    definition: {
      fields: [
        {
          name: "columnName",
          type: "text",
          label: "Column name",
          required: false,
          queryable: true,
        },
      ],
      allowedBlocks: ["paragraph", "heading", "image", "quote"],
      template: "article-default",
    },
  },
];

export function ContentTypesPage() {
  const [items, setItems] = useState<ContentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api
      .listContentTypes()
      .then(setItems)
      .catch((e: Error) => setError(e.message));
  }, []);

  async function seedNewspaperTypes() {
    setCreating(true);
    setError(null);
    try {
      const existing = new Set(items.map((t) => t.slug));
      const created: ContentType[] = [];
      for (const starter of NEWSPAPER_STARTERS) {
        if (existing.has(starter.slug)) continue;
        created.push(await api.createContentType(starter));
      }
      if (created.length === 0) {
        setError("Article and Opinion already exist.");
      } else {
        setItems((prev) => [...created, ...prev]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Content types</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Schemas for newspaper pieces — article, opinion, briefs, etc.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void seedNewspaperTypes()}
          disabled={creating}
          className="shrink-0 rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {creating ? "Creating…" : "Add Article + Opinion"}
        </button>
      </div>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      <ul className="divide-y rounded border border-zinc-200 bg-white">
        {items.map((t) => (
          <li key={t.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <p className="font-medium">{t.label}</p>
              <p className="text-sm text-zinc-500">
                {t.slug} · v{t.currentVersion}
              </p>
            </div>
            <Link className="text-sm text-blue-600 hover:underline" to="/stories">
              Use in stories →
            </Link>
          </li>
        ))}
        {items.length === 0 && (
          <li className="px-4 py-8 text-center text-sm text-zinc-500">
            No content types yet. Add Article + Opinion to start filing stories.
          </li>
        )}
      </ul>
    </div>
  );
}
