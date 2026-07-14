package idempotency

import (
	"context"
	"fmt"
	"strconv"
	"sync"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Store tracks (consumer, event_id) pairs so replays are no-ops.
type Store struct {
	pool *pgxpool.Pool
	mu   sync.Mutex
	// local is used when pool is nil (unit tests without Postgres).
	local map[string]struct{}
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{
		pool:  pool,
		local: make(map[string]struct{}),
	}
}

func key(consumer, eventID string) string {
	return consumer + ":" + eventID
}

// TryBegin returns false if already processed (or already claimed).
func (s *Store) TryBegin(ctx context.Context, consumer, eventID string) (bool, error) {
	id, err := strconv.ParseInt(eventID, 10, 64)
	if err != nil {
		return false, fmt.Errorf("invalid event_id: %w", err)
	}

	if s.pool == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		k := key(consumer, eventID)
		if _, exists := s.local[k]; exists {
			return false, nil
		}
		s.local[k] = struct{}{}
		return true, nil
	}

	tag, err := s.pool.Exec(ctx, `
		INSERT INTO publishing.processed_events (consumer_name, event_id)
		VALUES ($1, $2)
		ON CONFLICT DO NOTHING
	`, consumer, id)
	if err != nil {
		return false, err
	}
	return tag.RowsAffected() > 0, nil
}

// Commit is a no-op when using INSERT-as-claim; kept for API symmetry.
func (s *Store) Commit(_ context.Context, _, _ string) error {
	return nil
}

// Abort removes the claim so the event can be retried.
func (s *Store) Abort(ctx context.Context, consumer, eventID string) error {
	id, err := strconv.ParseInt(eventID, 10, 64)
	if err != nil {
		return err
	}
	if s.pool == nil {
		s.mu.Lock()
		delete(s.local, key(consumer, eventID))
		s.mu.Unlock()
		return nil
	}
	_, err = s.pool.Exec(ctx, `
		DELETE FROM publishing.processed_events
		WHERE consumer_name = $1 AND event_id = $2
	`, consumer, id)
	return err
}

// Seen reports whether the event was processed (for tests).
func (s *Store) Seen(ctx context.Context, consumer, eventID string) (bool, error) {
	id, err := strconv.ParseInt(eventID, 10, 64)
	if err != nil {
		return false, err
	}
	if s.pool == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		_, ok := s.local[key(consumer, eventID)]
		return ok, nil
	}
	var exists bool
	err = s.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM publishing.processed_events
			WHERE consumer_name = $1 AND event_id = $2
		)
	`, consumer, id).Scan(&exists)
	return exists, err
}
