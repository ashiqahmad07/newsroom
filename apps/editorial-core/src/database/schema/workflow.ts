import {
  bigint,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uuid,
  boolean,
} from "drizzle-orm/pg-core";

export const workflowSchema = pgSchema("workflow");

export const workflows = workflowSchema.table("workflows", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull(),
  name: text("name").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workflowStates = workflowSchema.table("states", {
  id: uuid("id").primaryKey().defaultRandom(),
  workflowId: uuid("workflow_id")
    .notNull()
    .references(() => workflows.id),
  slug: text("slug").notNull(),
  label: text("label").notNull(),
  category: text("category").notNull(),
  position: integer("position").notNull().default(0),
});

export const workflowTransitions = workflowSchema.table("transitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  workflowId: uuid("workflow_id")
    .notNull()
    .references(() => workflows.id),
  fromStateId: uuid("from_state_id")
    .notNull()
    .references(() => workflowStates.id),
  toStateId: uuid("to_state_id")
    .notNull()
    .references(() => workflowStates.id),
  requiredPermission: text("required_permission"),
  guards: jsonb("guards").notNull().default({}),
});
