"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { deliveryBaseUrl, type ProseDoc } from "../lib/delivery";

export type LiveEntry = {
  id: string;
  seq: number;
  body: ProseDoc;
  pinned: boolean;
  keyEvent: boolean;
  publishedAt?: string | null;
};

type Options = {
  /** Poll interval ms (default 3000 — under the ≤5s DoD with edge purge). */
  intervalMs?: number;
  enabled?: boolean;
};

/**
 * Transport-hidden live entries hook (cached polling).
 * Swap implementation to SSE later without touching call sites.
 */
export function useLiveEntries(slug: string, opts: Options = {}) {
  const intervalMs = opts.intervalMs ?? 3000;
  const enabled = opts.enabled !== false;
  const [entries, setEntries] = useState<LiveEntry[]>([]);
  const [pending, setPending] = useState<LiveEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const lastSeq = useRef(0);
  const scrolledAway = useRef(false);
  const bootstrapped = useRef(false);

  const showUpdates = useCallback(() => {
    setEntries((prev) => {
      const merged = [...pending, ...prev];
      const seen = new Set<string>();
      return merged.filter((e) => {
        if (seen.has(e.id)) return false;
        seen.add(e.id);
        return true;
      });
    });
    setPending([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [pending]);

  useEffect(() => {
    if (!enabled || !slug) return;

    let cancelled = false;
    const tick = async () => {
      try {
        const res = await fetch(
          `${deliveryBaseUrl()}/api/v1/stories/${encodeURIComponent(slug)}/entries?after=${lastSeq.current}&limit=50`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (!cancelled) setError(`entries ${res.status}`);
          return;
        }
        const data = (await res.json()) as { entries: LiveEntry[] };
        if (cancelled || !data.entries?.length) return;

        const newest = data.entries[data.entries.length - 1];
        if (newest) lastSeq.current = Math.max(lastSeq.current, newest.seq);

        const newestFirst = [...data.entries].reverse();
        const hold = bootstrapped.current && scrolledAway.current;
        if (hold) {
          setPending((p) => {
            const ids = new Set(p.map((e) => e.id));
            return [...newestFirst.filter((e) => !ids.has(e.id)), ...p];
          });
        } else {
          setEntries((prev) => {
            const ids = new Set(prev.map((e) => e.id));
            const add = newestFirst.filter((e) => !ids.has(e.id));
            return [...add, ...prev];
          });
        }
        bootstrapped.current = true;
        if (!cancelled) setError(null);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    };

    void tick();
    const id = setInterval(() => void tick(), intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [slug, intervalMs, enabled]);

  useEffect(() => {
    const onScroll = () => {
      scrolledAway.current = window.scrollY > 120;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return {
    entries,
    pendingCount: pending.length,
    error,
    showUpdates,
  };
}
