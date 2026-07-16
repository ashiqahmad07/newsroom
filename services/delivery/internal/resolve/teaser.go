package resolve

import (
	"context"
	"encoding/json"

	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

func heroAssetIDFromSEO(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var seo map[string]any
	if err := json.Unmarshal(raw, &seo); err != nil {
		return ""
	}
	for _, key := range []string{"heroAssetId", "socialImageAssetId"} {
		if v, ok := seo[key].(string); ok && v != "" {
			return v
		}
	}
	return ""
}

func dekFromCustomFields(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var fields map[string]any
	if err := json.Unmarshal(raw, &fields); err != nil {
		return ""
	}
	if v, ok := fields["dek"].(string); ok && v != "" {
		return v
	}
	if v, ok := fields["summary"].(string); ok && v != "" {
		return v
	}
	return ""
}

func (tr *TreeResolver) enrichStoryPayload(
	ctx context.Context,
	t *store.StoryTeaser,
) *StoryPayload {
	p := &StoryPayload{ID: t.ID, Headline: t.Headline, Slug: t.Slug}
	if t.PublishedAt != nil {
		s := t.PublishedAt.UTC().Format("2006-01-02T15:04:05Z")
		p.PublishedAt = &s
	}

	if dek := dekFromCustomFields(t.CustomFields); dek != "" {
		p.Dek = &dek
		p.Summary = &dek
	}

	assetID := heroAssetIDFromSEO(t.SEO)
	if assetID == "" || tr.store == nil {
		return p
	}

	asset, err := tr.store.GetAsset(ctx, assetID)
	if err != nil || asset == nil {
		return p
	}

	url := AssetDeliveryURL(tr.cdnBaseURL, asset)
	p.HeroImageURL = &url
	p.HeroImage = map[string]string{"url": url}
	return p
}

func (tr *TreeResolver) StoryPayloads(
	ctx context.Context,
	teasers []store.StoryTeaser,
) []*StoryPayload {
	out := make([]*StoryPayload, 0, len(teasers))
	for i := range teasers {
		out = append(out, tr.enrichStoryPayload(ctx, &teasers[i]))
	}
	return out
}
