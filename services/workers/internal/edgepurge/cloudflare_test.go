package edgepurge_test

import (
	"testing"

	"github.com/antigravity/newsroom/services/workers/internal/edgepurge"
)

func TestNewFromEnvDisabledWithoutCreds(t *testing.T) {
	t.Setenv("CF_API_TOKEN", "")
	t.Setenv("CF_ZONE_ID", "")
	c := edgepurge.NewFromEnv()
	if c.Enabled() {
		t.Fatal("expected disabled without creds")
	}
}

func TestUrlsFromTags(t *testing.T) {
	t.Setenv("CF_API_TOKEN", "tok")
	t.Setenv("CF_ZONE_ID", "zone")
	t.Setenv("CF_PURGE_BASE_URLS", "https://api.example")
	c := edgepurge.NewFromEnv()
	urls := c.URLsFromTags([]string{"story:abc", "alerts"})
	if len(urls) < 2 {
		t.Fatalf("urls=%v", urls)
	}
}
