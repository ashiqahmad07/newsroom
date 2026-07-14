package coral

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

type Client struct {
	baseURL       string
	signingSecret string
	apiToken      string
	siteURL       string
	httpClient    *http.Client
}

func NewClient() *Client {
	return &Client{
		baseURL:       strings.TrimRight(envOr("CORAL_URL", "http://localhost:3000"), "/"),
		signingSecret: envOr("CORAL_SIGNING_SECRET", "local-dev-signing-secret-change-me"),
		apiToken:      os.Getenv("CORAL_API_TOKEN"),
		siteURL:       strings.TrimRight(envOr("SITE_URL", "http://localhost:3001"), "/"),
		httpClient:    &http.Client{Timeout: 10 * time.Second},
	}
}

type StorySyncInput struct {
	StoryID         string
	Slug            string
	Headline        string
	CommentsEnabled bool
}

func (c *Client) SyncStory(ctx context.Context, in StorySyncInput) error {
	if in.StoryID == "" {
		return nil
	}
	storyURL := c.siteURL + "/stories/" + in.Slug
	if in.Slug == "" {
		storyURL = c.siteURL + "/stories/" + in.StoryID
	}

	token, err := c.bearerToken()
	if err != nil {
		return err
	}

	create := `mutation CreateStory($input: CreateStoryInput!) {
  createStory(input: $input) { story { id isClosed } }
}`
	createVars := map[string]any{
		"input": map[string]any{
			"clientMutationId": "newsroom-create-" + in.StoryID,
			"story": map[string]any{
				"id":  in.StoryID,
				"url": storyURL,
				"metadata": map[string]string{
					"title": in.Headline,
				},
			},
		},
	}
	_ = c.graphql(ctx, token, create, createVars) // ignore duplicate/exist errors

	inputType := "OpenStoryInput"
	field := "openStory"
	if !in.CommentsEnabled {
		inputType = "CloseStoryInput"
		field = "closeStory"
	}
	toggle := fmt.Sprintf(`mutation Toggle($input: %s!) {
  %s(input: $input) { story { id isClosed } }
}`, inputType, field)

	return c.graphql(ctx, token, toggle, map[string]any{
		"input": map[string]any{
			"id":               in.StoryID,
			"clientMutationId": "newsroom-toggle-" + in.StoryID,
		},
	})
}

func (c *Client) graphql(ctx context.Context, token, query string, variables map[string]any) error {
	body, _ := json.Marshal(map[string]any{
		"query":     query,
		"variables": variables,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.baseURL+"/api/graphql", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)

	res, err := c.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	resp, _ := io.ReadAll(res.Body)
	if res.StatusCode >= 300 {
		return fmt.Errorf("coral graphql: %s", string(resp))
	}

	var parsed struct {
		Errors []struct {
			Message string `json:"message"`
		} `json:"errors"`
		Error *struct {
			Message string `json:"message"`
			Code    string `json:"code"`
		} `json:"error"`
	}
	_ = json.Unmarshal(resp, &parsed)
	if parsed.Error != nil {
		return fmt.Errorf("coral graphql: %s", parsed.Error.Message)
	}
	if len(parsed.Errors) > 0 {
		return fmt.Errorf("coral graphql: %s", parsed.Errors[0].Message)
	}
	return nil
}

func (c *Client) CloseStory(ctx context.Context, storyID, slug string) error {
	return c.SyncStory(ctx, StorySyncInput{
		StoryID: storyID, Slug: slug, CommentsEnabled: false,
	})
}

func (c *Client) bearerToken() (string, error) {
	if c.apiToken != "" {
		return c.apiToken, nil
	}
	return c.signToken()
}

func (c *Client) signToken() (string, error) {
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))
	exp := time.Now().Add(30 * time.Second).Unix()
	payload := base64.RawURLEncoding.EncodeToString([]byte(
		fmt.Sprintf(`{"jti":"newsroom-sync","iss":"talk","aud":"talk","exp":%d}`, exp),
	))
	mac := hmac.New(sha256.New, []byte(c.signingSecret))
	mac.Write([]byte(header + "." + payload))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
	return header + "." + payload + "." + sig, nil
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
