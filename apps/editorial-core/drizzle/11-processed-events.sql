-- Consumer idempotency store (Phase 4).
-- Workers INSERT (consumer_name, event_id) after successful handling.
-- Replays are no-ops when the row already exists.
CREATE TABLE IF NOT EXISTS publishing.processed_events (
  consumer_name text NOT NULL,
  event_id      bigint NOT NULL,
  processed_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (consumer_name, event_id)
);

CREATE INDEX IF NOT EXISTS idx_processed_events_event
  ON publishing.processed_events (event_id);

GRANT SELECT, INSERT, DELETE ON publishing.processed_events TO newsroom_app;
