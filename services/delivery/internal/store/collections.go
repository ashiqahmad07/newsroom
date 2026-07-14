package store

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

type CollectionRow struct {
	ID            string
	PublicationID string
	Slug          string
	Name          string
	Type          string
	Rules         json.RawMessage
	Metadata      json.RawMessage
}

type CollectionItemRow struct {
	ID                  string
	Position            int
	ItemType            string
	StoryID             *string
	ChildCollectionID   *string
	AssociatedMetadata  json.RawMessage
}

func (s *Store) GetCollectionBySlug(ctx context.Context, slug string) (*CollectionRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, publication_id, slug, name, type, rules, metadata
		FROM curation.collections
		WHERE publication_id = $1 AND slug = $2 AND status = 'active'
	`, s.publicationID, slug)

	var c CollectionRow
	err := row.Scan(&c.ID, &c.PublicationID, &c.Slug, &c.Name, &c.Type, &c.Rules, &c.Metadata)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func (s *Store) GetCollectionItems(ctx context.Context, collectionID string) ([]CollectionItemRow, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, position, item_type, story_id, child_collection_id, associated_metadata
		FROM curation.collection_items
		WHERE collection_id = $1
		ORDER BY position
	`, collectionID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []CollectionItemRow
	for rows.Next() {
		var it CollectionItemRow
		if err := rows.Scan(
			&it.ID, &it.Position, &it.ItemType,
			&it.StoryID, &it.ChildCollectionID, &it.AssociatedMetadata,
		); err != nil {
			return nil, err
		}
		out = append(out, it)
	}
	return out, rows.Err()
}

func (s *Store) GetCollectionByID(ctx context.Context, id string) (*CollectionRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, publication_id, slug, name, type, rules, metadata
		FROM curation.collections
		WHERE id = $1 AND publication_id = $2 AND status = 'active'
	`, id, s.publicationID)

	var c CollectionRow
	err := row.Scan(&c.ID, &c.PublicationID, &c.Slug, &c.Name, &c.Type, &c.Rules, &c.Metadata)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &c, nil
}

type AlertRow struct {
	ID        string
	Headline  string
	Level     string
	URL       *string
	Status    string
	StartsAt  time.Time
	ExpiresAt *time.Time
}

func (s *Store) GetLiveAlerts(ctx context.Context) ([]AlertRow, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, headline, level, url, status, starts_at, expires_at
		FROM curation.alerts
		WHERE publication_id = $1
		  AND status = 'live'
		  AND starts_at <= now()
		  AND (expires_at IS NULL OR expires_at > now())
		ORDER BY starts_at DESC
	`, s.publicationID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []AlertRow
	for rows.Next() {
		var a AlertRow
		if err := rows.Scan(&a.ID, &a.Headline, &a.Level, &a.URL, &a.Status, &a.StartsAt, &a.ExpiresAt); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

type LiveEntryRow struct {
	ID          string
	Seq         int64
	Body        json.RawMessage
	Pinned      bool
	KeyEvent    bool
	PublishedAt *time.Time
}

func (s *Store) GetLiveEntries(ctx context.Context, storyID string, afterSeq int64, limit int) ([]LiveEntryRow, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, seq, body, pinned, key_event, published_at
		FROM stories.live_entries
		WHERE story_id = $1
		  AND publication_id = $2
		  AND status = 'published'
		  AND seq > $3
		ORDER BY seq
		LIMIT $4
	`, storyID, s.publicationID, afterSeq, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []LiveEntryRow
	for rows.Next() {
		var e LiveEntryRow
		if err := rows.Scan(&e.ID, &e.Seq, &e.Body, &e.Pinned, &e.KeyEvent, &e.PublishedAt); err != nil {
			return nil, err
		}
		out = append(out, e)
	}
	return out, rows.Err()
}
