"use client";

import { useEffect, useRef, useState } from "react";

type CoralEmbedGlobal = {
  createStreamEmbed: (options: Record<string, unknown>) => { remove?: () => void };
};

declare global {
  interface Window {
    Coral?: CoralEmbedGlobal;
  }
}

type Props = {
  storyId: string;
  storySlug: string;
  storyUrl: string;
  enabled: boolean;
};

const THREAD_DOM_ID = "coral_thread";

export function CoralComments({ storyId, storySlug, storyUrl, enabled }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const rootUrl =
    process.env.NEXT_PUBLIC_CORAL_URL ??
    process.env.NEXT_PUBLIC_CORAL_ROOT_URL ??
    "http://localhost:3000";

  useEffect(() => {
    if (!enabled || !containerRef.current) return;

    let cancelled = false;
    let embed: { remove?: () => void } | undefined;
    const scriptId = "coral-embed-script";

    function mount() {
      if (cancelled || !window.Coral || !containerRef.current) return;
      setError(null);
      // `id` must be the DOM element id — NOT the CMS story UUID.
      containerRef.current.innerHTML = "";
      const el = document.createElement("div");
      el.id = THREAD_DOM_ID;
      containerRef.current.appendChild(el);
      try {
        embed = window.Coral.createStreamEmbed({
          id: THREAD_DOM_ID,
          autoRender: true,
          rootURL: rootUrl,
          storyID: storyId,
          storyURL: storyUrl,
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load comments");
      }
    }

    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      if (window.Coral) mount();
      else existing.addEventListener("load", mount);
      return () => {
        cancelled = true;
        embed?.remove?.();
      };
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `${rootUrl}/assets/js/embed.js`;
    script.async = true;
    script.onload = mount;
    script.onerror = () => {
      if (!cancelled) {
        setError(`Could not load Coral embed from ${rootUrl}`);
      }
    };
    document.body.appendChild(script);

    return () => {
      cancelled = true;
      embed?.remove?.();
    };
  }, [enabled, storyId, storySlug, storyUrl, rootUrl]);

  if (!enabled) {
    return (
      <section style={{ marginTop: "2rem", color: "#666", fontSize: "0.9rem" }}>
        Comments are closed for this story.
      </section>
    );
  }

  return (
    <section style={{ marginTop: "2rem" }}>
      <h2 style={{ fontSize: "1.25rem", marginBottom: "1rem" }}>Comments</h2>
      {error && (
        <p style={{ color: "#b91c1c", fontSize: "0.9rem" }}>{error}</p>
      )}
      <div ref={containerRef} />
    </section>
  );
}
