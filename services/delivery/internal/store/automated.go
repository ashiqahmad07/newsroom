package store

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
)

type AutomatedRules struct {
	SectionID string   `json:"sectionId"`
	TagIDs    []string `json:"tagIds"`
	Sort      string   `json:"sort"`
	Limit     int      `json:"limit"`
}

func parseAutomatedRules(raw json.RawMessage) AutomatedRules {
	var r AutomatedRules
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &r)
	}
	if r.Limit <= 0 || r.Limit > 50 {
		r.Limit = 12
	}
	if r.Sort == "" {
		r.Sort = "publishedAt"
	}
	return r
}

func (s *Store) GetAutomatedStories(ctx context.Context, rulesRaw json.RawMessage) ([]StoryTeaser, error) {
	rules := parseAutomatedRules(rulesRaw)
	args := []any{s.publicationID}
	where := []string{
		"s.publication_id = $1",
		"s.status = 'published'",
		"s.deleted_at IS NULL",
		"s.slug IS NOT NULL",
		"(s.embargo_until IS NULL OR s.embargo_until <= now())",
	}
	argN := 2

	if rules.SectionID != "" {
		where = append(where, fmt.Sprintf("s.primary_section_id = $%d", argN))
		args = append(args, rules.SectionID)
		argN++
	}

	if len(rules.TagIDs) > 0 {
		where = append(where, fmt.Sprintf(`EXISTS (
			SELECT 1 FROM stories.story_tags st
			WHERE st.story_id = s.id AND st.tag_id = ANY($%d::uuid[])
		)`, argN))
		args = append(args, rules.TagIDs)
		argN++
	}

	orderCol := "s.published_at"
	if rules.Sort == "updatedAt" {
		orderCol = "s.updated_at"
	}

	query := fmt.Sprintf(`
		SELECT s.id, s.headline, s.slug, s.published_at, s.seo, s.custom_fields
		FROM stories.stories s
		WHERE %s
		ORDER BY %s DESC NULLS LAST
		LIMIT %d
	`, strings.Join(where, " AND "), orderCol, rules.Limit)

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []StoryTeaser
	for rows.Next() {
		var t StoryTeaser
		if err := rows.Scan(&t.ID, &t.Headline, &t.Slug, &t.PublishedAt, &t.SEO, &t.CustomFields); err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}
