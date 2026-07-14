package consumers

import (
	"context"
	"encoding/json"
	"log/slog"
	"sync"

	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
)

// PushFanoutConsumer stubs FCM topic + web push (idempotency key = alert id).
type PushFanoutConsumer struct {
	logger *slog.Logger
	mu     sync.Mutex
	Calls  []PushCall
	seen   map[string]struct{}
}

type PushCall struct {
	EventID   string
	AlertID   string
	Headline  string
	Level     string
	URL       string
	Skipped   bool
	SkipReason string
}

func NewPushFanout(logger *slog.Logger) *PushFanoutConsumer {
	return &PushFanoutConsumer{
		logger: logger,
		seen:   make(map[string]struct{}),
	}
}

func (c *PushFanoutConsumer) Name() string { return "push-fanout" }

func (c *PushFanoutConsumer) Handle(_ context.Context, env eventbus.Envelope) error {
	if env.EventType != "alert.published" {
		return nil
	}

	var payload struct {
		AlertID  string `json:"alertId"`
		Headline string `json:"headline"`
		Level    string `json:"level"`
		URL      string `json:"url"`
		Status   string `json:"status"`
	}
	_ = json.Unmarshal(env.Payload, &payload)

	// Expire events must not fan out as new pushes.
	if payload.Status == "expired" || payload.AlertID == "" {
		c.mu.Lock()
		c.Calls = append(c.Calls, PushCall{
			EventID: env.EventID, AlertID: payload.AlertID,
			Skipped: true, SkipReason: "expired-or-empty",
		})
		c.mu.Unlock()
		return nil
	}

	// Business-key idempotency: alert id (in addition to event_id in processed_events).
	c.mu.Lock()
	if _, ok := c.seen[payload.AlertID]; ok {
		c.Calls = append(c.Calls, PushCall{
			EventID: env.EventID, AlertID: payload.AlertID,
			Skipped: true, SkipReason: "duplicate-alert-id",
		})
		c.mu.Unlock()
		c.logger.Info("push-fanout skip duplicate", "alert_id", payload.AlertID)
		return nil
	}
	c.seen[payload.AlertID] = struct{}{}
	c.Calls = append(c.Calls, PushCall{
		EventID:  env.EventID,
		AlertID:  payload.AlertID,
		Headline: payload.Headline,
		Level:    payload.Level,
		URL:      payload.URL,
	})
	c.mu.Unlock()

	// Stub providers — wire real FCM / Web Push in Phase 10.
	c.logger.Info("push-fanout stub",
		"alert_id", payload.AlertID,
		"level", payload.Level,
		"headline", payload.Headline,
		"channels", []string{"fcm-topic", "web-push"},
	)
	return nil
}
