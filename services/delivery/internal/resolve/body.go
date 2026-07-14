package resolve

import (
	"context"
	"encoding/json"

	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

type BodyResolver struct {
	store      *store.Store
	cdnBaseURL string
}

func NewBodyResolver(s *store.Store, cdnBaseURL string) *BodyResolver {
	return &BodyResolver{store: s, cdnBaseURL: cdnBaseURL}
}

func (r *BodyResolver) Resolve(ctx context.Context, body json.RawMessage) (json.RawMessage, error) {
	if len(body) == 0 {
		return json.RawMessage(`{"type":"doc","content":[]}`), nil
	}
	var doc map[string]any
	if err := json.Unmarshal(body, &doc); err != nil {
		return body, nil
	}
	r.walkNode(ctx, doc)
	return json.Marshal(doc)
}

func (r *BodyResolver) walkNode(ctx context.Context, node map[string]any) {
	if attrs, ok := node["attrs"].(map[string]any); ok {
		if assetID, ok := attrs["assetId"].(string); ok && assetID != "" {
			url := r.cdnBaseURL + "/assets/" + assetID
			if r.store != nil {
				if asset, err := r.store.GetAsset(ctx, assetID); err == nil && asset != nil {
					if asset.CfImagesID != nil && *asset.CfImagesID != "" {
						url = r.cdnBaseURL + "/cdn/images/" + *asset.CfImagesID
					}
				}
			}
			attrs["resolvedUrl"] = url
		}
		if storyRef, ok := attrs["storyRef"].(string); ok && storyRef != "" {
			if teaser, err := r.store.GetStoryTeaser(ctx, storyRef); err == nil && teaser != nil {
				attrs["resolvedStory"] = map[string]any{
					"id":       teaser.ID,
					"headline": teaser.Headline,
					"slug":     teaser.Slug,
				}
			}
		}
	}
	content, ok := node["content"].([]any)
	if !ok {
		return
	}
	for _, child := range content {
		if cm, ok := child.(map[string]any); ok {
			r.walkNode(ctx, cm)
		}
	}
}
