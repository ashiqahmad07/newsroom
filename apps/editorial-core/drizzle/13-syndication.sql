-- 13 — syndication: external source identity + import run tracking

ALTER TABLE stories.stories
  ADD COLUMN IF NOT EXISTS source_name text,
  ADD COLUMN IF NOT EXISTS source_ref  text,
  ADD COLUMN IF NOT EXISTS source_url  text;

CREATE UNIQUE INDEX IF NOT EXISTS stories_source_ref_uq
  ON stories.stories (source_name, source_ref)
  WHERE source_ref IS NOT NULL;

CREATE TABLE IF NOT EXISTS stories.syndication_runs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name  text NOT NULL,
  mode         text NOT NULL,
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  status       text NOT NULL DEFAULT 'running',
  stats        jsonb NOT NULL DEFAULT '{}'::jsonb,
  triggered_by text
);

CREATE INDEX IF NOT EXISTS syndication_runs_started_idx
  ON stories.syndication_runs (started_at DESC);

-- Seed Ittefaq category → section taxonomy (idempotent)
INSERT INTO taxonomy.sections (publication_id, slug, name)
SELECT '00000000-0000-4000-8000-000000000001'::uuid, v.slug, v.name
FROM (VALUES
  ('national', 'জাতীয়'),
  ('politics', 'রাজনীতি'),
  ('country', 'সারাদেশ'),
  ('international', 'আন্তর্জাতিক'),
  ('sports', 'খেলা'),
  ('entertainment', 'বিনোদন'),
  ('business', 'বাণিজ্য'),
  ('technology', 'প্রযুক্তি'),
  ('opinion', 'মতামত'),
  ('capital', 'রাজধানী')
) AS v(slug, name)
WHERE NOT EXISTS (
  SELECT 1 FROM taxonomy.sections s
  WHERE s.publication_id = '00000000-0000-4000-8000-000000000001'::uuid
    AND s.slug = v.slug
);
