package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/antigravity/newsroom/services/delivery/internal/httpx"
	"github.com/antigravity/newsroom/services/delivery/internal/purge"
	"github.com/antigravity/newsroom/services/delivery/internal/resolve"
	"github.com/antigravity/newsroom/services/delivery/internal/search"
	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

type API struct {
	store           *store.Store
	body            *resolve.BodyResolver
	tree            *resolve.TreeResolver
	purge           *purge.Registry
	search          *search.Client
	cacheSMaxAge    int
	mediaUploadDir  string
}

func NewAPI(s *store.Store, body *resolve.BodyResolver, tree *resolve.TreeResolver, pr *purge.Registry, sc *search.Client, sMaxAge int, mediaUploadDir string) *API {
	return &API{store: s, body: body, tree: tree, purge: pr, search: sc, cacheSMaxAge: sMaxAge, mediaUploadDir: mediaUploadDir}
}

func (a *API) GetStory(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	if slug == "" {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "slug is required")
		return
	}

	ctx := r.Context()
	st, err := a.store.GetStoryBySlug(ctx, slug)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load story")
		return
	}
	if st == nil {
		if redir, _ := a.store.ResolveRedirect(ctx, slug); redir != nil {
			target := redir.ToPath
			if target == "" && redir.StoryID != "" {
				if teaser, _ := a.store.GetStoryTeaser(ctx, redir.StoryID); teaser != nil {
					target = "/stories/" + teaser.Slug
				}
			}
			if target != "" {
				code := redir.Code
				if code == 0 {
					code = 301
				}
				http.Redirect(w, r, target, code)
				return
			}
		}
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "story not found")
		return
	}

	tags := []string{"story:" + st.ID, "publication:" + st.PublicationID}
	if a.anyPurged(tags) {
		w.Header().Set("X-Cache-Status", "bypass-purged")
	}

	resolvedBody, err := a.body.Resolve(ctx, st.Body)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to resolve body")
		return
	}
	bylines, err := a.store.GetBylines(ctx, st.ID)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load bylines")
		return
	}

	var customFields, seo any
	_ = json.Unmarshal(st.CustomFields, &customFields)
	_ = json.Unmarshal(st.SEO, &seo)

	httpx.SetCache(w, tags, a.cacheSMaxAge)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"id":                 st.ID,
		"publicationId":      st.PublicationID,
		"contentTypeId":      st.ContentTypeID,
		"contentTypeVersion": st.ContentTypeVer,
		"headline":           st.Headline,
		"slug":               st.Slug,
		"status":             st.Status,
		"body":               json.RawMessage(resolvedBody),
		"customFields":       customFields,
		"seo":                seo,
		"commentsEnabled":    store.CommentsEnabledFromSEO(st.SEO),
		"publishedAt":        formatTime(st.PublishedAt),
		"firstPublishedAt":   formatTime(st.FirstPublishedAt),
		"bylines":            mapBylines(bylines),
	})
}

func (a *API) GetLiveEntries(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	ctx := r.Context()

	storyID, err := a.store.StoryIDBySlug(ctx, slug)
	if err != nil || storyID == "" {
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "story not found")
		return
	}

	after := int64(0)
	if raw := r.URL.Query().Get("after"); raw != "" {
		n, err := strconv.ParseInt(raw, 10, 64)
		if err != nil || n < 0 {
			httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "invalid after cursor")
			return
		}
		after = n
	}
	limit := httpx.ParseLimit(r.URL.Query().Get("limit"), 20, 50)

	entries, err := a.store.GetLiveEntries(ctx, storyID, after, limit)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load entries")
		return
	}

	tags := []string{"story:" + storyID, "live:" + storyID}
	httpx.SetCache(w, tags, 10)
	out := make([]map[string]any, 0, len(entries))
	for _, e := range entries {
		var body any
		_ = json.Unmarshal(e.Body, &body)
		out = append(out, map[string]any{
			"id":          e.ID,
			"seq":         e.Seq,
			"body":        body,
			"pinned":      e.Pinned,
			"keyEvent":    e.KeyEvent,
			"publishedAt": formatTime(e.PublishedAt),
		})
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"storyId": storyID,
		"entries": out,
	})
}

