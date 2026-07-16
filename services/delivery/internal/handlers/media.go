package handlers

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/antigravity/newsroom/services/delivery/internal/httpx"
	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

func (a *API) ServeAssetFile(w http.ResponseWriter, r *http.Request) {
	assetID := r.PathValue("id")
	if assetID == "" {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "asset id is required")
		return
	}
	a.serveAssetFile(w, r, assetID, "")
}

func (a *API) ServeCfImage(w http.ResponseWriter, r *http.Request) {
	cfID := r.PathValue("id")
	if cfID == "" {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "image id is required")
		return
	}
	a.serveAssetFile(w, r, "", cfID)
}

func (a *API) serveAssetFile(w http.ResponseWriter, r *http.Request, assetID, cfID string) {
	ctx := r.Context()
	var row *store.AssetFileRow
	var err error

	if cfID != "" {
		row, err = a.store.GetAssetFileByCfID(ctx, cfID)
	} else {
		row, err = a.store.GetAssetFile(ctx, assetID)
	}
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to load asset")
		return
	}
	if row == nil {
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "asset not found")
		return
	}

	path := filepath.Join(a.mediaUploadDir, filepath.FromSlash(row.StorageKey))
	cleanRoot := filepath.Clean(a.mediaUploadDir)
	cleanPath := filepath.Clean(path)
	if cleanPath != cleanRoot && !strings.HasPrefix(cleanPath, cleanRoot+string(os.PathSeparator)) {
		httpx.WriteProblem(w, http.StatusBadRequest, "Bad Request", "invalid asset path")
		return
	}

	f, err := os.Open(cleanPath)
	if err != nil {
		httpx.WriteProblem(w, http.StatusNotFound, "Not Found", "asset file missing")
		return
	}
	defer f.Close()

	info, err := f.Stat()
	if err != nil {
		httpx.WriteProblem(w, http.StatusInternalServerError, "Internal Server Error", "failed to stat asset")
		return
	}

	if row.Mime != nil && *row.Mime != "" {
		w.Header().Set("Content-Type", *row.Mime)
	}
	w.Header().Set("Cache-Control", "public, max-age=86400")
	http.ServeContent(w, r, filepath.Base(cleanPath), info.ModTime(), f)
}
