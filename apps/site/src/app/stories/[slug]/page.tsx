import { notFound } from "next/navigation";
import { BodyRenderer } from "../../../components/blocks/BodyRenderer";
import { CoralComments } from "../../../components/comments/CoralComments";
import { LiveTimeline } from "../../../components/live/LiveTimeline";
import { fetchStory } from "../../../lib/delivery";

type Props = { params: Promise<{ slug: string }> };

function siteBaseUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";
}

export default async function StoryPage({ params }: Props) {
  const { slug } = await params;
  const story = await fetchStory(slug);
  if (!story) notFound();

  const seoTitle =
    (story.seo?.title as string | undefined) ?? story.headline;
  const seoDescription = story.seo?.description as string | undefined;
  const commentsEnabled = story.commentsEnabled ?? true;
  const storyUrl = `${siteBaseUrl()}/stories/${slug}`;

  return (
    <main
      style={{ fontFamily: "system-ui", maxWidth: 720, margin: "0 auto", padding: "2rem" }}
    >
      <article>
        <header>
          <h1>{story.headline}</h1>
          {story.bylines.length > 0 && (
            <p style={{ color: "#555" }}>
              {story.bylines.map((b: { display: string }) => b.display).join(", ")}
            </p>
          )}
          {seoDescription && (
            <p style={{ color: "#666", fontSize: "1.1rem" }}>{seoDescription}</p>
          )}
        </header>
        <BodyRenderer doc={story.body} />
      </article>
      <LiveTimeline slug={slug} />
      <CoralComments
        storyId={story.id}
        storySlug={slug}
        storyUrl={storyUrl}
        enabled={commentsEnabled}
      />
      <meta itemProp="name" content={seoTitle} />
    </main>
  );
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const story = await fetchStory(slug);
  if (!story) return { title: "Not found" };
  return {
    title: (story.seo?.title as string) ?? story.headline,
    description: story.seo?.description as string | undefined,
  };
}
