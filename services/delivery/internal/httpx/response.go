package httpx

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
)

// Problem is RFC 9457 problem+json.
type Problem struct {
	Type   string `json:"type,omitempty"`
	Title  string `json:"title"`
	Status int    `json:"status"`
	Detail string `json:"detail,omitempty"`
}

func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func WriteProblem(w http.ResponseWriter, status int, title, detail string) {
	w.Header().Set("Content-Type", "application/problem+json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(Problem{
		Type:   "about:blank",
		Title:  title,
		Status: status,
		Detail: detail,
	})
}

func SetCache(w http.ResponseWriter, tags []string, sMaxAge int) {
	w.Header().Set("Cache-Control",
		"public, s-maxage="+strconv.Itoa(sMaxAge)+", stale-while-revalidate=60")
	if len(tags) > 0 {
		w.Header().Set("Cache-Tag", strings.Join(tags, ","))
	}
}

func ParseLimit(raw string, defaultVal, max int) int {
	if raw == "" {
		return defaultVal
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n < 1 {
		return defaultVal
	}
	if n > max {
		return max
	}
	return n
}

func ParseDepth(raw string, defaultVal, max int) int {
	if raw == "" {
		return defaultVal
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n < 0 {
		return defaultVal
	}
	if n > max {
		return max
	}
	return n
}
