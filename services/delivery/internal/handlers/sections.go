package handlers

import (
	"net/http"

	"github.com/antigravity/newsroom/services/delivery/internal/httpx"
)

func (a *API) GetSectionStories(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if slug == "" {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "slug is required")
		return
	}

	limit := httpx.ParseLimit(r.URL.Query().Get("limit"), 24, 50)
	ctx := r.Context()

	sec, err := a.store.GetSectionBySlug(ctx, slug)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load section")
		return
	}
	if sec == nil {
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "section not found")
		return
	}

	teasers, err := a.store.GetStoriesBySectionID(ctx, sec.ID, limit)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load stories")
		return
	}

	payloads := a.tree.StoryPayloads(ctx, teasers)
	stories := make([]map[string]any, 0, len(payloads))
	for _, p := range payloads {
		if p == nil {
			continue
		}
		item := map[string]any{
			"id":       p.ID,
			"headline": p.Headline,
			"slug":     p.Slug,
		}
		if p.PublishedAt != nil {
			item["publishedAt"] = *p.PublishedAt
		}
		if p.HeroImageURL != nil {
			item["heroImageUrl"] = *p.HeroImageURL
		}
		if p.HeroImage != nil {
			item["heroImage"] = p.HeroImage
		}
		if p.Dek != nil {
			item["dek"] = *p.Dek
		}
		if p.Summary != nil {
			item["summary"] = *p.Summary
		}
		stories = append(stories, item)
	}

	tags := []string{"section:" + sec.ID, "publication:" + a.store.PublicationID()}
	httpx.SetCache(w, tags, a.cacheSMaxAge)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"section": map[string]any{
			"id":   sec.ID,
			"slug": sec.Slug,
			"name": sec.Name,
		},
		"stories": stories,
	})
}
