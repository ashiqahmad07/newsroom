package consumers

import (
	"context"
	"log/slog"
	"sync"

	"github.com/antigravity/newsroom/services/workers/internal/coral"
	"github.com/antigravity/newsroom/services/workers/internal/eventbus"
)

// CoralSyncConsumer mirrors publish events into Coral (open/close comments per story).
type CoralSyncConsumer struct {
	logger *slog.Logger
	coral  *coral.Client
	mu     sync.Mutex
	Calls  []CoralCall
}

type CoralCall struct {
	EventID         string
	EventType       string
	StoryID         string
	Slug            string
	CommentsEnabled bool
}

func NewCoralSync(logger *slog.Logger) *CoralSyncConsumer {
	return &CoralSyncConsumer{logger: logger, coral: coral.NewClient()}
}

func (c *CoralSyncConsumer) Name() string { return "coral-sync" }

func (c *CoralSyncConsumer) Handle(ctx context.Context, env eventbus.Envelope) error {
	storyID := extractString(env.Payload, "storyId")
	slug := extractString(env.Payload, "slug")
	headline := extractString(env.Payload, "headline")
	commentsEnabled := extractBool(env.Payload, "commentsEnabled", true)

	switch env.EventType {
	case "story.published":
		c.mu.Lock()
		c.Calls = append(c.Calls, CoralCall{
			EventID: env.EventID, EventType: env.EventType,
			StoryID: storyID, Slug: slug, CommentsEnabled: commentsEnabled,
		})
		c.mu.Unlock()

		if storyID == "" {
			return nil
		}
		if err := c.coral.SyncStory(ctx, coral.StorySyncInput{
			StoryID: storyID, Slug: slug, Headline: headline, CommentsEnabled: commentsEnabled,
		}); err != nil {
			c.logger.Warn("coral sync failed", "story_id", storyID, "err", err)
			return nil
		}
		c.logger.Info("coral synced", "story_id", storyID, "comments_enabled", commentsEnabled)

	case "story.unpublished":
		c.mu.Lock()
		c.Calls = append(c.Calls, CoralCall{
			EventID: env.EventID, EventType: env.EventType,
			StoryID: storyID, Slug: slug, CommentsEnabled: false,
		})
		c.mu.Unlock()

		if storyID == "" {
			return nil
		}
		if err := c.coral.CloseStory(ctx, storyID, slug); err != nil {
			c.logger.Warn("coral close failed", "story_id", storyID, "err", err)
			return nil
		}
		c.logger.Info("coral closed", "story_id", storyID)
	}
	return nil
}
