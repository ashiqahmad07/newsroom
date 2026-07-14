package consumers

import (
	"encoding/json"
)

func extractCacheTags(payload json.RawMessage) []string {
	var m map[string]any
	if err := json.Unmarshal(payload, &m); err != nil {
		return nil
	}
	raw, ok := m["cacheTags"].([]any)
	if !ok {
		return nil
	}
	tags := make([]string, 0, len(raw))
	for _, v := range raw {
		if s, ok := v.(string); ok {
			tags = append(tags, s)
		}
	}
	return tags
}

func extractString(payload json.RawMessage, key string) string {
	var m map[string]any
	if err := json.Unmarshal(payload, &m); err != nil {
		return ""
	}
	if s, ok := m[key].(string); ok {
		return s
	}
	return ""
}

func extractBool(payload json.RawMessage, key string, fallback bool) bool {
	var m map[string]any
	if err := json.Unmarshal(payload, &m); err != nil {
		return fallback
	}
	if v, ok := m[key].(bool); ok {
		return v
	}
	return fallback
}

type IndexCall struct {
	EventID   string
	EventType string
	StoryID   string
}
