package store

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

type AssetDeliveryRow struct {
	ID         string
	CfImagesID *string
	CfStreamID *string
	Kind       string
	Status     string
}

func (s *Store) GetAsset(ctx context.Context, assetID string) (*AssetDeliveryRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, cf_images_id, cf_stream_id, kind, status
		FROM media.assets
		WHERE id = $1 AND publication_id = $2 AND status = 'ready' AND deleted_at IS NULL
	`, assetID, s.publicationID)

	var a AssetDeliveryRow
	var cfImg, cfStream *string
	err := row.Scan(&a.ID, &cfImg, &cfStream, &a.Kind, &a.Status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	a.CfImagesID = cfImg
	a.CfStreamID = cfStream
	return &a, nil
}
