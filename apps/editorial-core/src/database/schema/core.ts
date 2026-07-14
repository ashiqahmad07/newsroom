import { jsonb, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const coreSchema = pgSchema("core");

export const publications = coreSchema.table("publications", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  domains: jsonb("domains").notNull().default([]),
  locale: text("locale").notNull().default("bn"),
  theme: jsonb("theme").notNull().default({}),
  settings: jsonb("settings").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
