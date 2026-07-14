package outbox

import (
	"context"
	"log/slog"
	"time"

	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
	"github.com/antigravity/newsroom/services/workers/internal/idempotency"
)

// Relay polls the transactional outbox and fans events to consumers.
type Relay struct {
	store    *Store
	bus      *eventbus.Bus
	idem     *idempotency.Store
	logger   *slog.Logger
	interval time.Duration
	batch    int
}

func NewRelay(store *Store, bus *eventbus.Bus, idem *idempotency.Store, logger *slog.Logger) *Relay {
	return &Relay{
		store:    store,
		bus:      bus,
		idem:     idem,
		logger:   logger,
		interval: 500 * time.Millisecond,
		batch:    50,
	}
}

func (r *Relay) Run(ctx context.Context) {
	r.logger.Info("outbox relay started", "interval_ms", r.interval.Milliseconds())
	ticker := time.NewTicker(r.interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			r.logger.Info("outbox relay stopping")
			return
		case <-ticker.C:
			if err := r.pollOnce(ctx); err != nil {
				r.logger.Error("relay poll failed", "err", err)
			}
		}
	}
}

func (r *Relay) pollOnce(ctx context.Context) error {
	rows, err := r.store.ClaimPending(ctx, r.batch)
	if err != nil {
		return err
	}
	for _, row := range rows {
		env := r.store.ToEnvelope(row)
		start := time.Now()
		if err := r.dispatch(ctx, env); err != nil {
			r.logger.Error("dispatch failed", "event_id", env.EventID, "type", env.EventType, "err", err)
			continue
		}
		if err := r.store.MarkPublished(ctx, row.ID); err != nil {
			r.logger.Error("mark published failed", "event_id", env.EventID, "err", err)
			continue
		}
		r.logger.Info("event relayed",
			"event_id", env.EventID,
			"type", env.EventType,
			"latency_ms", time.Since(start).Milliseconds(),
		)
	}
	return nil
}

func (r *Relay) dispatch(ctx context.Context, env eventbus.Envelope) error {
	for _, c := range r.bus.Consumers() {
		ok, err := r.idem.TryBegin(ctx, c.Name(), env.EventID)
		if err != nil {
			return err
		}
		if !ok {
			r.logger.Info("skip duplicate", "consumer", c.Name(), "event_id", env.EventID)
			continue
		}
		if err := c.Handle(ctx, env); err != nil {
			_ = r.idem.Abort(ctx, c.Name(), env.EventID)
			return err
		}
		if err := r.idem.Commit(ctx, c.Name(), env.EventID); err != nil {
			return err
		}
	}
	return nil
}

// ProcessOnce is used by tests to drive a single poll without the ticker.
func (r *Relay) ProcessOnce(ctx context.Context) error {
	return r.pollOnce(ctx)
}
