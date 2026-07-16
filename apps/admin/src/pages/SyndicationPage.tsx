import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";

type RunRow = Awaited<ReturnType<typeof api.listSyndicationRuns>>[number];

function formatDateLabel(ymd: string): string {
  return new Date(`${ymd}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function todayYmd(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function SyndicationPage() {
  const { hasPermission } = useAuth();
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [status, setStatus] = useState<{
    running: boolean;
    lastFinishedAt: string | null;
    enabled: boolean;
  } | null>(null);
  const [category, setCategory] = useState("");
  const [dateFrom, setDateFrom] = useState(() => todayYmd());
  const [dateTo, setDateTo] = useState(() => todayYmd());
  const [error, setError] = useState<string | null>(null);
  const [dateBusy, setDateBusy] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const canFetch = hasPermission("syndication.fetch");

  const refresh = useCallback(async () => {
    const [s, r] = await Promise.all([
      api.syndicationStatus(),
      api.listSyndicationRuns(10),
    ]);
    setStatus(s);
    setRuns(r);
  }, []);

  useEffect(() => {
    if (!canFetch) return;
    refresh().catch((e: Error) => setError(e.message));
  }, [canFetch, refresh]);

  useEffect(() => {
    if (!status?.running) return;
    const t = setInterval(() => {
      refresh().catch(() => undefined);
    }, 2000);
    return () => clearInterval(t);
  }, [status?.running, refresh]);

  async function scrapeDates() {
    if (!dateFrom) {
      setError("Pick a start date first.");
      return;
    }
    setDateBusy(true);
    setError(null);
    try {
      const mode =
        dateTo && dateTo !== dateFrom ? ("range" as const) : ("date" as const);
      await api.startSyndicationRun({
        mode,
        dateFrom,
        ...(dateTo && dateTo !== dateFrom ? { dateTo } : {}),
        ...(category ? { categories: [category] } : {}),
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start date scrape");
    } finally {
      setDateBusy(false);
    }
  }

  if (!canFetch) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <h1 className="text-2xl font-semibold">Syndication</h1>
        <p className="mt-3 text-sm text-zinc-600">
          You need the <code>syndication.fetch</code> permission (editor/admin).
        </p>
      </main>
    );
  }

  const running = status?.running ?? false;

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Syndication</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Scrape দৈনিক ইত্তেফাক into draft stories.{" "}
            <Link to="/stories" className="text-blue-600 hover:underline">
              View stories
            </Link>
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
          {running ? (
            <span className="font-medium text-amber-700">Run in progress…</span>
          ) : (
            <span className="text-zinc-600">Idle</span>
          )}
          {status?.lastFinishedAt ? (
            <span className="ml-2 text-zinc-400">
              last {new Date(status.lastFinishedAt).toLocaleString()}
            </span>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <section className="mb-8 rounded-xl border border-zinc-200 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Scrape by date
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            From
            <input
              type="date"
              className="mt-1 block rounded-lg border border-zinc-300 px-3 py-1.5"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              disabled={dateBusy || running}
            />
          </label>
          <label className="text-sm">
            To
            <input
              type="date"
              className="mt-1 block rounded-lg border border-zinc-300 px-3 py-1.5"
              value={dateTo}
              min={dateFrom}
              onChange={(e) => setDateTo(e.target.value)}
              disabled={dateBusy || running}
            />
          </label>
          <label className="text-sm">
            Category
            <select
              className="mt-1 block rounded-lg border border-zinc-300 px-3 py-1.5"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={dateBusy || running}
            >
              <option value="">All categories</option>
              <option value="national">national</option>
              <option value="politics">politics</option>
              <option value="country">country</option>
              <option value="international">international</option>
              <option value="sports">sports</option>
              <option value="entertainment">entertainment</option>
              <option value="business">business</option>
              <option value="technology">technology</option>
              <option value="opinion">opinion</option>
              <option value="capital">capital</option>
            </select>
          </label>
          <button
            type="button"
            disabled={dateBusy || running || !dateFrom}
            onClick={() => void scrapeDates()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {dateBusy ? "Starting…" : "Scrape dates"}
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          {dateTo && dateTo !== dateFrom
            ? `Scrapes ${formatDateLabel(dateFrom)} – ${formatDateLabel(dateTo)} (Bangladesh time, max 31 days). Already-imported articles are skipped automatically.`
            : "Leave To empty for a single day. Paginates listings and filters by publish time. Already-imported articles are skipped automatically."}
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">
          Recent runs
        </h2>
        <div className="overflow-hidden rounded-xl border border-zinc-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-zinc-500">
              <tr>
                <th className="px-3 py-2 font-medium">Started</th>
                <th className="px-3 py-2 font-medium">Mode</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Stats</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => {
                const s = run.stats ?? {};
                const range =
                  s.dateFrom && s.dateTo && s.dateFrom !== s.dateTo
                    ? ` (${s.dateFrom} → ${s.dateTo})`
                    : s.dateFrom
                      ? ` (${s.dateFrom})`
                      : "";
                return (
                  <tr key={run.id} className="border-t border-zinc-100">
                    <td className="px-3 py-2 whitespace-nowrap">
                      {new Date(run.startedAt).toLocaleString()}
                    </td>
                    <td className="px-3 py-2">
                      {run.mode}
                      {range}
                    </td>
                    <td className="px-3 py-2">{run.status}</td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() =>
                          setExpanded(expanded === run.id ? null : run.id)
                        }
                      >
                        {typeof s.matched === "number"
                          ? `matched ${s.matched} · `
                          : ""}
                        found {s.found ?? 0} · imported {s.imported ?? 0} ·
                        skipped {s.skipped ?? 0} · failed {s.failed ?? 0}
                      </button>
                      {expanded === run.id && s.errors?.length ? (
                        <ul className="mt-2 max-h-40 overflow-auto rounded bg-zinc-50 p-2 text-xs text-red-700">
                          {s.errors.map((err, i) => (
                            <li key={i}>
                              {err.url ? `${err.url}: ` : ""}
                              {err.error}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {runs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-zinc-400"
                  >
                    No runs yet
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
