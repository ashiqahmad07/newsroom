-- Automated landing collections per taxonomy section (section-{slug}).
-- Powers /sections/{slug} on the public site via Delivery automated rules.

INSERT INTO curation.collections (publication_id, slug, name, type, rules, metadata, status)
SELECT
  s.publication_id,
  'section-' || s.slug,
  s.name || ' front',
  'automated',
  jsonb_build_object(
    'sectionId', s.id::text,
    'sort', 'publishedAt',
    'limit', 24
  ),
  jsonb_build_object('source', 'section-landing', 'sectionSlug', s.slug),
  'active'
FROM taxonomy.sections s
WHERE s.status = 'active'
  AND NOT EXISTS (
    SELECT 1
    FROM curation.collections c
    WHERE c.publication_id = s.publication_id
      AND c.slug = 'section-' || s.slug
  );

UPDATE taxonomy.sections s
SET landing_collection_id = c.id,
    updated_at = now()
FROM curation.collections c
WHERE c.publication_id = s.publication_id
  AND c.slug = 'section-' || s.slug
  AND (s.landing_collection_id IS NULL OR s.landing_collection_id <> c.id);
