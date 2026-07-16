import Link from "next/link";
import type { CardStory } from "../lib/adapters";
import { sectionHref } from "../lib/sections";

export type ListSectionProps = {
  titleA: string;
  storiesA: CardStory[];
  slugA: string;
  titleB: string;
  storiesB: CardStory[];
  slugB: string;
};

export function ListSection({
  titleA,
  storiesA,
  slugA,
  titleB,
  storiesB,
  slugB,
}: ListSectionProps) {
  return (
    <section className="section-block">
      <div className="container">
        <div className="two-col-sections">
          <div>
            <div className="section-header">
              <h2 className="section-title">{titleA}</h2>
              <Link href={sectionHref(slugA)} className="section-more">
                আরও পড়ুন →
              </Link>
            </div>
            {storiesA?.map((story) => (
              <Link key={story.id} href={story.href} className="list-article">
                {story.imageUrl ? (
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
            ))}
          </div>

          <div>
            <div className="section-header">
              <h2 className="section-title">{titleB}</h2>
              <Link href={sectionHref(slugB)} className="section-more">
                আরও পড়ুন →
              </Link>
            </div>
            {storiesB?.map((story) => (
              <Link key={story.id} href={story.href} className="list-article">
                {story.imageUrl ? (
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
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