func (a *API) GetCollection(w http.ResponseWriter, r *http.Request) {
	slug := r.PathValue("slug")
	depth := httpx.ParseDepth(r.URL.Query().Get("depth"), 3, 10)

	ctx := r.Context()
	col, err := a.store.GetCollectionBySlug(ctx, slug)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load collection")
		return
	}
	if col == nil {
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "collection not found")
		return
	}

	tree, err := a.tree.Resolve(ctx, col, depth)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to resolve collection")
		return
	}

	tags := []string{"collection:" + col.ID, "publication:" + col.PublicationID}
	httpx.SetCache(w, tags, a.cacheSMaxAge)
	httpx.WriteJSON(w, http.StatusOK, tree)
}

func (a *API) GetAlerts(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	alerts, err := a.store.GetLiveAlerts(ctx)
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load alerts")
		return
	}
	pubID := a.store.PublicationID()
	tags := []string{"alerts", "publication:" + pubID}
	httpx.SetCache(w, tags, 30)
	out := make([]map[string]any, 0, len(alerts))
	for _, a := range alerts {
		out = append(out, map[string]any{
			"id":        a.ID,
			"headline":  a.Headline,
			"level":     a.Level,
			"url":       a.URL,
			"status":    a.Status,
			"startsAt":  a.StartsAt.UTC().Format(time.RFC3339),
			"expiresAt": formatTime(a.ExpiresAt),
		})
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"alerts": out})
}

func (a *API) GetSearch(w http.ResponseWriter, r *http.Request) {
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	if q == "" {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "q is required")
		return
	}
	limit := httpx.ParseLimit(r.URL.Query().Get("limit"), 20, 50)
	from := search.DecodeCursor(r.URL.Query().Get("cursor"))

	ctx := r.Context()
	result, err := a.search.SearchStories(ctx, a.store.PublicationID(), q, from, limit)
	if err != nil {
		httpx.WriteProblem(w, http.StatusServiceUnavailable, "Search Unavailable", "search backend unavailable")
		return
	}

	httpx.SetCache(w, []string{"search"}, 30)
	results := make([]map[string]any, 0, len(result.Hits))
	for _, h := range result.Hits {
		results = append(results, map[string]any{
			"id": h.ID, "slug": h.Slug, "headline": h.Headline,
			"snippet": h.Snippet, "publishedAt": h.PublishedAt, "score": h.Score,
		})
	}
	httpx.WriteJSON(w, http.StatusOK, map[string]any{
		"query": q, "results": results, "cursor": result.NextCursor,
	})
}

func (a *API) NotImplemented(w http.ResponseWriter, feature string) {
	httpx.WriteProblem(w, http.StatusNotImplemented, "Not Implemented", feature+" lands in a later phase")
}

func (a *API) PurgeTags(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Tags []string `json:"tags"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "invalid JSON body")
		return
	}
	a.purge.Purge(body.Tags)
	httpx.WriteJSON(w, http.StatusOK, map[string]any{"purged": len(body.Tags)})
}

func (a *API) anyPurged(tags []string) bool {
	for _, t := range tags {
		if a.purge.IsPurged(t) {
			return true
		}
	}
	return false
}

func mapBylines(rows []store.BylineRow) []map[string]any {
	out := make([]map[string]any, 0, len(rows))
	for _, b := range rows {
		out = append(out, map[string]any{
			"staffId":  b.StaffID,
			"role":     b.Role,
			"position": b.Position,
			"display":  b.Display,
		})
	}
	return out
}

func formatTime(t *time.Time) any {
	if t == nil {
		return nil
	}
	return t.UTC().Format(time.RFC3339)
}

// PublicationID exposes default publication for health checks.
func (a *API) PublicationID() string { return a.store.PublicationID() }

// PingDB checks replica connectivity.
func (a *API) PingDB(ctx context.Context) error { return a.store.Ping(ctx) }
