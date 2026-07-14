import { defineConfig } from "drizzle-kit";

/**
 * Drizzle owns the query-layer schema (generated later via introspect).
 * Initial DDL = ordered SQL files in ./drizzle (copied from the locked spec).
 * See src/database/migrate.ts for the production migration runner.
 */
export default defineConfig({
  schema: "./src/database/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable",
  },
  schemaFilter: [
    "core",
    "stories",
    "taxonomy",
    "curation",
    "media",
    "workflow",
    "staff",
    "publishing",
    "audit",
  ],
  strict: true,
  verbose: true,
});
