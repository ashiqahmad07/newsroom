// Package main is the Delivery API entrypoint (read-only Go service).
package main

import (
	"context"
	"errors"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/antigravity/newsroom/services/delivery/internal/config"
	"github.com/antigravity/newsroom/services/delivery/internal/handlers"
	"github.com/antigravity/newsroom/services/delivery/internal/purge"
	"github.com/antigravity/newsroom/services/delivery/internal/resolve"
	"github.com/antigravity/newsroom/services/delivery/internal/search"
	"github.com/antigravity/newsroom/services/delivery/internal/server"
	"github.com/antigravity/newsroom/services/delivery/internal/store"
	"github.com/antigravity/newsroom/services/delivery/internal/telemetry"
)

func main() {
	logger := telemetry.Init("delivery")
	cfg := config.Load()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	var pool *pgxpool.Pool
	if cfg.DatabaseURL != "" {
		p, err := pgxpool.New(ctx, cfg.DatabaseURL)
		if err != nil {
			logger.Warn("postgres connect failed — API will return errors until DB is up", "err", err)
		} else {
			pool = p
			defer pool.Close()
			if err := pool.Ping(ctx); err != nil {
				logger.Warn("postgres ping failed", "err", err)
			}
		}
	}

	st := store.New(pool, cfg.DefaultPublication)
	body := resolve.NewBodyResolver(st, cfg.CDNBaseURL)
	tree := resolve.NewTreeResolver(st, cfg.CDNBaseURL)
	pr := purge.NewRegistry()
	sc := search.NewClient()
	api := handlers.NewAPI(st, body, tree, pr, sc, cfg.CacheSMaxAge, cfg.MediaUploadDir)
	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           server.New(api).Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		logger.Info("delivery listening", "addr", cfg.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server error", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown error", "err", err)
		os.Exit(1)
	}
	logger.Info("delivery stopped")
}
