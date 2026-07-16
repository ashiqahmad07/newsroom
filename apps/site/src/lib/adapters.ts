import type { Alert, StoryTeaser } from "./delivery";
import { timeAgoBengali } from "./bn-date";

/** Normalized card props used by Newspaper-ported UI components. */
export type CardStory = {
  id: string;
  headline: string;
  slug: string;
  href: string;
  publishedAt: string | null;
  timeAgo: string;
  imageUrl: string | null;
  dek: string | null;
  sectionSlug: string | null;
  sectionName: string | null;
};

export type TeaserLike = StoryTeaser & {
  dek?: string | null;
  summary?: string | null;
  heroImageUrl?: string | null;
  heroImage?: { url?: string | null } | null;
  section?: { slug?: string; name?: string } | null;
  primarySection?: { slug?: string; name?: string } | null;
};

export function storyHref(slug: string): string {
  return `/stories/${slug}`;
}

export function toCardProps(story: TeaserLike | null | undefined): CardStory | null {
  if (!story?.slug || !story.headline) return null;

  const imageUrl =
    story.heroImageUrl ??
    story.heroImage?.url ??
    null;

  const section = story.section ?? story.primarySection ?? null;

  return {
    id: story.id,
    headline: story.headline,
    slug: story.slug,
    href: storyHref(story.slug),
    publishedAt: story.publishedAt ?? null,
    timeAgo: timeAgoBengali(story.publishedAt),
    imageUrl,
    dek: story.dek ?? story.summary ?? null,
    sectionSlug: section?.slug ?? null,
    sectionName: section?.name ?? null,
  };
}

export function toCardPropsList(
  stories: Array<TeaserLike | null | undefined>,
): CardStory[] {
  return stories
    .map(toCardProps)
    .filter((s): s is CardStory => s != null);
}

export type TickerItem = {
  id: string;
  headline: string;
  href: string;
};

export function alertsToTickerItems(alerts: Alert[]): TickerItem[] {
  return alerts
    .filter((a) => a.headline)
    .map((a) => ({
      id: a.id,
      headline: a.headline,
      href: a.url || "/search",
    }));
}
