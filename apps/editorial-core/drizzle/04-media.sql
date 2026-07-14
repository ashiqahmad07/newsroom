-- 04 — media: asset metadata (DAM). Heavy processing = Cloudflare Images/Stream;
-- workers only orchestrate. Renditions are derived, not stored.
CREATE SCHEMA IF NOT EXISTS media;

CREATE TABLE media.assets (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id   uuid NOT NULL,
  kind             text NOT NULL,            -- image | video | audio | file
  storage_key      text NOT NULL,            -- R2 object key (original)
  cf_images_id     text,                     -- Cloudflare Images id (images)
  cf_stream_id     text,                     -- Cloudflare Stream id (video)
  mime             text,
  bytes            bigint,
  width            int,
  height           int,
  duration_seconds numeric,
  focal_point      jsonb,                    -- {"x":0.5,"y":0.3}
  credit           text,
  caption          text,
  alt_text         text,
  rights           jsonb NOT NULL DEFAULT '{}',   -- license, expiry, restrictions
  status           text NOT NULL DEFAULT 'processing',  -- processing | ready | failed
  checksum         text,
  created_by       uuid,                     -- soft ref → staff.users
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE INDEX idx_assets_pub_kind ON media.assets (publication_id, kind, created_at DESC);

-- By design:
--  * Text search over credit/caption/alt → OpenSearch, not SQL LIKE.
--  * "Where is this asset used?" → derived by the search indexer scanning
--    story bodies for assetId refs; no usage table day 1.
--  * Stories reference assets by id only; fixing a credit here propagates
--    everywhere at render time without touching any story.
