package search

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

type Client struct {
	baseURL    string
	index      string
	httpClient *http.Client
}

func NewClient() *Client {
	return &Client{
		baseURL: strings.TrimRight(envOr("OPENSEARCH_URL", "http://localhost:9200"), "/"),
		index:   envOr("OPENSEARCH_STORIES_INDEX", "newsroom-stories-v1"),
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}
}

func (c *Client) EnsureIndex(ctx context.Context) error {
	status, _, err := c.do(ctx, http.MethodHead, "/"+c.index, nil)
	if err != nil {
		return err
	}
	if status == http.StatusOK {
		return nil
	}

	body := map[string]any{
		"settings": map[string]any{
			"analysis": map[string]any{
				"filter": map[string]any{
					"bangla_synonyms": map[string]any{
						"type":     "synonym",
						"synonyms": []string{"বাংলা, bangla", "খবর, news", "সংবাদ, news"},
					},
				},
				"analyzer": map[string]any{
					"bangla_icu": map[string]any{
						"type":      "custom",
						"tokenizer": "icu_tokenizer",
						"filter":    []string{"icu_normalizer", "lowercase", "bangla_synonyms"},
					},
					"bangla_fallback": map[string]any{
						"type":      "custom",
						"tokenizer": "standard",
						"filter":    []string{"lowercase", "asciifolding", "bangla_synonyms"},
					},
				},
			},
		},
		"mappings": map[string]any{
			"properties": map[string]any{
				"storyId":       map[string]string{"type": "keyword"},
				"publicationId": map[string]string{"type": "keyword"},
				"slug":          map[string]string{"type": "keyword"},
				"headline":      map[string]any{"type": "text", "analyzer": "bangla_icu", "search_analyzer": "bangla_fallback"},
				"bodyText":      map[string]any{"type": "text", "analyzer": "bangla_icu", "search_analyzer": "bangla_fallback"},
				"publishedAt":   map[string]string{"type": "date"},
			},
		},
	}
	raw, _ := json.Marshal(body)
	status, resp, err := c.do(ctx, http.MethodPut, "/"+c.index, raw)
	if err != nil {
		return err
	}
	if status >= 300 {
		// ICU plugin may be absent in minimal images — retry with fallback analyzer only.
		if strings.Contains(string(resp), "icu_tokenizer") {
			return c.ensureFallbackIndex(ctx)
		}
		return fmt.Errorf("create index: %s", string(resp))
	}
	return nil
}

func (c *Client) ensureFallbackIndex(ctx context.Context) error {
	body := map[string]any{
		"settings": map[string]any{
			"analysis": map[string]any{
				"filter": map[string]any{
					"bangla_synonyms": map[string]any{
						"type":     "synonym",
						"synonyms": []string{"বাংলা, bangla", "খবর, news"},
					},
				},
				"analyzer": map[string]any{
					"bangla_fallback": map[string]any{
						"type":      "custom",
						"tokenizer": "standard",
						"filter":    []string{"lowercase", "asciifolding", "bangla_synonyms"},
					},
				},
			},
		},
		"mappings": map[string]any{
			"properties": map[string]any{
				"storyId":       map[string]string{"type": "keyword"},
				"publicationId": map[string]string{"type": "keyword"},
				"slug":          map[string]string{"type": "keyword"},
				"headline":      map[string]any{"type": "text", "analyzer": "bangla_fallback"},
				"bodyText":      map[string]any{"type": "text", "analyzer": "bangla_fallback"},
				"publishedAt":   map[string]string{"type": "date"},
			},
		},
	}
	raw, _ := json.Marshal(body)
	status, resp, err := c.do(ctx, http.MethodPut, "/"+c.index, raw)
	if err != nil {
		return err
	}
	if status >= 300 {
		return fmt.Errorf("create fallback index: %s", string(resp))
	}
	return nil
}

type StoryDoc struct {
	StoryID       string `json:"storyId"`
	PublicationID string `json:"publicationId"`
	Slug          string `json:"slug"`
	Headline      string `json:"headline"`
	BodyText      string `json:"bodyText"`
	PublishedAt   string `json:"publishedAt,omitempty"`
}

