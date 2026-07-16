"use client";

import { useEffect, useState } from "react";
import type { CardStory } from "../lib/adapters";
import { HeroSection } from "./HeroSection";

const REFRESH_MS = 60_000;

type HomeRefreshPayload = {
  hero?: CardStory[];
};

export function LiveHeroPanel({
  initialStories = [],
}: {
  initialStories?: CardStory[];
}) {
  const [stories, setStories] = useState(initialStories);

  useEffect(() => {
    setStories(initialStories);
  }, [initialStories]);

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const res = await fetch("/api/home-refresh", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as HomeRefreshPayload;
        if (!cancelled && Array.isArray(data.hero)) {
          setStories(data.hero.slice(0, 4));
        }
      } catch {
        // keep showing current stories
      }
    }

    const timer = setInterval(refresh, REFRESH_MS);
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return <HeroSection stories={stories} />;
}
