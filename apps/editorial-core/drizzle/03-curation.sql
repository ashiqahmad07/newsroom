-- 03 — curation: recursive collections (Quintype-style), breaking alerts
CREATE SCHEMA IF NOT EXISTS curation;

-- A page IS a collection (home = collection 'home'; section pages point at
-- their landing collection). Collections nest recursively via items.
CREATE TABLE curation.collections (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  slug           text NOT NULL,
  name           text NOT NULL,
  type           text NOT NULL DEFAULT 'manual',   -- manual | automated
  rules          jsonb,          -- automated only: {sectionId, tagIds, sort, limit}
  metadata       jsonb NOT NULL DEFAULT '{}',      -- SEO, cacheTagRules
  status         text NOT NULL DEFAULT 'active',
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, slug)
);

-- The Quintype mechanism, made explicit:
--  * an item is a story OR a child collection (recursive tree)
--  * layout + options + limits live in item-level associated_metadata:
--      { "layout": "FourColGrid",
--        "options": { "colorScheme": "dark" },
--        "storyLimit": 8,
--        "nestedLimit": [2, null, 3, 4] }   -- position-wise; null = story slot
--  * Delivery resolves the tree depth-limited, applying these limits,
--    so only what renders is fetched.
CREATE TABLE curation.collection_items (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id       uuid NOT NULL REFERENCES curation.collections(id) ON DELETE CASCADE,
  position            int  NOT NULL,
  item_type           text NOT NULL,                -- 'story' | 'collection'
  story_id            uuid,                         -- soft ref → stories.stories
  child_collection_id uuid REFERENCES curation.collections(id),
  associated_metadata jsonb NOT NULL DEFAULT '{}',
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (collection_id, position),
  CHECK (
    (item_type = 'story'      AND story_id IS NOT NULL AND child_collection_id IS NULL) OR
    (item_type = 'collection' AND child_collection_id IS NOT NULL AND story_id IS NULL)
  )
);
CREATE INDEX idx_citems_story ON curation.collection_items (story_id);
CREATE INDEX idx_citems_child ON curation.collection_items (child_collection_id);
-- Cycle prevention (a collection containing itself/an ancestor) is enforced
-- in the application layer on item insert/update.

-- Breaking alert: standalone object — may exist BEFORE any story.
-- Publish pipeline order (enforced by workers): site-flags purge →
-- cache-warm target URL → THEN push fan-out (idempotency key = alert id).
CREATE TABLE curation.alerts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  headline       text NOT NULL,
  level          text NOT NULL DEFAULT 'breaking',  -- flash | breaking | developing
  url            text,                              -- attach story/liveblog later
  status         text NOT NULL DEFAULT 'draft',     -- draft | live | expired | retracted
  starts_at      timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz,
  created_by     uuid,                              -- soft ref → staff.users
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_alerts_live ON curation.alerts (publication_id, status)
  WHERE status = 'live';
