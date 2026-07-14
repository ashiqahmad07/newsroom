-- Seed: one publication + default workflow (05-implementation-plan.md)
-- Idempotent: safe to re-run on a fresh DB only via migration journal (runs once).

-- 1) Default publication
INSERT INTO core.publications (id, slug, name, domains, locale, theme, settings)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  'main',
  'Main Publication',
  '["localhost"]'::jsonb,
  'bn',
  '{}'::jsonb,
  '{}'::jsonb
)
ON CONFLICT (slug) DO NOTHING;

-- 2) Default editorial workflow
INSERT INTO workflow.workflows (id, publication_id, name, is_default)
VALUES (
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001',
  'default',
  true
)
ON CONFLICT (id) DO NOTHING;

-- States: draft → review → published
INSERT INTO workflow.states (id, workflow_id, slug, label, category, position) VALUES
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000010', 'draft',     'Draft',     'draft',       0),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000010', 'review',    'In Review', 'in_progress', 1),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000010', 'published', 'Published', 'published',   2)
ON CONFLICT (workflow_id, slug) DO NOTHING;

-- Transitions (permissions from 04-rbac-map.md)
INSERT INTO workflow.transitions (id, workflow_id, from_state_id, to_state_id, required_permission, guards) VALUES
  (
    '00000000-0000-4000-8000-000000000021',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000011', -- draft
    '00000000-0000-4000-8000-000000000012', -- review
    'story.submit',
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000022',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000012', -- review
    '00000000-0000-4000-8000-000000000011', -- draft (send back)
    'story.edit.any',
    '{}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000023',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000012', -- review
    '00000000-0000-4000-8000-000000000013', -- published
    'story.publish',
    '{"requiresChecklist": true}'::jsonb
  ),
  (
    '00000000-0000-4000-8000-000000000024',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000013', -- published
    '00000000-0000-4000-8000-000000000011', -- draft (unpublish)
    'story.unpublish',
    '{}'::jsonb
  )
ON CONFLICT (workflow_id, from_state_id, to_state_id) DO NOTHING;

-- Homepage collection stub (curation surface needs a root)
INSERT INTO curation.collections (id, publication_id, slug, name, type, metadata, status)
VALUES (
  '00000000-0000-4000-8000-000000000030',
  '00000000-0000-4000-8000-000000000001',
  'home',
  'Homepage',
  'manual',
  '{}'::jsonb,
  'active'
)
ON CONFLICT (publication_id, slug) DO NOTHING;
