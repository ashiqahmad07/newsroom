// Package main is the Workers binary (one deployable, multiple task queues).
// Phase 8: search-indexer (OpenSearch) + media-orchestrator.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/antigravity/newsroom/services/workers/internal/consumers"
	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
	"github.com/antigravity/newsroom/services/workers/internal/idempotency"
	"github.com/antigravity/newsroom/services/workers/internal/outbox"
	"github.com/antigravity/newsroom/services/workers/internal/search"
	"github.com/antigravity/newsroom/services/workers/internal/store"
	"github.com/antigravity/newsroom/services/workers/internal/telemetry"
)

func main() {
	logger := telemetry.Init("workers")

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	dbURL := envOr("DATABASE_URL", "postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable")
	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		logger.Error("postgres connect failed", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		logger.Warn("postgres ping failed — relay will retry on poll", "err", err)
	}

	osClient := search.NewClient()
	if err := osClient.EnsureIndex(ctx); err != nil {
		logger.Warn("opensearch index setup failed — search indexer degraded", "err", err)
	}

	dataStore := store.New(pool)
	bus := eventbus.New()
	purge := consumers.NewCachePurge(logger)
	warm := consumers.NewCacheWarm(logger)
	push := consumers.NewPushFanout(logger)
	searchIdx := consumers.NewSearchIndex(logger, dataStore)
	coralSync := consumers.NewCoralSync(logger)
	bus.Register(purge)
	bus.Register(warm)
	bus.Register(push)
	bus.Register(searchIdx)
	bus.Register(coralSync)

	mediaOrch := consumers.NewMediaOrchestrator(logger, dataStore)
	go mediaOrch.Run(ctx)

	idem := idempotency.NewStore(pool)
	outboxStore := outbox.NewStore(pool)
	relay := outbox.NewRelay(outboxStore, bus, idem, logger)

	go relay.Run(ctx)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		status := "ok"
		if err := pool.Ping(context.Background()); err != nil {
			status = "degraded"
		}
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":      status,
			"service":     "workers",
			"queues":      []string{"outbox-relay", "cache-purge", "cache-warm", "push-fanout", "search-indexer", "coral-sync", "media-orchestrator"},
			"purgeCalls":  len(purge.Calls),
			"warmCalls":   len(warm.Calls),
			"pushCalls":   len(push.Calls),
			"searchCalls": len(searchIdx.Calls),
			"coralCalls":  len(coralSync.Calls),
		})
	})

	addr := envOr("WORKERS_ADDR", ":8082")
	srv := &http.Server{
		Addr:              addr,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		logger.Info("workers listening", "addr", addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server error", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
	logger.Info("workers stopped")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
