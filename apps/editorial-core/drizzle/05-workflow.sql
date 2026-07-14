-- 05 — workflow: states & transitions are DATA (admin-configurable).
-- stories.stories.status stores workflow.states.slug (text — validated in app).
CREATE SCHEMA IF NOT EXISTS workflow;

CREATE TABLE workflow.workflows (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL,
  name           text NOT NULL,
  is_default     boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workflow.states (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES workflow.workflows(id),
  slug        text NOT NULL,            -- 'draft' | 'review' | 'published' | ...
  label       text NOT NULL,
  category    text NOT NULL,            -- system semantics: draft | in_progress | published
  position    int  NOT NULL DEFAULT 0,
  UNIQUE (workflow_id, slug)
);

CREATE TABLE workflow.transitions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id         uuid NOT NULL REFERENCES workflow.workflows(id),
  from_state_id       uuid NOT NULL REFERENCES workflow.states(id),
  to_state_id         uuid NOT NULL REFERENCES workflow.states(id),
  required_permission text,             -- e.g. 'story.publish' → see 04-rbac-map.md
  guards              jsonb NOT NULL DEFAULT '{}',  -- e.g. {"requiresChecklist": true}
  UNIQUE (workflow_id, from_state_id, to_state_id)
);

-- Day-1 seed (insert via migration seed step):
--   workflow 'default' with states: draft → review → published
--   transitions:
--     draft   → review     (required_permission: 'story.submit')
--     review  → draft      (required_permission: 'story.edit.any')   -- send back
--     review  → published  (required_permission: 'story.publish')
--     published → draft    (required_permission: 'story.unpublish')  -- kill switch
-- Year-2 approval chains = more rows in these same tables. Engine never changes.
