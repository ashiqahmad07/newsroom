package consumers

import (
	"context"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
)

// CacheWarmConsumer warms a target URL after alert purge (before push).
type CacheWarmConsumer struct {
	logger    *slog.Logger
	client    *http.Client
	siteBase  string
	mu        sync.Mutex
	Calls     []WarmCall
}

type WarmCall struct {
	EventID string
	URL     string
	Status  int
}

func NewCacheWarm(logger *slog.Logger) *CacheWarmConsumer {
	return &CacheWarmConsumer{
		logger: logger,
		client: &http.Client{Timeout: 8 * time.Second},
		siteBase: envOr("SITE_BASE_URL", "http://localhost:3001"),
	}
}

func (c *CacheWarmConsumer) Name() string { return "cache-warm" }

func (c *CacheWarmConsumer) Handle(ctx context.Context, env eventbus.Envelope) error {
	if env.EventType != "alert.published" {
		return nil
	}
	url := extractString(env.Payload, "url")
	if url == "" {
		c.logger.Info("cache-warm skip", "event_id", env.EventID, "reason", "no url")
		return nil
	}
	// Relative URLs resolve against the public site base.
	if url[0] == '/' {
		url = c.siteBase + url
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-Purpose", "cache-warm")

	resp, err := c.client.Do(req)
	status := 0
	if resp != nil {
		status = resp.StatusCode
		_ = resp.Body.Close()
	}
	c.mu.Lock()
	c.Calls = append(c.Calls, WarmCall{EventID: env.EventID, URL: url, Status: status})
	c.mu.Unlock()

	if err != nil {
		c.logger.Warn("cache-warm failed", "event_id", env.EventID, "url", url, "err", err)
		return nil // non-fatal — push should still proceed after register order
	}
	c.logger.Info("cache-warm ok", "event_id", env.EventID, "url", url, "status", status)
	return nil
}
