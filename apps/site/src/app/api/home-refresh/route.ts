import { NextResponse } from "next/server";
import { toCardPropsList, type TeaserLike } from "../../../lib/adapters";
import {
  fetchCollection,
  type CollectionItem,
  type StoryTeaser,
} from "../../../lib/delivery";

export const dynamic = "force-dynamic";

function collectStories(items: CollectionItem[]): StoryTeaser[] {
  const out: StoryTeaser[] = [];
  for (const item of items) {
    if (item.itemType === "story" && item.story) {
      out.push(item.story);
    } else if (item.itemType === "collection" && item.collection?.items) {
      for (const nested of item.collection.items) {
        if (nested.itemType === "story" && nested.story) {
          out.push(nested.story);
        }
      }
    }
  }
  return out;
}

export async function GET() {
  const collection = await fetchCollection("home", 3, { noStore: true });
  const teasers = collectStories(collection?.items ?? []);
  const hero = toCardPropsList(teasers as TeaserLike[]).slice(0, 4);
  return NextResponse.json({ hero });
}
