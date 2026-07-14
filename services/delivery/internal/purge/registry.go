package purge

import (
	"sync"
	"time"
)

// Registry tracks purged cache tags for local dev (Cloudflare purge lands in prod).
type Registry struct {
	mu    sync.RWMutex
	tags  map[string]time.Time
	ttl   time.Duration
}

func NewRegistry() *Registry {
	return &Registry{
		tags: make(map[string]time.Time),
		ttl:  10 * time.Minute,
	}
}

func (r *Registry) Purge(tags []string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	now := time.Now()
	for _, t := range tags {
		if t != "" {
			r.tags[t] = now
		}
	}
}

func (r *Registry) IsPurged(tag string) bool {
	r.mu.RLock()
	defer r.mu.RUnlock()
	ts, ok := r.tags[tag]
	if !ok {
		return false
	}
	if time.Since(ts) > r.ttl {
		return false
	}
	return true
}

func (r *Registry) PurgedCount() int {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return len(r.tags)
}
