import { notFound } from "next/navigation";
import { CategorySection } from "../../../components/CategorySection";
import { toCardPropsList, type TeaserLike } from "../../../lib/adapters";
import { fetchCollection, fetchSectionStories } from "../../../lib/delivery";
import { getSectionBySlug } from "../../../lib/sections";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 30;

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const section = getSectionBySlug(slug);
  const collection = await fetchCollection(`section-${slug}`);
  const title = section?.nameBn ?? collection?.name ?? slug;
  return {
    title: `${title} — দৈনিক সংবাদ`,
    description: `${title} বিভাগের সর্বশেষ সংবাদ`,
  };
}

export default async function SectionPage({ params }: Props) {
  const { slug } = await params;
  const section = getSectionBySlug(slug);
  const collection = await fetchCollection(`section-${slug}`, 3, { noStore: true });
  if (!collection && !section) notFound();

  const title = section?.nameBn ?? collection?.name ?? slug;
  let teasers =
    collection?.items
      .filter((i) => i.itemType === "story" && i.story)
      .map((i) => i.story!) ?? [];

  if (teasers.length === 0) {
    teasers = await fetchSectionStories(slug);
  }

  const stories = toCardPropsList(teasers as TeaserLike[]);

  return (
    <>
      <section className="section-block">
        <div className="container">
          <div className="category-section-header">
            <h1 className="category-section-title">{title}</h1>
          </div>
        </div>
      </section>

      {stories.length > 0 ? (
        <CategorySection
          title={title}
          stories={stories}
          slug={slug}
          columns={4}
          hideHeader
          fullPage
        />
      ) : (
        <section className="section-block">
          <div
            className="container"
            style={{
              textAlign: "center",
              padding: "48px 0",
              color: "var(--text-tertiary)",
            }}
          >
            <p>এই বিভাগে এখনও কোনো সংবাদ নেই।</p>
          </div>
        </section>
      )}
    </>
  );
}
