package store

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/jackc/pgx/v5"
)

type SectionRow struct {
	ID   string
	Slug string
	Name string
}

func (s *Store) GetSectionBySlug(ctx context.Context, slug string) (*SectionRow, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, slug, name
		FROM taxonomy.sections
		WHERE publication_id = $1
		  AND slug = $2
		  AND status = 'active'
	`, s.publicationID, slug)

	var sec SectionRow
	err := row.Scan(&sec.ID, &sec.Slug, &sec.Name)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &sec, nil
}

func (s *Store) GetStoriesBySectionID(ctx context.Context, sectionID string, limit int) ([]StoryTeaser, error) {
	if limit <= 0 || limit > 50 {
		limit = 24
	}
	rules, err := json.Marshal(map[string]any{
		"sectionId": sectionID,
		"sort":      "publishedAt",
		"limit":     limit,
	})
	if err != nil {
		return nil, err
	}
	return s.GetAutomatedStories(ctx, rules)
}
