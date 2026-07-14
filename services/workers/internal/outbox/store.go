package outbox

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
)

type Row struct {
	ID            int64
	EventType     string
	EventVersion  int32
	AggregateType string
	AggregateID   string
	PublicationID string
	Payload       json.RawMessage
	CreatedAt     time.Time
	Attempts      int32
}

type Store struct {
	pool *pgxpool.Pool
}

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool}
}

// ClaimPending locks up to limit pending outbox rows (SKIP LOCKED) and bumps attempts.
func (s *Store) ClaimPending(ctx context.Context, limit int) ([]Row, error) {
	tx, err := s.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)

	rows, err := tx.Query(ctx, `
		SELECT id, event_type, event_version, aggregate_type, aggregate_id::text,
		       publication_id::text, payload, created_at, attempts
		FROM publishing.outbox
		WHERE published_at IS NULL
		ORDER BY id
		FOR UPDATE SKIP LOCKED
		LIMIT $1
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var claimed []Row
	for rows.Next() {
		var r Row
		if err := rows.Scan(
			&r.ID, &r.EventType, &r.EventVersion, &r.AggregateType, &r.AggregateID,
			&r.PublicationID, &r.Payload, &r.CreatedAt, &r.Attempts,
		); err != nil {
			return nil, err
		}
		claimed = append(claimed, r)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	for i := range claimed {
		if _, err := tx.Exec(ctx, `
			UPDATE publishing.outbox SET attempts = attempts + 1 WHERE id = $1
		`, claimed[i].ID); err != nil {
			return nil, err
		}
		claimed[i].Attempts++
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return claimed, nil
}

func (s *Store) MarkPublished(ctx context.Context, id int64) error {
	_, err := s.pool.Exec(ctx, `
		UPDATE publishing.outbox SET published_at = now() WHERE id = $1 AND published_at IS NULL
	`, id)
	return err
}

func (s *Store) ToEnvelope(r Row) eventbus.Envelope {
	return eventbus.Envelope{
		EventID:       fmt.Sprintf("%d", r.ID),
		EventType:     r.EventType,
		EventVersion:  r.EventVersion,
		OccurredAt:    r.CreatedAt,
		PublicationID: r.PublicationID,
		Payload:       r.Payload,
	}
}
