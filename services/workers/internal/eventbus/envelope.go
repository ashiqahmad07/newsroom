package eventbus

import (
	"context"
	"encoding/json"
	"time"
)

// Envelope is the wire format matching newsroom.events.v1.EventEnvelope
// (JSON form stored in outbox.payload + metadata from the outbox row).
type Envelope struct {
	EventID       string          `json:"eventId"`
	EventType     string          `json:"eventType"`
	EventVersion  int32           `json:"eventVersion"`
	OccurredAt    time.Time       `json:"occurredAt"`
	PublicationID string          `json:"publicationId"`
	Payload       json.RawMessage `json:"payload"`
}

// Consumer handles a published event exactly once (idempotency enforced upstream).
type Consumer interface {
	Name() string
	Handle(ctx context.Context, env Envelope) error
}

// Bus fans events out to registered consumers.
type Bus struct {
	consumers []Consumer
}

func New() *Bus {
	return &Bus{consumers: make([]Consumer, 0)}
}

func (b *Bus) Register(c Consumer) {
	b.consumers = append(b.consumers, c)
}

func (b *Bus) Consumers() []Consumer {
	return b.consumers
}
