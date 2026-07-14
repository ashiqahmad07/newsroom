/**
 * One-time bootstrap: grant admin role to a staff user by Keycloak subject.
 *
 * Usage (after first GET /api/v1/me creates the user row):
 *   BOOTSTRAP_KEYCLOAK_SUB=<sub-from-token> pnpm --filter @newsroom/editorial-core db:bootstrap-admin
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import { roleAssignments, users } from "./schema/staff";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable";
const PUBLICATION_ID =
  process.env.DEFAULT_PUBLICATION_ID ?? "00000000-0000-4000-8000-000000000001";
const SUBJECT = process.env.BOOTSTRAP_KEYCLOAK_SUB;

async function main(): Promise<void> {
  if (!SUBJECT) {
    throw new Error("Set BOOTSTRAP_KEYCLOAK_SUB to the user's Keycloak sub claim");
  }

  const pool = new pg.Pool({ connectionString: DATABASE_URL });
  const db = drizzle(pool, { schema });

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.keycloakSubject, SUBJECT))
      .limit(1);
    if (!user) {
      throw new Error(
        `No staff.users row for subject ${SUBJECT}. Call GET /api/v1/me with a valid token first.`,
      );
    }

    const [assignment] = await db
      .insert(roleAssignments)
      .values({
        userId: user.id,
        publicationId: PUBLICATION_ID,
        role: "admin",
      })
      .onConflictDoNothing()
      .returning();

    if (assignment) {
      console.log(`Granted admin to ${user.email} (${user.id})`);
    } else {
      console.log("Admin assignment already exists");
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
