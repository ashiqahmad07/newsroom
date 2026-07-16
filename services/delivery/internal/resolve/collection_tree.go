package resolve

import (
	"context"
	"encoding/json"

	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

type ItemMeta struct {
	Layout      string         `json:"layout"`
	Options     map[string]any `json:"options"`
	StoryLimit  *int           `json:"storyLimit"`
	NestedLimit []any          `json:"nestedLimit"`
}

type CollectionItem struct {
	Position int             `json:"position"`
	ItemType string          `json:"itemType"`
	Layout   string          `json:"layout,omitempty"`
	Options  map[string]any  `json:"options,omitempty"`
	Story    *StoryPayload   `json:"story,omitempty"`
	Collection *CollectionTree `json:"collection,omitempty"`
}

type StoryPayload struct {
	ID           string            `json:"id"`
	Headline     string            `json:"headline"`
	Slug         string            `json:"slug"`
	PublishedAt  *string           `json:"publishedAt,omitempty"`
	HeroImageURL *string           `json:"heroImageUrl,omitempty"`
	HeroImage    map[string]string `json:"heroImage,omitempty"`
	Dek          *string           `json:"dek,omitempty"`
	Summary      *string           `json:"summary,omitempty"`
}

type CollectionTree struct {
	ID    string           `json:"id"`
	Slug  string           `json:"slug"`
	Name  string           `json:"name"`
	Type  string           `json:"type"`
	Items []CollectionItem `json:"items"`
}

type TreeResolver struct {
	store      *store.Store
	cdnBaseURL string
}

func NewTreeResolver(s *store.Store, cdnBaseURL string) *TreeResolver {
	return &TreeResolver{store: s, cdnBaseURL: cdnBaseURL}
}

func (tr *TreeResolver) Resolve(ctx context.Context, col *store.CollectionRow, depth int) (*CollectionTree, error) {
	if col.Type == "automated" {
		return tr.resolveAutomated(ctx, col)
	}
	items, err := tr.store.GetCollectionItems(ctx, col.ID)
	if err != nil {
		return nil, err
	}
	resolved, err := tr.resolveItems(ctx, items, depth, nil)
	if err != nil {
		return nil, err
	}
	return &CollectionTree{
		ID: col.ID, Slug: col.Slug, Name: col.Name, Type: col.Type, Items: resolved,
	}, nil
}

func (tr *TreeResolver) resolveAutomated(ctx context.Context, col *store.CollectionRow) (*CollectionTree, error) {
	teasers, err := tr.store.GetAutomatedStories(ctx, col.Rules)
	if err != nil {
		return nil, err
	}
	items := make([]CollectionItem, 0, len(teasers))
	for i, t := range teasers {
		items = append(items, CollectionItem{
			Position: i,
			ItemType: "story",
			Story:    tr.enrichStoryPayload(ctx, &t),
		})
	}
	return &CollectionTree{
		ID: col.ID, Slug: col.Slug, Name: col.Name, Type: col.Type, Items: items,
	}, nil
}

func (tr *TreeResolver) resolveItems(
	ctx context.Context,
	items []store.CollectionItemRow,
	depth int,
	parentMeta *ItemMeta,
) ([]CollectionItem, error) {
	storyCount := 0
	storyCap := -1
	if parentMeta != nil && parentMeta.StoryLimit != nil {
		storyCap = *parentMeta.StoryLimit
	}

	out := make([]CollectionItem, 0, len(items))
	for _, row := range items {
		meta := parseMeta(row.AssociatedMetadata)
		ci := CollectionItem{
			Position: row.Position,
			ItemType: row.ItemType,
			Layout:   meta.Layout,
			Options:  meta.Options,
		}

		switch row.ItemType {
		case "story":
			if storyCap >= 0 && storyCount >= storyCap {
				continue
			}
			if row.StoryID == nil {
				continue
			}
			teaser, err := tr.store.GetStoryTeaser(ctx, *row.StoryID)
			if err != nil {
				return nil, err
			}
			if teaser == nil {
				continue
			}
			ci.Story = tr.enrichStoryPayload(ctx, teaser)
			storyCount++

		case "collection":
			if depth <= 0 || row.ChildCollectionID == nil {
				continue
			}
			child, err := tr.store.GetCollectionByID(ctx, *row.ChildCollectionID)
			if err != nil || child == nil {
				continue
			}
			childItems, err := tr.store.GetCollectionItems(ctx, child.ID)
			if err != nil {
				return nil, err
			}
			nested, err := tr.resolveItemsWithNestedLimit(ctx, childItems, depth-1, meta)
			if err != nil {
				return nil, err
			}
			ci.Collection = &CollectionTree{
				ID: child.ID, Slug: child.Slug, Name: child.Name,
				Type: child.Type, Items: nested,
			}
		}
		out = append(out, ci)
	}
	return out, nil
}

func (tr *TreeResolver) resolveItemsWithNestedLimit(
	ctx context.Context,
	items []store.CollectionItemRow,
	depth int,
	meta ItemMeta,
) ([]CollectionItem, error) {
	out := make([]CollectionItem, 0, len(items))
	for _, row := range items {
		posLimit := nestedLimitAt(meta.NestedLimit, row.Position)
		rowMeta := parseMeta(row.AssociatedMetadata)
		if posLimit != nil {
			rowMeta.StoryLimit = posLimit
		}
		batch, err := tr.resolveItems(ctx, []store.CollectionItemRow{row}, depth, &rowMeta)
		if err != nil {
			return nil, err
		}
		out = append(out, batch...)
	}
	return out, nil
}

func nestedLimitAt(limits []any, position int) *int {
	if position >= len(limits) {
		return nil
	}
	v := limits[position]
	if v == nil {
		return nil
	}
	switch n := v.(type) {
	case float64:
		i := int(n)
		return &i
	case int:
		return &n
	default:
		return nil
	}
}

func parseMeta(raw json.RawMessage) ItemMeta {
	var m ItemMeta
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &m)
	}
	if m.Options == nil {
		m.Options = map[string]any{}
	}
	return m
}
