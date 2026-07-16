import Link from "next/link";
import type { Alert } from "../lib/delivery";
import { alertsToTickerItems } from "../lib/adapters";

export function BreakingNewsTicker({ alerts }: { alerts: Alert[] }) {
  const stories = alertsToTickerItems(alerts);
  if (stories.length === 0) return null;

  const items = [...stories, ...stories];

  return (
    <div className="ticker-wrapper">
      <div className="ticker-label">সর্বশেষ</div>
      <div className="ticker-track">
        {items.map((story, i) => (
          <Link
            key={`${story.id}-${i}`}
            href={story.href}
            className="ticker-item"
          >
            {story.headline}
          </Link>
        ))}
      </div>
    </div>
  );
}
