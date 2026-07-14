-- Runs once on first Postgres container init (docker entrypoint).
-- Full schema is applied by Editorial Core migrate runner (pnpm db:migrate).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
