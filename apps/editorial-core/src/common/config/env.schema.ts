import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgres://newsroom:newsroom@localhost:5432/newsroom?sslmode=disable"),
  KEYCLOAK_URL: z.string().url().default("http://localhost:8080"),
  KEYCLOAK_REALM_STAFF: z.string().min(1).default("staff"),
  KEYCLOAK_CLIENT_ID: z.string().min(1).default("admin-spa"),
  /** Comma-separated additional accepted client IDs (azp/aud) beyond KEYCLOAK_CLIENT_ID. */
  KEYCLOAK_ACCEPTED_CLIENTS: z
    .string()
    .default("admin-spa,editorial-core"),
  DEFAULT_PUBLICATION_ID: z
    .string()
    .uuid()
    .default("00000000-0000-4000-8000-000000000001"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379/0"),
  CORS_ORIGINS: z.string().default("http://localhost:5173"),
  SYNDICATION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SYNDICATION_AUTO_PUBLISH: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SYNDICATION_DELAY_MS: z.coerce.number().int().nonnegative().default(1500),
  SYNDICATION_PER_CATEGORY: z.coerce.number().int().positive().default(20),
  SYNDICATION_INTERVAL_MINUTES: z.coerce.number().int().positive().default(30),
  SYNDICATION_USER_AGENT: z
    .string()
    .default(
      "Mozilla/5.0 (compatible; NewsroomBot/1.0; +https://newsroom.local)",
    ),
  SYNDICATION_CONTENT_TYPE_SLUG: z.string().default("article"),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${message}`);
  }
  return parsed.data;
}
