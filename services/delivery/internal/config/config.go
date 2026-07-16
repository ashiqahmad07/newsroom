package config

import (
	"os"
	"strconv"
)

type Config struct {
	Addr               string
	DatabaseURL        string
	RedisURL           string
	DefaultPublication string
	CacheSMaxAge       int
	CDNBaseURL         string
	MediaUploadDir     string
}

func Load() Config {
	return Config{
		Addr:               envOr("DELIVERY_ADDR", ":8081"),
		DatabaseURL:        envOr("DATABASE_REPLICA_URL", envOr("DATABASE_URL", "postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable")),
		RedisURL:           envOr("REDIS_URL", "redis://localhost:6379/0"),
		DefaultPublication: envOr("DEFAULT_PUBLICATION_ID", "00000000-0000-4000-8000-000000000001"),
		CacheSMaxAge:       envInt("DELIVERY_CACHE_SMAXAGE", 120),
		CDNBaseURL:         envOr("CDN_BASE_URL", "http://localhost:8081"),
		MediaUploadDir:     envOr("MEDIA_UPLOAD_DIR", "../../apps/editorial-core/uploads"),
	}
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return fallback
}
