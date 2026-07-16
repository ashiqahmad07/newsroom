-- 12 — Internal editorial notes on stories (not public / not Coral)
CREATE TABLE IF NOT EXISTS stories.story_notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id        uuid NOT NULL REFERENCES stories.stories(id),
  publication_id  uuid NOT NULL,
  parent_id       uuid REFERENCES stories.story_notes(id),
  body            text NOT NULL,
  author_id       uuid,                       -- soft ref → staff.users
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_story_notes_story
  ON stories.story_notes (story_id, created_at DESC)
  WHERE deleted_at IS NULL;
