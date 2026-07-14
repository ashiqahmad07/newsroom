import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { AssetRow } from "../lib/types";

export function MediaPage() {
  const [assets, setAssets] = useState<AssetRow[]>([]);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState<AssetRow | null>(null);
  const [credit, setCredit] = useState("");
  const [caption, setCaption] = useState("");
  const [altText, setAltText] = useState("");
  const [focalX, setFocalX] = useState(0.5);
  const [focalY, setFocalY] = useState(0.5);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api.listAssets(q || undefined, kind || undefined);
    setAssets(list);
  }, [q, kind]);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  async function onUpload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const kindGuess = file.type.startsWith("video")
        ? "video"
        : file.type.startsWith("audio")
          ? "audio"
          : file.type.startsWith("image")
            ? "image"
            : "file";
      const { asset } = await api.createAsset({
        kind: kindGuess,
        filename: file.name,
        mime: file.type,
      });
      await api.uploadAsset(asset.id, file);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function selectAsset(a: AssetRow) {
    setSelected(a);
    setCredit(a.credit ?? "");
    setCaption(a.caption ?? "");
    setAltText(a.altText ?? "");
    const fp = a.focalPoint;
    setFocalX(fp?.x ?? 0.5);
    setFocalY(fp?.y ?? 0.5);
  }

  async function saveMeta() {
    if (!selected) return;
    setBusy(true);
    try {
      await api.updateAsset(selected.id, {
        credit,
        caption,
        altText,
        focalPoint: { x: focalX, y: focalY },
      });
      await load();
      setSelected(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Media library</h1>
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <section className="mb-6 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          Search
          <input
            className="ml-2 rounded border border-zinc-300 px-2 py-1"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="credit, caption, alt…"
          />
        </label>
        <label className="text-sm">
          Kind
          <select
            className="ml-2 rounded border border-zinc-300 px-2 py-1"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">All</option>
            <option value="image">Image</option>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
            <option value="file">File</option>
          </select>
        </label>
        <label className="cursor-pointer rounded bg-zinc-900 px-4 py-2 text-sm text-white">
          Upload
          <input
            type="file"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onUpload(f);
            }}
          />
        </label>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => selectAsset(a)}
            className="rounded border border-zinc-200 bg-white p-3 text-left hover:border-zinc-400"
          >
            <p className="text-xs uppercase text-zinc-500">
              {a.kind} · {a.status}
            </p>
            <p className="mt-1 text-sm font-medium">{a.caption || a.credit || a.id}</p>
            <p className="text-xs text-zinc-500">{a.mime ?? "—"}</p>
          </button>
        ))}
      </div>

      {selected && (
        <section className="mt-8 rounded border border-zinc-300 bg-zinc-50 p-4">
          <h2 className="mb-3 text-sm font-semibold">Edit metadata</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Credit
              <input
                className="mt-1 block w-full rounded border px-2 py-1"
                value={credit}
                onChange={(e) => setCredit(e.target.value)}
              />
            </label>
            <label className="text-sm">
              Alt text
              <input
                className="mt-1 block w-full rounded border px-2 py-1"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
              />
            </label>
            <label className="text-sm sm:col-span-2">
              Caption
              <textarea
                className="mt-1 block w-full rounded border px-2 py-1"
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </label>
            <label className="text-sm">
              Focal X ({focalX.toFixed(2)})
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                className="mt-1 block w-full"
                value={focalX}
                onChange={(e) => setFocalX(Number(e.target.value))}
              />
            </label>
            <label className="text-sm">
              Focal Y ({focalY.toFixed(2)})
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                className="mt-1 block w-full"
                value={focalY}
                onChange={(e) => setFocalY(Number(e.target.value))}
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveMeta()}
            className="mt-4 rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
          >
            Save
          </button>
        </section>
      )}
    </main>
  );
}
