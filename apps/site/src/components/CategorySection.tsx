import Link from "next/link";
import type { CardStory } from "../lib/adapters";
import { sectionHref } from "../lib/sections";
import { ArticleCard } from "./ArticleCard";

export type CategorySectionProps = {
  title: string;
  stories: CardStory[];
  slug: string;
  columns?: number;
  hideHeader?: boolean;
  fullPage?: boolean;
};

export function CategorySection({
  title,
  stories,
  slug,
  columns = 4,
  hideHeader = false,
  fullPage = false,
}: CategorySectionProps) {
  if (!stories || stories.length === 0) return null;

  const featured = stories[0]!;
  const sidebar = stories.slice(1, 5);
  const grid = fullPage ? stories.slice(5) : stories.slice(5, 5 + columns);

  return (
    <section
      className={`category-section${fullPage ? " category-section--page" : ""}`}
    >
      <div className="container">
        {!hideHeader && (
          <div className="category-section-header">
            <Link href={sectionHref(slug)} className="category-section-title">
              {title}
              <span className="category-section-chevron" aria-hidden="true">
                »
              </span>
            </Link>
          </div>
        )}

        <div className="category-section-top">
          <Link href={featured.href} className="category-featured">
            <div className="category-featured-image-wrap">
              {featured.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={featured.imageUrl}
                  alt={featured.headline}
                  className="category-featured-image"
                  loading="lazy"
                />
              ) : null}
            </div>
            <h3 className="category-featured-title">{featured.headline}</h3>
            {featured.dek ? (
              <p className="category-featured-summary">{featured.dek}</p>
            ) : null}
          </Link>

          {sidebar.length > 0 ? (
            <div className="category-sidebar-list">
              {sidebar.map((story) => (
                <Link
                  key={story.id}
                  href={story.href}
                  className="category-list-item"
                >
                  {story.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={story.imageUrl}
                      alt={story.headline}
                      className="category-list-thumb"
                      loading="lazy"
                    />
                  ) : null}
                  <div className="category-list-content">
                    <h4 className="category-list-title">{story.headline}</h4>
                    <span className="category-list-time">{story.timeAgo}</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </div>

        {grid.length > 0 ? (
          <div
            className="category-section-grid"
            style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
          >
            {grid.map((story) => (
              <ArticleCard key={story.id} story={story} variant="grid" />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
