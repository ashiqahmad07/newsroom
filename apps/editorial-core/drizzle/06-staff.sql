-- 06 — staff: newsroom profiles + RBAC anchor.
-- AuthN = Keycloak (staff realm). This module = profile + authorization data.
CREATE SCHEMA IF NOT EXISTS staff;

CREATE TABLE staff.users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keycloak_subject text NOT NULL UNIQUE,     -- 'sub' claim from staff realm — the auth bridge
  display_name     text NOT NULL,
  email            text NOT NULL,
  title            text,
  bio              text,
  avatar_asset_id  uuid,                     -- soft ref → media.assets
  status           text NOT NULL DEFAULT 'active',   -- active | suspended | departed
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff.desks (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  slug           text NOT NULL,
  name           text NOT NULL,              -- 'Sports', 'National', 'Business'
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, slug)
);

-- The locked RBAC shape: user × role × publication × desk.
-- desk_id NULL = publication-wide assignment.
-- Role names & permissions → 04-rbac-map.md (data, enforced in the
-- Editorial Core policy layer; workflow.transitions reference the same
-- permission strings).
CREATE TABLE staff.role_assignments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES staff.users(id),
  publication_id uuid NOT NULL,
  desk_id        uuid REFERENCES staff.desks(id),
  role           text NOT NULL,              -- 'reporter' | 'editor' | ... 
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (user_id, publication_id, desk_id, role)  -- PG15+
);
CREATE INDEX idx_role_assignments_user ON staff.role_assignments (user_id);

-- NOTE: comment moderators are NOT in these tables. Moderation staff live in
-- Coral with Coral's own roles — deliberately outside the newsroom (locked).
