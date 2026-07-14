-- 02 — taxonomy: sections (nested tree) and tags
CREATE SCHEMA IF NOT EXISTS taxonomy;

CREATE TABLE taxonomy.sections (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id        uuid NOT NULL,
  parent_id             uuid REFERENCES taxonomy.sections(id),  -- nested tree
  slug                  text NOT NULL,
  name                  text NOT NULL,
  description           text,
  seo                   jsonb NOT NULL DEFAULT '{}',
  landing_collection_id uuid,        -- soft ref → curation.collections
                                     -- (creating a section auto-creates its
                                     --  landing collection — Quintype pattern)
  position              int  NOT NULL DEFAULT 0,
  status                text NOT NULL DEFAULT 'active',
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, slug)      -- slugs unique per publication (flat),
                                     -- even for nested sections — keeps URLs simple
);
CREATE INDEX idx_sections_parent ON taxonomy.sections (parent_id);

CREATE TABLE taxonomy.tags (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  slug           text NOT NULL,
  name           text NOT NULL,
  seo            jsonb NOT NULL DEFAULT '{}',
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, slug)
);
