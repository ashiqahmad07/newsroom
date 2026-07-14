import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

/**
 * Applies ./drizzle/*.sql in filename order as the initial migration set
 * (locked: 02-database/*.sql + seed + grants).
 *
 * Tracks applied files in public.schema_migrations so re-runs are idempotent.
 * Editorial Core is the sole owner of migrations — Go services never run this.
 *
 * Run from apps/editorial-core (pnpm --filter @newsroom/editorial-core db:migrate).
 */

const MIGRATIONS_DIR = path.resolve(process.cwd(), "drizzle");

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable";

async function ensureMigrationsTable(client: pg.Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      id          bigserial PRIMARY KEY,
      filename    text NOT NULL UNIQUE,
      applied_at  timestamptz NOT NULL DEFAULT now(),
      checksum    text NOT NULL
    );
  `);
}

function checksum(sql: string): string {
  // Simple durable checksum — FNV-1a 32-bit hex (no crypto dep for migrate).
  let hash = 0x811c9dc5;
  for (let i = 0; i < sql.length; i++) {
    hash ^= sql.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

async function main(): Promise<void> {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  try {
    await client.query("SELECT pg_advisory_lock($1)", [872514001]);
    await ensureMigrationsTable(client);

    // pgcrypto / gen_random_uuid — available built-in on PG13+ via pgcrypto
    // or as core on PG13+. Prefer extension for portability.
    await client.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    const files = (await readdir(MIGRATIONS_DIR))
      .filter((f) => f.endsWith(".sql"))
      .sort();

    if (files.length === 0) {
      throw new Error(`No .sql files found in ${MIGRATIONS_DIR}`);
    }

    const { rows: applied } = await client.query<{
      filename: string;
      checksum: string;
    }>(`SELECT filename, checksum FROM public.schema_migrations`);
    const appliedMap = new Map(applied.map((r) => [r.filename, r.checksum]));

    console.log(`Migrations dir: ${MIGRATIONS_DIR}`);
    console.log(`Already applied: ${appliedMap.size}`);

    for (const file of files) {
      const full = path.join(MIGRATIONS_DIR, file);
      const sql = await readFile(full, "utf8");
      const sum = checksum(sql);
      const prev = appliedMap.get(file);

      if (prev) {
        if (prev !== sum) {
          throw new Error(
            `Checksum mismatch for ${file}: DB=${prev} disk=${sum}. ` +
              `Applied migrations are immutable — create a new file instead.`,
          );
        }
        console.log(`  skip  ${file}`);
        continue;
      }

      console.log(`  apply ${file}`);
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          `INSERT INTO public.schema_migrations (filename, checksum) VALUES ($1, $2)`,
          [file, sum],
        );
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }

    console.log("Migrations complete.");
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [872514001]).catch(() => undefined);
    await client.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
