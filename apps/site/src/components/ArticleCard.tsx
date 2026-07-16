import Link from "next/link";
import type { CardStory } from "../lib/adapters";

export type ArticleCardProps = {
  story: CardStory | null | undefined;
  showImage?: boolean;
  variant?: "card" | "grid" | "list";
};

export function ArticleCard({
  story,
  showImage = true,
  variant = "card",
}: ArticleCardProps) {
  if (!story) return null;

  if (variant === "grid") {
    return (
      <Link href={story.href} className="article-grid-card">
        {showImage && story.imageUrl ? (
          <div className="article-grid-image-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={story.imageUrl}
              alt={story.headline}
              className="article-grid-image"
              loading="lazy"
            />
          </div>
        ) : null}
        <h3 className="article-grid-title">{story.headline}</h3>
      </Link>
    );
  }

  if (variant === "list") {
    return (
      <Link href={story.href} className="list-article">
        {showImage && story.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={story.imageUrl}
            alt={story.headline}
            className="list-article-image"
            loading="lazy"
          />
        ) : null}
        <div className="list-article-content">
          <h3 className="list-article-title">{story.headline}</h3>
          <span className="list-article-time">{story.timeAgo}</span>
        </div>
      </Link>
    );
  }

  return (
    <Link href={story.href} className="article-card">
      {showImage && story.imageUrl ? (
        <div className="article-card-image-wrapper">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={story.imageUrl}
            alt={story.headline}
            className="article-card-image"
            loading="lazy"
          />
        </div>
      ) : null}
      <div className="article-card-body">
        <h3 className="article-card-title">{story.headline}</h3>
        <span className="article-card-time">{story.timeAgo}</span>
      </div>
    </Link>
  );
}
