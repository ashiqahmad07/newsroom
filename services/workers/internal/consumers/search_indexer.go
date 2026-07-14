package consumers

import (
	"context"
	"log/slog"
	"sync"
	"time"
	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
	"github.com/antigravity/newsroom/services/workers/internal/search"
	"github.com/antigravity/newsroom/services/workers/internal/store"
)

// SearchIndexConsumer indexes stories in OpenSearch on publish/unpublish.
type SearchIndexConsumer struct {
	logger *slog.Logger
	store  *store.Store
	os     *search.Client
	mu     sync.Mutex
	Calls  []IndexCall
}

func NewSearchIndex(logger *slog.Logger, st *store.Store) *SearchIndexConsumer {
	return &SearchIndexConsumer{logger: logger, store: st, os: search.NewClient()}
}

func (c *SearchIndexConsumer) Name() string { return "search-indexer" }

func (c *SearchIndexConsumer) Handle(ctx context.Context, env eventbus.Envelope) error {
	storyID := extractString(env.Payload, "storyId")
	c.mu.Lock()
	c.Calls = append(c.Calls, IndexCall{EventID: env.EventID, EventType: env.EventType, StoryID: storyID})
	c.mu.Unlock()

	switch env.EventType {
	case "story.published", "story.updated":
		if storyID == "" || c.store == nil {
			return nil
		}
		row, err := c.store.GetStoryForIndex(ctx, storyID)
		if err != nil {
			return err
		}
		if row == nil {
			return nil
		}
		doc := search.StoryDoc{
			StoryID: row.ID, PublicationID: row.PublicationID,
			Slug: row.Slug, Headline: row.Headline,
			BodyText: search.ExtractBodyText(row.Body),
		}
		if row.PublishedAt != nil {
			doc.PublishedAt = row.PublishedAt.UTC().Format(time.RFC3339)
		}
		if err := c.os.IndexStory(ctx, doc); err != nil {
			c.logger.Warn("search index failed", "story_id", storyID, "err", err)
			return nil
		}
		c.logger.Info("search indexed", "story_id", storyID)
	case "story.unpublished":
		if storyID == "" {
			return nil
		}
		_ = c.os.DeleteStory(ctx, storyID)
		c.logger.Info("search deleted", "story_id", storyID)
	}
	return nil
}
