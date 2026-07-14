package search

import (
	"encoding/json"
	"strings"
)

// ExtractBodyText walks a ProseMirror JSON doc and returns plain text.
func ExtractBodyText(raw json.RawMessage) string {
	if len(raw) == 0 {
		return ""
	}
	var doc map[string]any
	if err := json.Unmarshal(raw, &doc); err != nil {
		return ""
	}
	var b strings.Builder
	walkNode(doc, &b)
	return strings.TrimSpace(b.String())
}

func walkNode(node map[string]any, b *strings.Builder) {
	if t, ok := node["text"].(string); ok && t != "" {
		if b.Len() > 0 {
			b.WriteByte(' ')
		}
		b.WriteString(t)
	}
	content, ok := node["content"].([]any)
	if !ok {
		return
	}
	for _, child := range content {
		if cm, ok := child.(map[string]any); ok {
			walkNode(cm, b)
		}
	}
}
