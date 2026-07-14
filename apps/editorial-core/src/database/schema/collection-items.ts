import {
  integer,
  jsonb,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { collections, curationSchema } from "./curation";

export const collectionItems = curationSchema.table("collection_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  collectionId: uuid("collection_id")
    .notNull()
    .references(() => collections.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  itemType: text("item_type").notNull(),
  storyId: uuid("story_id"),
  childCollectionId: uuid("child_collection_id").references(() => collections.id),
  associatedMetadata: jsonb("associated_metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
