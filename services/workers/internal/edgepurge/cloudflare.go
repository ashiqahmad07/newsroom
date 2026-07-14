package edgepurge

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

// Client purges Cloudflare edge cache. Prefers Cache-Tag (Enterprise);
// falls back to URL purge lists when CF_PURGE_MODE=url or tag purge fails.
type Client struct {
	zoneID     string
	apiToken   string
	mode       string // "tag" | "url"
	baseURLs   []string
	httpClient *http.Client
}

func NewFromEnv() *Client {
	raw := os.Getenv("CF_PURGE_BASE_URLS")
	var bases []string
	for _, p := range strings.Split(raw, ",") {
		p = strings.TrimSpace(p)
		if p != "" {
			bases = append(bases, strings.TrimRight(p, "/"))
		}
	}
	mode := envOr("CF_PURGE_MODE", "tag")
	if os.Getenv("CF_API_TOKEN") == "" || os.Getenv("CF_ZONE_ID") == "" {
		mode = "url" // degrade gracefully without credentials
	}
	return &Client{
		zoneID:   os.Getenv("CF_ZONE_ID"),
		apiToken: os.Getenv("CF_API_TOKEN"),
		mode:     mode,
		baseURLs: bases,
		httpClient: &http.Client{Timeout: 8 * time.Second},
	}
}

func (c *Client) Enabled() bool {
	return c.apiToken != "" && c.zoneID != ""
}

func (c *Client) Purge(ctx context.Context, tags []string, urls []string) error {
	if !c.Enabled() {
		return nil
	}
	if c.mode == "tag" && len(tags) > 0 {
		if err := c.purgeTags(ctx, tags); err == nil {
			return nil
		}
		// Fallback to URL list per locked decision (non-Enterprise).
	}
	if len(urls) == 0 {
		urls = c.URLsFromTags(tags)
	}
	if len(urls) == 0 {
		return nil
	}
	return c.purgeURLs(ctx, urls)
}

// URLsFromTags maps Cache-Tag names to Delivery URLs for non-Enterprise fallback.
func (c *Client) URLsFromTags(tags []string) []string {
	return c.urlsFromTags(tags)
}

func (c *Client) purgeTags(ctx context.Context, tags []string) error {
	body, _ := json.Marshal(map[string]any{"tags": tags})
	return c.post(ctx, body)
}

func (c *Client) purgeURLs(ctx context.Context, urls []string) error {
	body, _ := json.Marshal(map[string]any{"files": urls})
	return c.post(ctx, body)
}

func (c *Client) post(ctx context.Context, body []byte) error {
	url := fmt.Sprintf("https://api.cloudflare.com/client/v4/zones/%s/purge_cache", c.zoneID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.apiToken)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	resp, _ := io.ReadAll(res.Body)
	if res.StatusCode >= 300 {
		return fmt.Errorf("cloudflare purge %d: %s", res.StatusCode, string(resp))
	}
	return nil
}

func (c *Client) urlsFromTags(tags []string) []string {
	out := make([]string, 0)
	for _, tag := range tags {
		if strings.HasPrefix(tag, "story:") {
			id := strings.TrimPrefix(tag, "story:")
			for _, b := range c.baseURLs {
				out = append(out, b+"/api/v1/stories/"+id)
			}
		}
		if strings.HasPrefix(tag, "collection:") {
			id := strings.TrimPrefix(tag, "collection:")
			for _, b := range c.baseURLs {
				out = append(out, b+"/api/v1/collections/"+id)
			}
		}
		if tag == "alerts" {
			for _, b := range c.baseURLs {
				out = append(out, b+"/api/v1/alerts")
			}
		}
	}
	return out
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
