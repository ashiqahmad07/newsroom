package store

import (
	"context"
	"fmt"
)

func (s *Store) PublicationID() string { return s.publicationID }

func (s *Store) Ping(ctx context.Context) error {
	if s.pool == nil {
		return fmt.Errorf("database not configured")
	}
	return s.pool.Ping(ctx)
}
