import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const storiesSchema = pgSchema("stories");

export const contentTypes = storiesSchema.table("content_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  slug: text("slug").notNull(),
  label: text("label").notNull(),
  currentVersion: integer("current_version").notNull().default(1),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contentTypeVersions = storiesSchema.table("content_type_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  contentTypeId: uuid("content_type_id")
    .notNull()
    .references(() => contentTypes.id),
  version: integer("version").notNull(),
  definition: jsonb("definition").notNull(),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const stories = storiesSchema.table("stories", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  contentTypeId: uuid("content_type_id")
    .notNull()
    .references(() => contentTypes.id),
  contentTypeVersion: integer("content_type_version").notNull(),
  headline: text("headline").notNull().default(""),
  slug: text("slug"),
  status: text("status").notNull().default("draft"),
  primarySectionId: uuid("primary_section_id"),
  body: jsonb("body").notNull().default({ type: "doc", content: [] }),
  customFields: jsonb("custom_fields").notNull().default({}),
  seo: jsonb("seo").notNull().default({}),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  embargoUntil: timestamp("embargo_until", { withTimezone: true }),
  firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  sourceName: text("source_name"),
  sourceRef: text("source_ref"),
  sourceUrl: text("source_url"),
});

export const storyVersions = storiesSchema.table("story_versions", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  version: integer("version").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  createdBy: uuid("created_by"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const storyBylines = storiesSchema.table("story_bylines", {
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  staffId: uuid("staff_id").notNull(),
  role: text("role").notNull().default("author"),
  position: integer("position").notNull().default(0),
});

export const storyTags = storiesSchema.table("story_tags", {
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  tagId: uuid("tag_id").notNull(),
});

export const relatedStories = storiesSchema.table("related_stories", {
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  relatedStoryId: uuid("related_story_id")
    .notNull()
    .references(() => stories.id),
  position: integer("position").notNull().default(0),
});

export const liveEntries = storiesSchema.table("live_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  publicationId: uuid("publication_id").notNull(),
  seq: bigint("seq", { mode: "number" }).generatedAlwaysAsIdentity(),
  body: jsonb("body").notNull(),
  status: text("status").notNull().default("draft"),
  pinned: boolean("pinned").notNull().default(false),
  keyEvent: boolean("key_event").notNull().default(false),
  authorId: uuid("author_id"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Staff-only editorial notes (threaded). Not Coral / not public. */
export const storyNotes = storiesSchema.table("story_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  storyId: uuid("story_id")
    .notNull()
    .references(() => stories.id),
  publicationId: uuid("publication_id").notNull(),
  parentId: uuid("parent_id"),
  body: text("body").notNull(),
  authorId: uuid("author_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});
