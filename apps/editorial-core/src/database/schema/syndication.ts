import { jsonb, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { storiesSchema } from "./stories";

export const syndicationRuns = storiesSchema.table("syndication_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  sourceName: text("source_name").notNull(),
  mode: text("mode").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  status: text("status").notNull().default("running"),
  stats: jsonb("stats").notNull().default({}),
  triggeredBy: text("triggered_by"),
});
