import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { CollectionRow } from "../lib/types";

export function CollectionsPage() {
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setCollections(await api.listCollections());
  }, []);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  async function create() {
    if (!slug.trim() || !name.trim()) return;
    setError(null);
    try {
      await api.createCollection({ slug: slug.trim(), name: name.trim() });
      setSlug("");
      setName("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Collections</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <section className="mb-8 rounded border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-medium text-zinc-700">New collection</h2>
        <div className="flex flex-wrap gap-3">
          <input
            className="rounded border border-zinc-300 px-3 py-2 text-sm"
            placeholder="slug (e.g. home)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
          />
          <input
            className="min-w-[200px] flex-1 rounded border border-zinc-300 px-3 py-2 text-sm"
            placeholder="Display name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            type="button"
            onClick={() => void create()}
            className="rounded bg-zinc-900 px-4 py-2 text-sm text-white"
          >
            Create
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Homepage uses slug <code>home</code>. Section fronts are auto-created as{" "}
          <code>section-&#123;slug&#125;</code> when you add a section.
        </p>
      </section>

      <ul className="space-y-2">
        {collections.map((c) => (
          <li
            key={c.id}
            className="flex items-center justify-between rounded border border-zinc-200 bg-white px-4 py-3"
          >
            <div>
              <p className="font-medium">{c.name}</p>
              <p className="text-xs text-zinc-500">
                {c.slug} · {c.type} · {c.status}
              </p>
            </div>
            <Link
              to={`/collections/${c.id}`}
              className="text-sm text-blue-600 hover:underline"
            >
              Edit →
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
