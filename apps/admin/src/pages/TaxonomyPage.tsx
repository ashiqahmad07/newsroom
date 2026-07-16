import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import type { SectionRow } from "../lib/types";

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function TaxonomyPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission("taxonomy.manage");
  const canView = canManage || hasPermission("collection.edit");

  const [sections, setSections] = useState<SectionRow[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api.listSections();
    setSections(list);
  }, []);

  useEffect(() => {
    if (!canView) return;
    load().catch((e: Error) => setError(e.message));
  }, [canView, load]);

  if (!canView) return <Navigate to="/" replace />;

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!canManage || !name.trim() || !slug.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const payload: { slug: string; name: string; description?: string } = {
        name: name.trim(),
        slug: slug.trim(),
      };
      if (description.trim()) payload.description = description.trim();
      await api.createSection(payload);
      setName("");
      setSlug("");
      setDescription("");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(section: SectionRow, status: "active" | "archived") {
    if (!canManage) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateSection(section.id, { status });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Taxonomy</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Sections power story routing and section landing pages. Tags can come later.
        </p>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3 rounded-xl border border-zinc-200 bg-white">
          <header className="border-b border-zinc-200 px-4 py-3">
            <h2 className="font-semibold">Sections</h2>
            <p className="text-xs text-zinc-500">{sections.length} total</p>
          </header>
          <ul className="divide-y divide-zinc-100">
            {sections.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-zinc-500">
                    /{s.slug} · {s.status}
                  </p>
                </div>
                {canManage && (
                  <div className="flex gap-2">
                    {s.status === "active" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(s, "archived")}
                        className="rounded border border-zinc-300 px-2 py-1 text-xs hover:bg-zinc-50 disabled:opacity-40"
                      >
                        Archive
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setStatus(s, "active")}
                        className="rounded border border-emerald-300 px-2 py-1 text-xs text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
            {sections.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-zinc-400">
                No sections yet
              </li>
            )}
          </ul>
        </section>

        {canManage && (
          <section className="lg:col-span-2 rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="font-semibold">Add section</h2>
            <form onSubmit={onCreate} className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-zinc-600">Name</span>
                <input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slug || slug === slugify(name)) setSlug(slugify(e.target.value));
                  }}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  placeholder="City"
                />
              </label>
              <label className="block text-sm">
                <span className="text-zinc-600">Slug</span>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  placeholder="city"
                />
              </label>
              <label className="block text-sm">
                <span className="text-zinc-600">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={busy || !name.trim() || !slug.trim()}
                className="w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white disabled:opacity-40"
              >
                Create section
              </button>
            </form>
          </section>
        )}
      </div>
    </main>
  );
}
