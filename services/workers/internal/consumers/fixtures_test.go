package consumers_test

import (
	"context"
	"encoding/json"
	"log/slog"
	"os"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"github.com/antigravity/newsroom/services/workers/internal/consumers"
	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
	"github.com/antigravity/newsroom/services/workers/internal/idempotency"
)

func fixturesDir(t *testing.T) string {
	t.Helper()
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("runtime.Caller failed")
	}
	// services/workers/internal/consumers → packages/contracts/fixtures
	root := filepath.Clean(filepath.Join(filepath.Dir(file), "..", "..", "..", "..", "packages", "contracts", "fixtures"))
	return root
}

func loadEnvelope(t *testing.T, name string) eventbus.Envelope {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(fixturesDir(t), name))
	if err != nil {
		t.Fatalf("read fixture: %v", err)
	}
	var wire struct {
		EventID       string          `json:"eventId"`
		EventType     string          `json:"eventType"`
		EventVersion  int32           `json:"eventVersion"`
		OccurredAt    time.Time       `json:"occurredAt"`
		PublicationID string          `json:"publicationId"`
		Payload       json.RawMessage `json:"payload"`
	}
	if err := json.Unmarshal(raw, &wire); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	return eventbus.Envelope{
		EventID:       wire.EventID,
		EventType:     wire.EventType,
		EventVersion:  wire.EventVersion,
		OccurredAt:    wire.OccurredAt,
		PublicationID: wire.PublicationID,
		Payload:       wire.Payload,
	}
}

func TestCoralSyncFixture(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelError}))
	coralSync := consumers.NewCoralSync(logger)

	env := loadEnvelope(t, "story.published.json")
	if err := coralSync.Handle(context.Background(), env); err != nil {
		t.Fatal(err)
	}
	if len(coralSync.Calls) != 1 {
		t.Fatalf("coral calls=%d", len(coralSync.Calls))
	}
	if !coralSync.Calls[0].CommentsEnabled {
		t.Fatalf("expected comments enabled")
	}
	if coralSync.Calls[0].StoryID == "" {
		t.Fatalf("missing story id")
	}

	unpub := loadEnvelope(t, "story.unpublished.json")
	if err := coralSync.Handle(context.Background(), unpub); err != nil {
		t.Fatal(err)
	}
	if len(coralSync.Calls) != 2 || coralSync.Calls[1].CommentsEnabled {
		t.Fatalf("unpublish should close comments: %+v", coralSync.Calls)
	}
}

func TestSharedFixtureRoundTripAndIdempotency(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelError}))
	purge := consumers.NewCachePurge(logger)
	searchIdx := consumers.NewSearchIndex(logger, nil)
	idem := idempotency.NewStore(nil)
	ctx := context.Background()

	env := loadEnvelope(t, "story.published.json")
	if env.EventType != "story.published" {
		t.Fatalf("expected story.published, got %s", env.EventType)
	}

	bus := eventbus.New()
	bus.Register(purge)
	bus.Register(searchIdx)

	for _, c := range bus.Consumers() {
		ok, err := idem.TryBegin(ctx, c.Name(), env.EventID)
		if err != nil {
			t.Fatal(err)
		}
		if !ok {
			t.Fatalf("expected first claim for %s", c.Name())
		}
		if err := c.Handle(ctx, env); err != nil {
			t.Fatal(err)
		}
	}

	if len(purge.Calls) != 1 || len(searchIdx.Calls) != 1 {
		t.Fatalf("expected 1 call each, got purge=%d search=%d", len(purge.Calls), len(searchIdx.Calls))
	}

	// Replay — both consumers must skip (idempotent).
	for _, c := range bus.Consumers() {
		ok, err := idem.TryBegin(ctx, c.Name(), env.EventID)
		if err != nil {
			t.Fatal(err)
		}
		if ok {
			t.Fatalf("expected duplicate skip for %s", c.Name())
		}
	}
	if len(purge.Calls) != 1 {
		t.Fatalf("idempotency broken: purge calls=%d", len(purge.Calls))
	}
}

func TestCollectionUpdatedFixturePurge(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelError}))
	purge := consumers.NewCachePurge(logger)
	env := loadEnvelope(t, "collection.updated.json")
	if env.EventType != "collection.updated" {
		t.Fatalf("type=%s", env.EventType)
	}
	if err := purge.Handle(context.Background(), env); err != nil {
		t.Fatal(err)
	}
	if len(purge.Calls) != 1 {
		t.Fatalf("purge calls=%d", len(purge.Calls))
	}
	tags := purge.Calls[0].CacheTags
	if len(tags) < 2 {
		t.Fatalf("expected cache tags, got %v", tags)
	}
}

func TestAlertPipelineOrderPurgeWarmPush(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelError}))
	purge := consumers.NewCachePurge(logger)
	warm := consumers.NewCacheWarm(logger)
	push := consumers.NewPushFanout(logger)

	order := make([]string, 0, 3)
	bus := eventbus.New()
	bus.Register(named("cache-purge", purge, &order))
	bus.Register(named("cache-warm", warm, &order))
	bus.Register(named("push-fanout", push, &order))

	env := loadEnvelope(t, "alert.published.json")
	ctx := context.Background()
	for _, c := range bus.Consumers() {
		if err := c.Handle(ctx, env); err != nil {
			t.Fatal(err)
		}
	}

	want := []string{"cache-purge", "cache-warm", "push-fanout"}
	if len(order) != 3 {
		t.Fatalf("order=%v", order)
	}
	for i, w := range want {
		if order[i] != w {
			t.Fatalf("step %d: got %s want %s", i, order[i], w)
		}
	}
	if len(push.Calls) != 1 || push.Calls[0].AlertID == "" {
		t.Fatalf("expected push call with alert id, got %+v", push.Calls)
	}
	if len(purge.Calls) != 1 {
		t.Fatalf("expected purge call")
	}
}

func TestLiveEntryFixture(t *testing.T) {
	env := loadEnvelope(t, "live_entry.published.json")
	if env.EventType != "live_entry.published" {
		t.Fatalf("type=%s", env.EventType)
	}
	var payload map[string]any
	if err := json.Unmarshal(env.Payload, &payload); err != nil {
		t.Fatal(err)
	}
	if payload["seq"].(float64) != 7 {
		t.Fatalf("seq=%v", payload["seq"])
	}
}

type namedConsumer struct {
	name string
	inner eventbus.Consumer
	order *[]string
}

func named(name string, inner eventbus.Consumer, order *[]string) eventbus.Consumer {
	return &namedConsumer{name: name, inner: inner, order: order}
}

func (n *namedConsumer) Name() string { return n.name }

func (n *namedConsumer) Handle(ctx context.Context, env eventbus.Envelope) error {
	*n.order = append(*n.order, n.name)
	return n.inner.Handle(ctx, env)
}

