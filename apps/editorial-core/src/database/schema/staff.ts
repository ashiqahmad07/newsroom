import { pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const staffSchema = pgSchema("staff");

export const users = staffSchema.table("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  keycloakSubject: text("keycloak_subject").notNull().unique(),
  displayName: text("display_name").notNull(),
  email: text("email").notNull(),
  title: text("title"),
  bio: text("bio"),
  avatarAssetId: uuid("avatar_asset_id"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const desks = staffSchema.table("desks", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const roleAssignments = staffSchema.table("role_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  publicationId: uuid("publication_id").notNull(),
  deskId: uuid("desk_id").references(() => desks.id),
  role: text("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
