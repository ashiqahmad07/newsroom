package consumers

import (
	"context"
	"log/slog"
	"time"

	"github.com/antigravity/newsroom/services/workers/internal/store"
)

// MediaOrchestrator polls processing assets and marks them ready (CF Images/Stream stub).
type MediaOrchestrator struct {
	logger *slog.Logger
	store  *store.Store
	interval time.Duration
}

func NewMediaOrchestrator(logger *slog.Logger, st *store.Store) *MediaOrchestrator {
	return &MediaOrchestrator{
		logger: logger, store: st, interval: 2 * time.Second,
	}
}

func (m *MediaOrchestrator) Name() string { return "media-orchestrator" }

func (m *MediaOrchestrator) Run(ctx context.Context) {
	m.logger.Info("media orchestrator started")
	ticker := time.NewTicker(m.interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := m.pollOnce(ctx); err != nil {
				m.logger.Warn("media poll failed", "err", err)
			}
		}
	}
}

func (m *MediaOrchestrator) pollOnce(ctx context.Context) error {
	assets, err := m.store.ListProcessingAssets(ctx, 20)
	if err != nil {
		return err
	}
	for _, a := range assets {
		cfImages := ""
		cfStream := ""
		if a.Kind == "image" {
			cfImages = "cfimg-" + a.ID
		}
		if a.Kind == "video" {
			cfStream = "cfstream-" + a.ID
		}
		if err := m.store.MarkAssetReady(ctx, a.ID, cfImages, cfStream); err != nil {
			return err
		}
		if err := m.store.InsertAssetReadyOutbox(ctx, a.ID, a.PublicationID, a.Kind, a.StorageKey, cfImages, cfStream); err != nil {
			return err
		}
		m.logger.Info("asset ready", "asset_id", a.ID, "kind", a.Kind)
	}
	return nil
}
