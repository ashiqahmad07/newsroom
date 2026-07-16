import { LiveHeroPanel } from "../components/LiveHeroPanel";
import { CategorySection } from "../components/CategorySection";
import {
  toCardPropsList,
  type CardStory,
  type TeaserLike,
} from "../lib/adapters";
import {
  fetchCollection,
  type CollectionItem,
  type CollectionTree,
  type StoryTeaser,
} from "../lib/delivery";
import { SECTIONS } from "../lib/sections";

export const revalidate = 30;

function collectDirectStories(items: CollectionItem[]): StoryTeaser[] {
  const out: StoryTeaser[] = [];
  for (const item of items) {
    if (item.itemType === "story" && item.story) out.push(item.story);
  }
  return out;
}

type HomeSection = {
  slug: string;
  title: string;
  stories: CardStory[];
  columns?: number;
};

function childCollectionSections(home: CollectionTree): HomeSection[] {
  const sections: HomeSection[] = [];
  for (const item of home.items) {
    if (item.itemType !== "collection" || !item.collection) continue;
    const teasers = collectDirectStories(item.collection.items);
    const slug =
      item.collection.slug.replace(/^section-/, "") || item.collection.slug;
    sections.push({
      slug,
      title: item.collection.name,
      stories: toCardPropsList(teasers as TeaserLike[]),
      columns: 4,
    });
  }
  return sections;
}

async function fallbackSections(
  excludeIds: Set<string>,
): Promise<HomeSection[]> {
  const results: HomeSection[] = [];
  for (const sec of SECTIONS.slice(0, 7)) {
    const col = await fetchCollection(`section-${sec.slug}`);
    if (!col) continue;
    const teasers = collectDirectStories(col.items).filter(
      (t) => !excludeIds.has(t.id),
    );
    if (teasers.length === 0) continue;
    results.push({
      slug: sec.slug,
      title: sec.nameBn,
      stories: toCardPropsList(teasers as TeaserLike[]),
      columns: 4,
    });
  }
  return results;
}

export default async function HomePage() {
  const collection = await fetchCollection("home");

  const directStories = collection
    ? collectDirectStories(collection.items)
    : [];
  const hero = toCardPropsList(directStories as TeaserLike[]).slice(0, 4);
  const heroIds = new Set(hero.map((s) => s.id));

  let sections: HomeSection[] = collection
    ? childCollectionSections(collection)
    : [];

  if (sections.length === 0) {
    sections = await fallbackSections(heroIds);
  }

  // If still empty but we have leftover home stories, show as one section
  if (sections.length === 0 && directStories.length > 4) {
    sections = [
      {
        slug: "home",
        title: "সর্বশেষ",
        stories: toCardPropsList(
          directStories.slice(4) as TeaserLike[],
        ),
      },
    ];
  }

  const isEmpty = hero.length === 0 && sections.every((s) => s.stories.length === 0);

  return (
    <>
      <LiveHeroPanel initialStories={hero} />

      {sections.map((sec) => (
        <CategorySection
          key={sec.slug}
          title={sec.title}
          stories={sec.stories}
          slug={sec.slug}
          columns={sec.columns ?? 4}
        />
      ))}

      {isEmpty ? (
        <section className="section-block">
          <div
            className="container"
            style={{
              textAlign: "center",
              padding: "64px 0",
              color: "var(--text-tertiary)",
            }}
          >
            <p style={{ fontSize: "1.0625rem", marginBottom: 8 }}>
              এখনও কোনো প্রকাশিত সংবাদ নেই।
            </p>
          </div>
        </section>
      ) : null}
    </>
  );
}
