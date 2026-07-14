# Breaking-news incident runbook

## Symptom
Alert / live entry not visible to readers within 5s.

## Ordered pipeline check (locked)
1. **Outbox** — `SELECT * FROM publishing.outbox WHERE event_type LIKE 'alert%' ORDER BY id DESC LIMIT 5;`
2. **Workers health** — `GET /health` → `purgeCalls` / `warmCalls` / `pushCalls` incrementing
3. **Purge** — Delivery `/internal/v1/purge-tags` + Cloudflare purge logs
4. **Warm** — cache-warm consumer logs (non-blocking)
5. **Push** — FCM / web-push (idempotency key = alert id)

## Remediations
| Failure | Action |
|---|---|
| Outbox stuck pending | Check relay DB connectivity; restart workers |
| Purge only local | Set `CF_API_TOKEN` + `CF_ZONE_ID`; verify Enterprise tag vs URL mode |
| Push silent | Confirm FCM credentials; replay outbox idempotently (processed_events should block dupes) |
| Delivery 5xx | Scale Delivery pods; check replica lag |

## Comms
Editors: use alert `expire` if wrong content aired. Never rewrite live alerts in place.
