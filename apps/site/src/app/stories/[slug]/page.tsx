import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BodyRenderer } from "../../../components/blocks/BodyRenderer";
import { CoralComments } from "../../../components/comments/CoralComments";
import { LiveTimeline } from "../../../components/live/LiveTimeline";
import { formatBengaliDate, timeAgoBengali } from "../../../lib/bn-date";
import { fetchStory } from "../../../lib/delivery";

type Props = { params: Promise<{ slug: string }> };

function siteBaseUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await fetchStory(slug);
  if (!story) return { title: "সংবাদ পাওয়া যায়নি — দৈনিক সংবাদ" };

  const title =
    (story.seo?.metaTitle as string | undefined) ??
    (story.seo?.title as string | undefined) ??
    story.headline;
  const description =
    (story.seo?.metaDescription as string | undefined) ??
    (story.seo?.description as string | undefined) ??
    (story.customFields?.dek as string | undefined);

  return {
    title: `${title} — দৈনিক সংবাদ`,
    description,
    openGraph: {
      title: story.headline,
      description: description ?? "",
      type: "article",
      locale: "bn_BD",
    },
  };
}

export default async function StoryPage({ params }: Props) {
  const { slug } = await params;
  const story = await fetchStory(slug);
  if (!story) notFound();

  const dek =
    (story.customFields?.dek as string | undefined) ??
    (story.seo?.metaDescription as string | undefined) ??
    (story.seo?.description as string | undefined);
  const commentsEnabled = story.commentsEnabled ?? true;
  const storyUrl = `${siteBaseUrl()}/stories/${slug}`;
  const publishedLabel = story.publishedAt
    ? formatBengaliDate(story.publishedAt)
    : null;
  const agoLabel = story.publishedAt
    ? timeAgoBengali(story.publishedAt)
    : null;
  const authors = story.bylines.map((b) => b.display).filter(Boolean);

  return (
    <>
      <article className="article-detail">
        <h1 className="article-detail-title">{story.headline}</h1>

        {dek ? <p className="article-detail-summary">{dek}</p> : null}

        <div className="article-detail-meta">
          {authors.length > 0 ? (
            <span className="article-detail-author">{authors.join(", ")}</span>
          ) : null}
          {publishedLabel ? <span>{publishedLabel}</span> : null}
          {agoLabel ? <span>{agoLabel}</span> : null}
        </div>

        <div className="article-detail-body">
          <BodyRenderer doc={story.body} />
        </div>
      </article>

      <LiveTimeline slug={slug} />
      <CoralComments
        storyId={story.id}
        storySlug={slug}
        storyUrl={storyUrl}
        enabled={commentsEnabled}
      />
    </>
  );
}
