package store

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
)

type StoryIndexRow struct {
	ID            string
	PublicationID string
	Slug          string
	Headline      string
	Body          json.RawMessage
	PublishedAt   *time.Time
}

func (s *Store) GetStoryForIndex(ctx context.Context, storyID string) (*StoryIndexRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, publication_id, slug, headline, body, published_at
		FROM stories.stories
		WHERE id = $1 AND publication_id = $2 AND status = 'published' AND deleted_at IS NULL
	`, storyID, s.publicationID)

	var st StoryIndexRow
	err := row.Scan(&st.ID, &st.PublicationID, &st.Slug, &st.Headline, &st.Body, &st.PublishedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &st, nil
}

type AssetRow struct {
	ID            string
	PublicationID string
	Kind          string
	StorageKey    string
	Status        string
}

func (s *Store) ListProcessingAssets(ctx context.Context, limit int) ([]AssetRow, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, publication_id, kind, storage_key, status
		FROM media.assets
		WHERE publication_id = $1 AND status = 'processing' AND deleted_at IS NULL
		ORDER BY created_at
		LIMIT $2
	`, s.publicationID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []AssetRow
	for rows.Next() {
		var a AssetRow
		if err := rows.Scan(&a.ID, &a.PublicationID, &a.Kind, &a.StorageKey, &a.Status); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (s *Store) MarkAssetReady(ctx context.Context, assetID, cfImagesID, cfStreamID string) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE media.assets
		SET status = 'ready', cf_images_id = $2, cf_stream_id = $3, updated_at = now()
		WHERE id = $1
	`, assetID, cfImagesID, cfStreamID)
	return err
}

func (s *Store) InsertAssetReadyOutbox(ctx context.Context, assetID, publicationID, kind, storageKey, cfImagesID, cfStreamID string) error {
	payload := map[string]any{
		"assetId":     assetID,
		"kind":        kind,
		"storageKey":  storageKey,
		"cfImagesId":  cfImagesID,
		"cfStreamId":  cfStreamID,
		"readyAt":     time.Now().UTC().Format(time.RFC3339),
		"cacheTags":   []string{"asset:" + assetID, "publication:" + publicationID},
	}
	raw, _ := json.Marshal(payload)
	_, err := s.pool.Exec(ctx, `
		INSERT INTO publishing.outbox (event_type, event_version, aggregate_type, aggregate_id, publication_id, payload)
		VALUES ('asset.ready', 1, 'asset', $1, $2, $3)
	`, assetID, publicationID, raw)
	return err
}