func (c *Client) IndexStory(ctx context.Context, doc StoryDoc) error {
	raw, _ := json.Marshal(doc)
	path := fmt.Sprintf("/%s/_doc/%s", c.index, doc.StoryID)
	status, resp, err := c.do(ctx, http.MethodPut, path, raw)
	if err != nil {
		return err
	}
	if status >= 300 {
		return fmt.Errorf("index story: %s", string(resp))
	}
	return nil
}

func (c *Client) DeleteStory(ctx context.Context, storyID string) error {
	path := fmt.Sprintf("/%s/_doc/%s", c.index, storyID)
	status, resp, err := c.do(ctx, http.MethodDelete, path, nil)
	if err != nil {
		return err
	}
	if status == http.StatusNotFound {
		return nil
	}
	if status >= 300 {
		return fmt.Errorf("delete story: %s", string(resp))
	}
	return nil
}

type SearchHit struct {
	ID          string
	Slug        string
	Headline    string
	PublishedAt string
	Snippet     string
	Score       float64
}

type SearchResult struct {
	Hits       []SearchHit
	NextCursor string
}

func (c *Client) SearchStories(ctx context.Context, publicationID, query string, from, size int) (SearchResult, error) {
	q := map[string]any{
		"from": from,
		"size": size,
		"query": map[string]any{
			"bool": map[string]any{
				"must": []any{
					map[string]any{
						"multi_match": map[string]any{
							"query":  query,
							"fields": []string{"headline^3", "bodyText"},
						},
					},
				},
				"filter": []any{
					map[string]any{"term": map[string]string{"publicationId": publicationID}},
				},
			},
		},
		"highlight": map[string]any{
			"fields": map[string]any{
				"headline": map[string]any{},
				"bodyText": map[string]any{"fragment_size": 120},
			},
		},
		"sort": []any{
			map[string]string{"publishedAt": "desc"},
			map[string]string{"_score": "desc"},
		},
	}
	raw, _ := json.Marshal(q)
	status, resp, err := c.do(ctx, http.MethodPost, "/"+c.index+"/_search", raw)
	if err != nil {
		return SearchResult{}, err
	}
	if status >= 300 {
		return SearchResult{}, fmt.Errorf("search: %s", string(resp))
	}

	var parsed struct {
		Hits struct {
			Hits []struct {
				Score  float64                `json:"_score"`
				Source StoryDoc               `json:"_source"`
				High   map[string][]string    `json:"highlight"`
			} `json:"hits"`
		} `json:"hits"`
	}
	if err := json.Unmarshal(resp, &parsed); err != nil {
		return SearchResult{}, err
	}

	out := make([]SearchHit, 0, len(parsed.Hits.Hits))
	for _, h := range parsed.Hits.Hits {
		snippet := h.Source.Headline
		if hl, ok := h.High["bodyText"]; ok && len(hl) > 0 {
			snippet = hl[0]
		} else if hl, ok := h.High["headline"]; ok && len(hl) > 0 {
			snippet = hl[0]
		}
		out = append(out, SearchHit{
			ID: h.Source.StoryID, Slug: h.Source.Slug, Headline: h.Source.Headline,
			PublishedAt: h.Source.PublishedAt, Snippet: snippet, Score: h.Score,
		})
	}

	next := ""
	if len(out) == size {
		next = encodeCursor(from + size)
	}
	return SearchResult{Hits: out, NextCursor: next}, nil
}

func (c *Client) do(ctx context.Context, method, path string, body []byte) (int, []byte, error) {
	var reader io.Reader
	if body != nil {
		reader = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, reader)
	if err != nil {
		return 0, nil, err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := c.httpClient.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	resp, _ := io.ReadAll(res.Body)
	return res.StatusCode, resp, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func encodeCursor(from int) string {
	b, _ := json.Marshal(map[string]int{"from": from})
	return string(b)
}

func DecodeCursor(raw string) int {
	if raw == "" {
		return 0
	}
	var m map[string]int
	if err := json.Unmarshal([]byte(raw), &m); err != nil {
		return 0
	}
	return m["from"]
}
