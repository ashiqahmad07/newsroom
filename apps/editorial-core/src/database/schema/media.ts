import {
  bigint,
  integer,
  jsonb,
  numeric,
  pgSchema,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const mediaSchema = pgSchema("media");

export const assets = mediaSchema.table("assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  kind: text("kind").notNull(),
  storageKey: text("storage_key").notNull(),
  cfImagesId: text("cf_images_id"),
  cfStreamId: text("cf_stream_id"),
  mime: text("mime"),
  bytes: bigint("bytes", { mode: "number" }),
  width: integer("width"),
  height: integer("height"),
  durationSeconds: numeric("duration_seconds"),
  focalPoint: jsonb("focal_point"),
  credit: text("credit"),
  caption: text("caption"),
  altText: text("alt_text"),
  rights: jsonb("rights").notNull().default({}),
  status: text("status").notNull().default("processing"),
  checksum: text("checksum"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});
