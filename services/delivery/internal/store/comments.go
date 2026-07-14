package store

import "encoding/json"

// CommentsEnabledFromSEO reads per-story comment toggle from seo jsonb (default true).
func CommentsEnabledFromSEO(seo json.RawMessage) bool {
	if len(seo) == 0 {
		return true
	}
	var m map[string]any
	if err := json.Unmarshal(seo, &m); err != nil {
		return true
	}
	if v, ok := m["commentsEnabled"].(bool); ok {
		return v
	}
	return true
}
