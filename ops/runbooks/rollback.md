# Rollback runbook — Production

## Goal
Revert a bad deploy of either lane (TS or Go) without data loss.
This runbook must be executed in staging once before go-live (Phase 10 done-criteria).

## Preconditions
- Images tagged with git SHA in GHCR (`:sha-…` and `:latest`)
- Kubernetes namespace `newsroom`
- Delivery reads replica; Editorial Core writes primary

## Procedure (app rollback — preferred)

1. Identify last known-good SHA from GitHub Actions “Deploy” run.
2. Roll one deployment at a time:

```bash
kubectl -n newsroom set image deploy/delivery delivery=ghcr.io/antigravity/newsroom-delivery:sha-<GOOD>
kubectl -n newsroom rollout status deploy/delivery
kubectl -n newsroom set image deploy/workers workers=ghcr.io/antigravity/newsroom-workers:sha-<GOOD>
kubectl -n newsroom rollout status deploy/workers
# TS lane
kubectl -n newsroom set image deploy/editorial-core editorial-core=ghcr.io/antigravity/newsroom-editorial-core:sha-<GOOD>
kubectl -n newsroom set image deploy/site site=ghcr.io/antigravity/newsroom-site:sha-<GOOD>
kubectl -n newsroom set image deploy/admin admin=ghcr.io/antigravity/newsroom-admin:sha-<GOOD>
```

3. Verify:
   - `GET https://api…/api/v1/alerts` → 200
   - Publish a story in admin → outbox delivered ≤1s → homepage updates
   - Grafana: no elevated error rate on delivery/workers

4. If purge path broke: set `CF_PURGE_MODE=url` and restart workers.

## DB migrations rollback
Migrations are forward-only. If a bad migration landed:
1. Do **not** drop schemas in prod.
2. Ship a compensating migration (`drizzle/NN-fix-….sql`) and deploy.
3. Restore from PITR backup only if data corruption (see `ops/runbooks/backup-dr.md`).

## Abort criteria
- Error rate >1% for 5 minutes after rollback → escalate, freeze publishes, leave Traffic via stale cache.
