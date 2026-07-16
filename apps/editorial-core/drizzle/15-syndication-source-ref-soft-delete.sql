-- Allow re-import after soft-delete: unique source_ref only among live rows.
DROP INDEX IF EXISTS stories.stories_source_ref_uq;

CREATE UNIQUE INDEX stories_source_ref_uq
  ON stories.stories (source_name, source_ref)
  WHERE source_ref IS NOT NULL AND deleted_at IS NULL;
