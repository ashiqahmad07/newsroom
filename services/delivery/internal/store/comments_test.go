package store_test

import (
	"encoding/json"
	"testing"

	"github.com/antigravity/newsroom/services/delivery/internal/store"
)

func TestCommentsEnabledFromSEO(t *testing.T) {
	if !store.CommentsEnabledFromSEO(json.RawMessage(`{"commentsEnabled":true}`)) {
		t.Fatal("expected true")
	}
	if store.CommentsEnabledFromSEO(json.RawMessage(`{"commentsEnabled":false}`)) {
		t.Fatal("expected false")
	}
	if !store.CommentsEnabledFromSEO(json.RawMessage(`{}`)) {
		t.Fatal("default true")
	}
}
