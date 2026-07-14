package consumers

import (
	"bytes"
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/antigravity/newsroom/services/workers/internal/edgepurge"
	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
)

// CachePurgeConsumer purges cache tags via delivery internal endpoint + Cloudflare edge.
type CachePurgeConsumer struct {
	logger    *slog.Logger
	client    *http.Client
	purgeURL  string
	edge      *edgepurge.Client
	mu        sync.Mutex
	Calls     []PurgeCall
	lastError string
}

type PurgeCall struct {
	EventID   string
	EventType string
	CacheTags []string
}

func NewCachePurge(logger *slog.Logger) *CachePurgeConsumer {
	return &CachePurgeConsumer{
		logger: logger,
		client: &http.Client{Timeout: 5 * time.Second},
		purgeURL: envOr("DELIVERY_PURGE_URL",
			"http://localhost:8081/internal/v1/purge-tags"),
		edge: edgepurge.NewFromEnv(),
	}
}

func (c *CachePurgeConsumer) Name() string { return "cache-purge" }

func (c *CachePurgeConsumer) Handle(ctx context.Context, env eventbus.Envelope) error {
	tags := extractCacheTags(env.Payload)
	c.mu.Lock()
	c.Calls = append(c.Calls, PurgeCall{
		EventID: env.EventID, EventType: env.EventType, CacheTags: tags,
	})
	c.mu.Unlock()

	if len(tags) == 0 {
		c.logger.Info("cache-purge skip", "event_id", env.EventID, "reason", "no tags")
		return nil
	}

	body, _ := json.Marshal(map[string]any{"tags": tags})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.purgeURL, bytes.NewReader(body))
	if err != nil {
		c.setError(err.Error())
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.client.Do(req)
	if err != nil {
		c.logger.Warn("cache-purge delivery unreachable", "event_id", env.EventID, "err", err)
		c.setError(err.Error())
		return nil // non-fatal: relay continues
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		c.setError("purge returned " + resp.Status)
		c.logger.Warn("cache-purge failed", "event_id", env.EventID, "status", resp.Status)
		return nil
	}

	if c.edge != nil && c.edge.Enabled() {
		if err := c.edge.Purge(ctx, tags, nil); err != nil {
			c.logger.Warn("cloudflare edge purge failed", "event_id", env.EventID, "err", err)
		} else {
			c.logger.Info("cloudflare edge purge ok", "event_id", env.EventID, "tags", tags)
		}
	}

	c.revalidateSite(ctx, env.EventID, tags)

	c.logger.Info("cache-purge ok", "event_id", env.EventID, "tags", tags)
	return nil
}

// revalidateSite nudges Next.js ISR so local/staging fronts update immediately.
func (c *CachePurgeConsumer) revalidateSite(ctx context.Context, eventID string, tags []string) {
	url := os.Getenv("SITE_REVALIDATE_URL")
	if url == "" {
		url = "http://localhost:3001/api/revalidate"
	}
	body, _ := json.Marshal(map[string]any{"tags": tags})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	if secret := os.Getenv("REVALIDATE_SECRET"); secret != "" {
		req.Header.Set("x-revalidate-secret", secret)
	}
	resp, err := c.client.Do(req)
	if err != nil {
		c.logger.Warn("site revalidate unreachable", "event_id", eventID, "err", err)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		c.logger.Warn("site revalidate failed", "event_id", eventID, "status", resp.Status)
		return
	}
	c.logger.Info("site revalidate ok", "event_id", eventID, "tags", tags)
}

func (c *CachePurgeConsumer) setError(msg string) {
	c.mu.Lock()
	c.lastError = msg
	c.mu.Unlock()
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
