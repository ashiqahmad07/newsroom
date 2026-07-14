package store

import (
	"context"
	"fmt"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Store struct {
	pool          *pgxpool.Pool
	publicationID string
}

func New(pool *pgxpool.Pool) *Store {
	return &Store{
		pool:          pool,
		publicationID: envOr("DEFAULT_PUBLICATION_ID", "00000000-0000-4000-8000-000000000001"),
	}
}

func (s *Store) PublicationID() string { return s.publicationID }

func (s *Store) Ping(ctx context.Context) error {
	if s.pool == nil {
		return fmt.Errorf("database not configured")
	}
	return s.pool.Ping(ctx)
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
