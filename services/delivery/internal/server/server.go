package server

import (
	"encoding/json"
	"net/http"

	"github.com/antigravity/newsroom/services/delivery/internal/handlers"
)

type Server struct {
	api *handlers.API
}

func New(api *handlers.API) *Server {
	return &Server{api: api}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", s.health)
	mux.HandleFunc("OPTIONS /api/v1/{path...}", s.cors)

	mux.HandleFunc("GET /api/v1/stories/{slug}", s.corsWrap(s.api.GetStory))
	mux.HandleFunc("GET /api/v1/stories/{slug}/entries", s.corsWrap(s.api.GetLiveEntries))
	mux.HandleFunc("GET /api/v1/collections/{slug}", s.corsWrap(s.api.GetCollection))
	mux.HandleFunc("GET /api/v1/alerts", s.corsWrap(s.api.GetAlerts))

	mux.HandleFunc("GET /api/v1/sections/{slug}/stories", s.corsWrap(s.api.GetSectionStories))
	mux.HandleFunc("GET /api/v1/tags/{slug}/stories", s.corsWrap(func(w http.ResponseWriter, _ *http.Request) {
		s.api.NotImplemented(w, "tag listing")
	}))
	mux.HandleFunc("GET /api/v1/authors/{slug}", s.corsWrap(func(w http.ResponseWriter, _ *http.Request) {
		s.api.NotImplemented(w, "author profile")
	}))
	mux.HandleFunc("GET /api/v1/search", s.corsWrap(s.api.GetSearch))

	mux.HandleFunc("GET /assets/{id}", s.corsWrap(s.api.ServeAssetFile))
	mux.HandleFunc("GET /cdn/images/{id}", s.corsWrap(s.api.ServeCfImage))

	mux.HandleFunc("POST /internal/v1/purge-tags", s.api.PurgeTags)

	return mux
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	status := "ok"
	if err := s.api.PingDB(r.Context()); err != nil {
		status = "degraded"
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"status":        status,
		"service":       "delivery",
		"publicationId": s.api.PublicationID(),
	})
}

func (s *Server) cors(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) corsWrap(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next(w, r)
	}
}
