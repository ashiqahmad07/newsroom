"use client";

import Link from "next/link";
import type { CardStory } from "../lib/adapters";

export function HeroSection({ stories }: { stories: CardStory[] }) {
  if (!stories || stories.length === 0) return null;

  return (
    <section className="hero-carousel-section">
      <div className="container">
        <div className="hero-carousel-grid">
          {stories.map((story) => (
            <Link
              key={story.id}
              href={story.href}
              className="hero-carousel-card"
            >
              <div className="hero-carousel-image-wrap">
                {story.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={story.imageUrl}
                    alt={story.headline}
                    className="hero-carousel-image"
                    loading="lazy"
                  />
                ) : null}
              </div>
              <h2 className="hero-carousel-title">{story.headline}</h2>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
