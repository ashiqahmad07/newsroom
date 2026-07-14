import {
  bigint,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const publishingSchema = pgSchema("publishing");

export const outbox = publishingSchema.table("outbox", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  eventType: text("event_type").notNull(),
  eventVersion: integer("event_version").notNull().default(1),
  aggregateType: text("aggregate_type").notNull(),
  aggregateId: uuid("aggregate_id").notNull(),
  publicationId: uuid("publication_id").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  attempts: integer("attempts").notNull().default(0),
});

export const redirects = publishingSchema.table("redirects", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  fromPath: text("from_path").notNull(),
  toPath: text("to_path"),
  storyId: uuid("story_id"),
  httpCode: integer("http_code").notNull().default(301),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Consumer idempotency — PK (consumer_name, event_id). */
export const processedEvents = publishingSchema.table(
  "processed_events",
  {
    consumerName: text("consumer_name").notNull(),
    eventId: bigint("event_id", { mode: "number" }).notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.consumerName, t.eventId] })],
);
