-- 08 — audit: append-only, day 1 (locked — cannot be retrofitted)
CREATE SCHEMA IF NOT EXISTS audit;

CREATE TABLE audit.events (
  id             bigserial PRIMARY KEY,
  publication_id uuid,
  actor_type     text NOT NULL,          -- 'staff' | 'system'
  actor_id       uuid,                   -- soft ref → staff.users (when staff)
  action         text NOT NULL,          -- 'story.published', 'story.state_changed',
                                         -- 'alert.sent', 'contenttype.updated', ...
  subject_type   text NOT NULL,          -- 'story' | 'alert' | 'collection' | ...
  subject_id     uuid,
  context        jsonb NOT NULL DEFAULT '{}',  -- prev/next state, diff summary, ip
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_subject ON audit.events (subject_type, subject_id, id DESC);
CREATE INDEX idx_audit_actor   ON audit.events (actor_id, id DESC);

-- Append-only: grant the application role INSERT + SELECT only
-- (no UPDATE/DELETE). Partition by month when volume demands it.
