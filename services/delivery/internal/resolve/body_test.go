package resolve_test

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/antigravity/newsroom/services/delivery/internal/resolve"
)

func TestBodyResolver_AssetURL(t *testing.T) {
	r := resolve.NewBodyResolver(nil, "https://cdn.test")
	body := json.RawMessage(`{
		"type":"doc",
		"content":[{"type":"image","attrs":{"assetId":"abc-123"}}]
	}`)

	out, err := r.Resolve(context.Background(), body)
	if err != nil {
		t.Fatal(err)
	}
	var doc map[string]any
	if err := json.Unmarshal(out, &doc); err != nil {
		t.Fatal(err)
	}
	content := doc["content"].([]any)
	img := content[0].(map[string]any)
	attrs := img["attrs"].(map[string]any)
	if attrs["resolvedUrl"] != "https://cdn.test/assets/abc-123" {
		t.Fatalf("asset url: %v", attrs["resolvedUrl"])
	}
}
