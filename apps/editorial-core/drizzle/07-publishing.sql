-- 07 — publishing: transactional outbox (the event backbone) + redirects
CREATE SCHEMA IF NOT EXISTS publishing;

-- THE OUTBOX PATTERN (non-negotiable):
--   Business write + outbox INSERT happen in ONE transaction in the
--   Editorial Core. The Go relay polls pending rows (ORDER BY id), publishes
--   the protobuf event, sets published_at. Consumers are idempotent;
--   event_id = outbox id.
CREATE TABLE publishing.outbox (
  id             bigserial PRIMARY KEY,
  event_type     text  NOT NULL,        -- 'story.published', 'live_entry.published', ...
  event_version  int   NOT NULL DEFAULT 1,
  aggregate_type text  NOT NULL,        -- 'story' | 'collection' | 'alert' | 'asset'
  aggregate_id   uuid  NOT NULL,
  publication_id uuid  NOT NULL,
  payload        jsonb NOT NULL,        -- canonical JSON of the protobuf message
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz,           -- set by relay on successful publish
  attempts       int   NOT NULL DEFAULT 0
);
CREATE INDEX idx_outbox_pending ON publishing.outbox (id) WHERE published_at IS NULL;

-- Redirects are first-class (locked): a slug change auto-inserts a row here.
-- Resolved at the edge/delivery layer.
CREATE TABLE publishing.redirects (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  from_path      text NOT NULL,
  to_path        text,                  -- static target, OR:
  story_id       uuid,                  -- soft ref → stories.stories (delivery resolves current URL)
  http_code      int  NOT NULL DEFAULT 301,
  created_by     uuid,                  -- soft ref → staff.users
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (publication_id, from_path)
);
