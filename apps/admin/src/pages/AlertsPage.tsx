import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { AlertRow } from "../lib/types";

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [headline, setHeadline] = useState("");
  const [level, setLevel] = useState<"flash" | "breaking" | "developing">("breaking");
  const [url, setUrl] = useState("");
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await api.listAlerts();
    setAlerts(list);
  }, []);

  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  async function createDraft() {
    if (!headline.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const row = await api.createAlert({
        headline: headline.trim(),
        level,
        ...(url.trim() ? { url: url.trim() } : {}),
      });
      setHeadline("");
      setUrl("");
      setPreviewId(row.id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmSend(id: string) {
    const alert = alerts.find((a) => a.id === id);
    if (!alert) return;
    const ok = window.confirm(
      `Send breaking alert?\n\n[${alert.level.toUpperCase()}] ${alert.headline}\n\nThis cannot be unsent.`,
    );
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await api.sendAlert(id, true);
      setPreviewId(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function expire(id: string) {
    if (!confirm("Expire this live alert?")) return;
    await api.expireAlert(id);
    await load();
  }

  const preview = previewId ? alerts.find((a) => a.id === previewId) : null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Breaking alerts</h1>

      {error && (
        <p className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mb-8 rounded border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-medium text-zinc-700">Compose</h2>
        <input
          className="mb-3 w-full rounded border border-zinc-300 px-3 py-2 text-sm"
          placeholder="Headline"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          maxLength={280}
        />
        <div className="mb-3 flex flex-wrap gap-3">
          <select
            className="rounded border border-zinc-300 px-3 py-2 text-sm"
            value={level}
            onChange={(e) =>
              setLevel(e.target.value as "flash" | "breaking" | "developing")
            }
          >
            <option value="flash">Flash</option>
            <option value="breaking">Breaking</option>
            <option value="developing">Developing</option>
          </select>
          <input
            className="min-w-[240px] flex-1 rounded border border-zinc-300 px-3 py-2 text-sm"
            placeholder="Optional target URL (/stories/…)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <button
          type="button"
          disabled={busy || !headline.trim()}
          onClick={() => void createDraft()}
          className="rounded bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-40"
        >
          Save draft & preview
        </button>
      </section>

      {preview && preview.status === "draft" && (
        <section className="mb-8 rounded border-2 border-red-300 bg-red-50 p-4">
          <h2 className="mb-2 text-sm font-semibold text-red-900">Preview</h2>
          <p className="mb-1 text-xs uppercase tracking-wide text-red-700">
            {preview.level}
          </p>
          <p className="mb-4 text-lg font-medium">{preview.headline}</p>
          {preview.url && (
            <p className="mb-4 text-sm text-zinc-600">Target: {preview.url}</p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirmSend(preview.id)}
            className="rounded bg-red-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Confirm & send
          </button>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-sm font-medium text-zinc-700">History</h2>
        <ul className="space-y-3">
          {alerts.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded border border-zinc-200 bg-white p-3"
            >
              <div>
                <div className="mb-1 flex gap-2 text-xs text-zinc-500">
                  <span className="uppercase">{a.level}</span>
                  <span>{a.status}</span>
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm font-medium">{a.headline}</p>
                {a.url && <p className="text-xs text-zinc-500">{a.url}</p>}
              </div>
              <div className="flex gap-2">
                {a.status === "draft" && (
                  <button
                    type="button"
                    className="rounded border px-2 py-1 text-xs"
                    onClick={() => setPreviewId(a.id)}
                  >
                    Preview
                  </button>
                )}
                {a.status === "live" && (
                  <button
                    type="button"
                    className="rounded border px-2 py-1 text-xs"
                    onClick={() => void expire(a.id)}
                  >
                    Expire
                  </button>
                )}
              </div>
            </li>
          ))}
          {alerts.length === 0 && (
            <li className="text-sm text-zinc-500">No alerts yet.</li>
          )}
        </ul>
      </section>
    </main>
  );
}
