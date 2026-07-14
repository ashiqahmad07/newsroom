# Backups & Disaster Recovery

## What we back up

| Component | Method | RPO | RTO |
|---|---|---|---|
| Postgres primary | DO managed daily + continuous WAL (PITR) | ≤ 5 min | ≤ 1 h |
| Redis | AOF + DO daily snapshot (edit locks ephemeral — acceptable loss) | ≤ 24 h | ≤ 30 min |
| OpenSearch | Snapshot to R2 (`newsroom-os-snapshots`) nightly | ≤ 24 h | ≤ 2 h |
| R2 media | Cross-bucket replication (optional) / versioning | ≈ 0 | ≤ 1 h |
| Keycloak | Realm JSON export nightly + DB dump | ≤ 24 h | ≤ 1 h |
| Coral Mongo | `mongodump` → R2 nightly | ≤ 24 h | ≤ 2 h |

## Restore drills (quarterly)
1. Spin staging Postgres from PITR timestamp T−1h.
2. Point Delivery at restored replica; run smoke: story-by-slug, home collection.
3. Restore Coral dump into a throwaway Mongo; verify comments load for one story.
4. Record results in ops calendar.

## Break-glass
- Primary DB down: promote managed replica, update `DATABASE_URL` / Delivery replica DSN, restart Editorial Core + Workers.
- Region outage: redeploy Terraform with `region` failover (manual DNS TTL drop via Cloudflare).
- Cloudflare purge stuck: switch `CF_PURGE_MODE=url`, warm critical URLs via workers.

## Secrets
All credentials live in k8s Secrets + Cloudflare / DO vault — never in git.
See `infra/k8s/secrets.example.yaml`.
