package store

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type StoryRow struct {
	ID               string
	PublicationID    string
	ContentTypeID    string
	ContentTypeVer   int
	Headline         string
	Slug             string
	Status           string
	Body             json.RawMessage
	CustomFields     json.RawMessage
	SEO              json.RawMessage
	PublishedAt      *time.Time
	FirstPublishedAt *time.Time
	EmbargoUntil     *time.Time
}

type BylineRow struct {
	StaffID  string
	Role     string
	Position int
	Display  string
}

type RedirectRow struct {
	ToPath  string
	StoryID string
	Code    int
}

type Store struct {
	pool          *pgxpool.Pool
	publicationID string
}

func New(pool *pgxpool.Pool, publicationID string) *Store {
	return &Store{pool: pool, publicationID: publicationID}
}

func (s *Store) GetStoryBySlug(ctx context.Context, slug string) (*StoryRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, publication_id, content_type_id, content_type_version,
		       headline, slug, status, body, custom_fields, seo,
		       published_at, first_published_at, embargo_until
		FROM stories.stories
		WHERE publication_id = $1
		  AND slug = $2
		  AND status = 'published'
		  AND deleted_at IS NULL
		  AND (embargo_until IS NULL OR embargo_until <= now())
	`, s.publicationID, slug)

	var st StoryRow
	err := row.Scan(
		&st.ID, &st.PublicationID, &st.ContentTypeID, &st.ContentTypeVer,
		&st.Headline, &st.Slug, &st.Status, &st.Body, &st.CustomFields, &st.SEO,
		&st.PublishedAt, &st.FirstPublishedAt, &st.EmbargoUntil,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &st, nil
}

func (s *Store) GetStoryTeaser(ctx context.Context, storyID string) (*StoryTeaser, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, headline, slug, published_at, seo, custom_fields
		FROM stories.stories
		WHERE id = $1
		  AND publication_id = $2
		  AND status = 'published'
		  AND deleted_at IS NULL
		  AND slug IS NOT NULL
		  AND (embargo_until IS NULL OR embargo_until <= now())
	`, storyID, s.publicationID)

	var t StoryTeaser
	err := row.Scan(&t.ID, &t.Headline, &t.Slug, &t.PublishedAt, &t.SEO, &t.CustomFields)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &t, nil
}

func (s *Store) GetBylines(ctx context.Context, storyID string) ([]BylineRow, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT b.staff_id, b.role, b.position,
		       COALESCE(u.display_name, u.email, b.staff_id::text)
		FROM stories.story_bylines b
		LEFT JOIN staff.users u ON u.id = b.staff_id
		WHERE b.story_id = $1
		ORDER BY b.position
	`, storyID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []BylineRow
	for rows.Next() {
		var b BylineRow
		if err := rows.Scan(&b.StaffID, &b.Role, &b.Position, &b.Display); err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

func (s *Store) ResolveRedirect(ctx context.Context, slug string) (*RedirectRow, error) {
	fromPath := "/stories/" + slug
	row := s.pool.QueryRow(ctx, `
		SELECT to_path, story_id, http_code
		FROM publishing.redirects
		WHERE publication_id = $1 AND from_path = $2
	`, s.publicationID, fromPath)

	var r RedirectRow
	err := row.Scan(&r.ToPath, &r.StoryID, &r.Code)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &r, nil
}

type StoryTeaser struct {
	ID           string
	Headline     string
	Slug         string
	PublishedAt  *time.Time
	SEO          json.RawMessage
	CustomFields json.RawMessage
}

func (s *Store) GetStoryTeasers(ctx context.Context, ids []string) (map[string]StoryTeaser, error) {
	if len(ids) == 0 {
		return map[string]StoryTeaser{}, nil
	}
	rows, err := s.pool.Query(ctx, `
		SELECT id, headline, slug, published_at, seo, custom_fields
		FROM stories.stories
		WHERE publication_id = $1
		  AND id = ANY($2::uuid[])
		  AND status = 'published'
		  AND deleted_at IS NULL
		  AND slug IS NOT NULL
		  AND (embargo_until IS NULL OR embargo_until <= now())
	`, s.publicationID, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make(map[string]StoryTeaser, len(ids))
	for rows.Next() {
		var t StoryTeaser
		if err := rows.Scan(&t.ID, &t.Headline, &t.Slug, &t.PublishedAt, &t.SEO, &t.CustomFields); err != nil {
			return nil, err
		}
		out[t.ID] = t
	}
	return out, rows.Err()
}

func (s *Store) StoryIDBySlug(ctx context.Context, slug string) (string, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id FROM stories.stories
		WHERE publication_id = $1 AND slug = $2
		  AND status = 'published' AND deleted_at IS NULL
	`, s.publicationID, slug)
	var id string
	err := row.Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	return id, err
}
