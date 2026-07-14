-- 01 — stories: content types (schema-driven), stories, versions, live blog
CREATE SCHEMA IF NOT EXISTS stories;

-- ─────────────────────────────────────────────────────────────────
-- Content types are DATA. Admins create them; no code, no deploy.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE stories.content_types (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id  uuid NOT NULL,               -- soft ref → core.publications
  slug            text NOT NULL,               -- 'movie-review'
  label           text NOT NULL,
  current_version int  NOT NULL DEFAULT 1,
  status          text NOT NULL DEFAULT 'active',   -- active | archived
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, slug)
);

-- Definitions are IMMUTABLE: any change creates a new version row.
-- definition: { fields:[{name,type,label,required,queryable,options}],
--               allowedBlocks:[...], template:"..." }  → see 03-field-type-library.md
CREATE TABLE stories.content_type_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type_id uuid NOT NULL REFERENCES stories.content_types(id),
  version         int  NOT NULL,
  definition      jsonb NOT NULL,
  created_by      uuid,                        -- soft ref → staff.users
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_type_id, version)
);

-- ─────────────────────────────────────────────────────────────────
-- The story table. Hybrid model:
--   universal hot fields → real columns; type-specific → custom_fields jsonb.
-- Every story pins (content_type_id, content_type_version) → old stories
-- never break when a type definition changes.
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE stories.stories (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),  -- never reused
  publication_id       uuid NOT NULL,
  content_type_id      uuid NOT NULL REFERENCES stories.content_types(id),
  content_type_version int  NOT NULL,

  headline           text NOT NULL DEFAULT '',
  slug               text,                     -- UNIQUE below; NULL while drafting
  status             text NOT NULL DEFAULT 'draft',  -- workflow.states.slug (text, NOT enum)
  primary_section_id uuid,                     -- soft ref → taxonomy.sections

  body          jsonb NOT NULL DEFAULT '{"type":"doc","content":[]}',  -- ProseMirror doc
  custom_fields jsonb NOT NULL DEFAULT '{}',   -- type-specific: rating, movieName...
  seo           jsonb NOT NULL DEFAULT '{}',   -- meta title/desc, canonical, social card

  scheduled_at       timestamptz,
  embargo_until      timestamptz,
  first_published_at timestamptz,
  published_at       timestamptz,              -- latest publish
  created_by         uuid,                     -- soft ref → staff.users
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,              -- soft delete

  UNIQUE (publication_id, slug)
);

-- Newsroom-query indexes (owner's priority: query performance)
CREATE INDEX idx_stories_pub_status  ON stories.stories (publication_id, status, updated_at DESC);
CREATE INDEX idx_stories_pub_section ON stories.stories (publication_id, primary_section_id, published_at DESC);
CREATE INDEX idx_stories_scheduled   ON stories.stories (scheduled_at)
  WHERE scheduled_at IS NOT NULL AND published_at IS NULL;
CREATE INDEX idx_stories_custom_gin  ON stories.stories USING gin (custom_fields jsonb_path_ops);

-- "Queryable field" mechanism: when a field is flagged queryable in its
-- content-type definition, the app creates an online expression index like:
--
--   CREATE INDEX CONCURRENTLY idx_stories_cf_rating
--     ON stories.stories ( ((custom_fields->>'rating')::numeric) )
--     WHERE custom_fields ? 'rating';
--
-- No table rewrite, no migration file — flexibility + speed together.

-- ─────────────────────────────────────────────────────────────────
-- Full-snapshot version history (rollback = restore snapshot;
-- diff = compare two snapshots at read time)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE stories.story_versions (
  id         bigserial PRIMARY KEY,
  story_id   uuid NOT NULL REFERENCES stories.stories(id),
  version    int  NOT NULL,
  snapshot   jsonb NOT NULL,   -- full editable state: headline, body, custom_fields, seo...
  created_by uuid,             -- soft ref → staff.users
  note       text,             -- 'submitted for review', 'copy edit'...
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (story_id, version)
);

-- ─────────────────────────────────────────────────────────────────
-- Live blog: container story + entry stream. `seq` is the polling cursor:
--   WHERE story_id=$1 AND seq>$2 AND status='published' ORDER BY seq
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE stories.live_entries (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id       uuid NOT NULL REFERENCES stories.stories(id),
  publication_id uuid NOT NULL,
  seq            bigint GENERATED ALWAYS AS IDENTITY,  -- monotonic cursor
  body           jsonb NOT NULL,                       -- ProseMirror blocks
  status         text NOT NULL DEFAULT 'draft',        -- draft | published | deleted
  pinned         boolean NOT NULL DEFAULT false,
  key_event      boolean NOT NULL DEFAULT false,
  author_id      uuid,                                 -- soft ref → staff.users
  published_at   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_live_cursor ON stories.live_entries (story_id, seq)
  WHERE status = 'published';

-- ─────────────────────────────────────────────────────────────────
-- Associations & corrections
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE stories.story_bylines (
  story_id uuid NOT NULL REFERENCES stories.stories(id),
  staff_id uuid NOT NULL,            -- soft ref → staff.users
  role     text NOT NULL DEFAULT 'author',   -- author | photographer | ...
  position int  NOT NULL DEFAULT 0,
  PRIMARY KEY (story_id, staff_id, role)
);
CREATE INDEX idx_bylines_staff ON stories.story_bylines (staff_id);

CREATE TABLE stories.story_tags (
  story_id uuid NOT NULL REFERENCES stories.stories(id),
  tag_id   uuid NOT NULL,            -- soft ref → taxonomy.tags
  PRIMARY KEY (story_id, tag_id)
);
CREATE INDEX idx_story_tags_tag ON stories.story_tags (tag_id);

CREATE TABLE stories.related_stories (
  story_id         uuid NOT NULL REFERENCES stories.stories(id),
  related_story_id uuid NOT NULL REFERENCES stories.stories(id),
  position         int  NOT NULL DEFAULT 0,
  PRIMARY KEY (story_id, related_story_id)
);

-- Reader-visible corrections log for published stories
CREATE TABLE stories.corrections (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id   uuid NOT NULL REFERENCES stories.stories(id),
  note       text NOT NULL,
  public     boolean NOT NULL DEFAULT true,
  created_by uuid,                   -- soft ref → staff.users
  created_at timestamptz NOT NULL DEFAULT now()
);

-- NOTE (by design, not omissions):
--  * Editing locks & presence live in Redis (ephemeral), not here.
--  * References inside `body` store IDs only:
--      {type:"image",    attrs:{assetId:"…"}}   → resolved by Delivery
--      {type:"storyRef", attrs:{storyId:"…"}}   → resolved by Delivery
--    Content never stores URLs/credits → references never break content.
