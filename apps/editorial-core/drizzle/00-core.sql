-- 00 — core: platform-level entities
CREATE SCHEMA IF NOT EXISTS core;

-- Day 1: exactly ONE row. Every content table carries publication_id
-- referencing this (soft ref — no cross-schema FK, see README rule 2).
CREATE TABLE core.publications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,            -- 'main'
  name       text NOT NULL,
  domains    jsonb NOT NULL DEFAULT '[]',     -- ["example.com"]
  locale     text  NOT NULL DEFAULT 'bn',     -- primary locale
  theme      jsonb NOT NULL DEFAULT '{}',
  settings   jsonb NOT NULL DEFAULT '{}',     -- navigation menus, misc site config (day 1)
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
