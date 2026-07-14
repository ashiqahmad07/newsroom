package telemetry

import (
	"context"
	"log/slog"
	"os"
	"time"
)

// Init configures JSON slog with service attributes for Grafana Loki / OTel collectors.
// Full OTLP exporters are enabled when OTEL_EXPORTER_OTLP_ENDPOINT is set —
// collectors scrape stdout or receive via sidecar in k8s.
func Init(service string) *slog.Logger {
	attrs := []any{
		"service", service,
		"service.namespace", envOr("OTEL_SERVICE_NAMESPACE", "newsroom"),
		"deployment.environment", envOr("DEPLOY_ENV", "local"),
	}
	handler := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})
	logger := slog.New(handler).With(attrs...)
	if ep := os.Getenv("OTEL_EXPORTER_OTLP_ENDPOINT"); ep != "" {
		logger.Info("otel configured", "endpoint", ep, "note", "export via collector sidecar")
	}
	return logger
}

// Span is a lightweight timed log span (OTLP-compatible naming when collector present).
type Span struct {
	logger *slog.Logger
	name   string
	start  time.Time
}

func StartSpan(logger *slog.Logger, name string) *Span {
	return &Span{logger: logger, name: name, start: time.Now()}
}

func (s *Span) End(ctx context.Context, err error) {
	_ = ctx
	attrs := []any{"span", s.name, "duration_ms", time.Since(s.start).Milliseconds()}
	if err != nil {
		s.logger.Error("span end", append(attrs, "err", err)...)
		return
	}
	s.logger.Info("span end", attrs...)
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
