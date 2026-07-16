# Newsroom — Online Newspaper + CMS

Production-grade monorepo for an enterprise headless newsroom platform.
Design is locked in `../newsroom-cms-spec/newsroom-cms-spec/` — implement it; do not re-litigate.

## Layout

```
apps/
  editorial-core/   NestJS modular monolith (owns Postgres + migrations)
  admin/            React + Vite newsroom SPA
  site/             Next.js public site
services/
  delivery/         Go read-only Delivery API
  workers/          Go task queues (outbox relay, purge, search, push, media)
packages/
  contracts/        Protobuf source of truth + generated TS/Go
  config/           Shared tsconfig + dependency-cruiser rules
infra/
  docker-compose.yml
  terraform/          # Phase 10 — DOKS + managed data plane
  k8s/                # Phase 10 — app + Keycloak/Coral manifests
  cloudflare/         # Phase 10 — Workers + zone settings
  observability/      # Phase 10 — OTel collector + Grafana Tempo
  load/               # Phase 10 — k6 breaking-news
ops/
  runbooks/           # rollback · backup-dr · breaking-news
```

## Prerequisites

- Node.js 20+ (see `.nvmrc`)
- pnpm 9+
- Go 1.24+
- Buf CLI 1.54+ (`winget install bufbuild.buf` or https://buf.build)
- Docker Desktop (for local infra)

## Phase 1 — Foundations

```bash
# 1. Install JS deps
pnpm install

# 2. Generate protobuf contracts (TS + Go)
pnpm generate

# 3. Start infra (postgres, redis, opensearch, keycloak)
#    Coral: docker compose -f infra/docker-compose.yml --profile coral up -d
docker compose -f infra/docker-compose.yml up -d

# 4. Apply SQL migrations (spec 02-database/*.sql + seed + grants)
pnpm db:migrate

# 5. Build everything
pnpm build
make go-build
```

### Done criteria (from `07-phase-wiring.md`)

- [x] Turborepo + Go workspace scaffold
- [x] `pnpm generate` / `buf generate` succeeds (7 events + envelope, TS + Go)
- [ ] Migrations apply on a fresh Postgres (**needs Docker Desktop** — not installed yet)
- [ ] `docker compose up` services healthy (**needs Docker Desktop**)
- [x] `turbo build` passes (editorial-core, admin, site, contracts)
- [x] Go services build (`delivery`, `workers`)
- [x] CI skeletons (TS + Go tracks) + dependency-cruiser rules present

## Buy, don't build

Authentication → Keycloak · Comments → Coral v9.11.3 · Media → Cloudflare Images/Stream.

## Phase 2 — Editorial Core skeleton (current)

Implemented in `apps/editorial-core`:

- NestJS modules mirroring DB schemas (staff active; others stubbed)
- Keycloak JWT validation (staff realm, JWKS)
- Policy layer: `role_assignments` → permissions per `04-rbac-map.md`
- Audit interceptor: every mutation writes `audit.events`
- Staff CRUD: users, desks, role assignments

### API endpoints

| Endpoint | Auth | Permission |
|---|---|---|
| `GET /api/v1/health` | — | — |
| `GET /api/v1/auth/login-url` | — | Keycloak OIDC URLs |
| `GET /api/v1/me` | Bearer | any staff token |
| `GET /api/v1/staff/*` | Bearer | `staff.manage` |
| `GET /api/v1/audit/events` | Bearer | `audit.view` |

### Bootstrap first admin (after Docker + migrations)

```bash
# 1. Get a staff-realm token from Keycloak (editorial-core client)
# 2. Call GET /api/v1/me — provisions staff.users row
curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/api/v1/me

# 3. Grant admin role (copy sub from /me response)
BOOTSTRAP_KEYCLOAK_SUB=<sub> pnpm --filter @newsroom/editorial-core db:bootstrap-admin
```

### Phase 2 done-criteria

- [x] NestJS modules + database layer (Drizzle)
- [x] Keycloak OIDC JWT guard
- [x] Permission guard honors `role_assignments`
- [x] Audit interceptor on mutations
- [x] Staff CRUD
- [ ] Live verification (requires Docker + Keycloak + Postgres)

## Phase 3 — Content (current)

### Editorial Core API

| Area | Endpoints |
|---|---|
| Content types | `GET/POST /content-types`, `POST /content-types/:id/versions` |
| Stories | `GET/POST /stories`, `GET /stories/:id`, `PATCH /stories/:id/autosave` |
| Edit locks | `POST /stories/:id/lock`, `POST /stories/:id/unlock` |
| Versions | `GET /stories/:id/versions`, `POST /stories/:id/rollback` |

- Field validation against pinned content-type version (`03-field-type-library.md`)
- Queryable custom fields → expression indexes (`CREATE INDEX CONCURRENTLY`)
- Redis edit-locks + presence (in-memory fallback if Redis unavailable)

### Admin SPA (`apps/admin`)

- Content type builder (sample movie-review with rating field)
- Auto-generated custom fields form from type definition
- TipTap story editor with autosave, version history + rollback
- Token gate for Keycloak staff JWT

```bash
pnpm --filter @newsroom/admin dev
# Set VITE_API_URL=http://localhost:4000/api/v1
```

## Phase 4 — Publish pipeline (current)

Transactional outbox pattern (locked):

```
POST /stories/:id/publish
  → ONE Postgres txn: story status + publishing.outbox INSERT
  → Go workers relay polls pending rows (FOR UPDATE SKIP LOCKED)
  → fans out to cache-purge + search-indexer stubs (idempotent)
  → marks outbox.published_at
```

| Endpoint | Permission | Effect |
|---|---|---|
| `POST /stories/:id/submit` | `story.submit` | draft → review |
| `POST /stories/:id/publish` | `story.publish` | review → published + outbox |
| `POST /stories/:id/unpublish` | `story.unpublish` | published → draft + outbox |

Checklist stub on publish: headline, slug, non-empty body required when workflow guard `requiresChecklist` is set.

Workers: `services/workers` — outbox relay + consumer stubs. Shared fixtures in `packages/contracts/fixtures/`.

```bash
# Terminal: editorial-core
pnpm --filter @newsroom/editorial-core dev

# Terminal: workers (needs DATABASE_URL)
go run ./services/workers/cmd/workers
```

## Phase 5 — Delivery + site (current)

### Delivery API (`services/delivery` — Go, read replica)

Public read-only API per `09-delivery-api-conventions.md`:

| Endpoint | Status |
|---|---|
| `GET /api/v1/stories/{slug}` | Full story + resolved body refs |
| `GET /api/v1/stories/{slug}/entries` | Live-blog delta (`?after=&limit=`) |
| `GET /api/v1/collections/{slug}` | Tree resolver (`?depth=`) |
| `GET /api/v1/alerts` | Live breaking alerts |
| `GET /api/v1/search` | OpenSearch full-text (Phase 8) |
| `GET /api/v1/sections|tags|authors` | 501 stubs (Phase 8+) |

- `Cache-Control` + `Cache-Tag` on every response
- RFC 9457 `problem+json` errors
- Slug redirects via `publishing.redirects`
- `openapi.yaml` + CI route-naming lint in `packages/contracts`
- Internal purge: `POST /internal/v1/purge-tags` (workers cache-purge consumer calls this)

```bash
# Terminal: delivery (needs DATABASE_REPLICA_URL or DATABASE_URL)
go run ./services/delivery/cmd/delivery
# http://localhost:8081/health
```

### Public site (`apps/site` — Next.js)

- Block→component registry (ProseMirror → React)
- Layout registry (`HeroRow`, `FourColGrid`, default list)
- Homepage from `home` collection; story pages at `/stories/{slug}`
- First collection row eager; lower rows lazy-loaded
- Breaking alert bar from `/api/v1/alerts`

```bash
pnpm --filter @newsroom/site dev
# DELIVERY_API_URL=http://localhost:8081
```

### Phase 5 done-criteria

- [x] Delivery API endpoints (stories, collections, alerts, live entries)
- [x] Collection tree resolver (depth, storyLimit, nestedLimit)
- [x] Body ref resolution (assetId → CDN URL, storyRef → teaser)
- [x] `openapi.yaml` + route naming CI lint
- [x] Next.js renderer + home/story routes
- [x] Cache-purge consumer wired to delivery internal purge
- [ ] Live end-to-end (needs Docker + published content)

## Phase 6 — Live + breaking (current)

### Live blog (`apps/editorial-core` + admin + site)

| Surface | Detail |
|---|---|
| API | `GET/POST /stories/:id/entries`, `PATCH/DELETE …/entries/:entryId`, `POST …/live-presence` (`liveblog.write`) |
| Outbox | `live_entry.published` in same txn as publish (tags: `live:{storyId}`, `story:{id}`) |
| Admin | `/stories/:id/live` — composer, pin/key-event, presence chips (Ctrl/Cmd+Enter) |
| Site | `useLiveEntries()` polls Delivery every 3s; “new updates” pill when scrolled |

### Breaking alerts

| Surface | Detail |
|---|---|
| API | `POST/GET/PATCH /alerts`, `POST /alerts/:id/send` (`alert.send` + `confirmed=true`), expire |
| Outbox | `alert.published` with cache tags |
| Admin | `/alerts` — compose → preview → **confirm modal** → send (audited; no unsend) |
| Workers | **purge → warm → push** registration order; push idempotency key = `alertId` |

```bash
go run ./services/workers/cmd/workers
# health shows queues: outbox-relay, cache-purge, cache-warm, push-fanout, search-indexer
```

### Phase 6 done-criteria

- [x] Live-blog composer API + admin UI + multi-reporter presence
- [x] `useLiveEntries()` + new-updates pill on story page
- [x] Alert composer with confirm + audit
- [x] Push fan-out stub (FCM/web-push channels logged)
- [x] Pipeline order purge → warm → push (contract test)
- [ ] Live E2E ≤5s / push to test device (needs Docker)

## Phase 7 — Curation (current)

### Editorial Core

| Area | Endpoints |
|---|---|
| Collections | `GET/POST /collections`, `GET/PATCH /collections/:id`, `PUT /collections/:id/items` |
| Story picker | `GET /collections/picker/stories` (`collection.edit`) |
| Sections | `GET/POST /sections`, `PATCH /sections/:id` — auto-creates `section-{slug}` landing collection |

- Manual trays: story items with `layout`, `storyLimit`, `nestedLimit` in `associated_metadata`
- Automated collections: `rules: { sectionId, tagIds?, sort, limit }` — Delivery fills by query
- Every curation save emits `collection.updated` outbox → cache-purge (homepage tag when slug=`home`)

### Admin (`/collections`, `/collections/:id`)

- Tray list with ↑↓ reorder, layout dropdown (`HeroRow`, `FourColGrid`), story picker
- Automated rule editor (section + limit)

### Site

- `/` → `home` collection (Phase 5)
- `/sections/[slug]` → `section-{slug}` landing collection

### Phase 7 done-criteria

- [x] Collection manager API + admin UI
- [x] Automated collection rules + Delivery resolver
- [x] Section ↔ landing-collection auto-create
- [x] Homepage/section purge via `collection.updated` outbox
- [ ] Live E2E pin story → homepage updates (needs Docker)

- [ ] Live E2E pin story → homepage updates (needs Docker)

## Phase 8 — Search + media

### Search (OpenSearch)
- Index mapping with Bangla ICU analyzer + synonym filter (fallback analyzer if ICU plugin absent)
- Workers `search-indexer`: indexes on `story.published`, deletes on `story.unpublished`
- Delivery `GET /api/v1/search?q=&cursor=&limit=`
- Site `/search` page

### Media (DAM)
- API: `GET/POST /media/assets`, upload, metadata patch, focal point
- Local upload dir (`MEDIA_UPLOAD_DIR`); workers `media-orchestrator` marks ready + `asset.ready` outbox (CF Images/Stream ids stubbed)
- Delivery resolves `assetId` → `cdn/images/{cfImagesId}` when ready
- Admin `/media` — grid, upload, credit/caption/alt, focal crop sliders

```bash
# Requires OpenSearch from docker compose
OPENSEARCH_URL=http://localhost:9200 go run ./services/workers/cmd/workers
```

### Phase 8 done-criteria

- [x] OpenSearch indexer consumer + Bangla-capable mapping
- [x] Delivery search API + site search UI
- [x] DAM API + admin UI (grid, focal, rights fields)
- [x] Media orchestration worker (R2/CF stub)
- [ ] Live Bangla query E2E (needs Docker + published story)

## Phase 9 — Coral comments

### Identity isolation (locked)
- **Staff realm** (`infra/keycloak/realms/staff-realm.json`) — `editorial-core` + `admin-spa` only; **no `coral` client**
- **Reader realm** (`infra/keycloak/realms/reader-realm.json`) — `coral` OIDC client + demo user `reader-demo` / `reader`
- CMS staff get zero Coral access; moderation stays in Coral's own panel

### Coral stack
```powershell
docker compose -f infra/docker-compose.yml --profile coral up -d
# Wait until healthy, then seed tenant (or visit http://localhost:3000/install):
pwsh ./scripts/seed-coral-tenant.ps1
```
- Coral Talk **v9.11.3** on `:3000` (Mongo + Redis); **`PORT=3000`** required in compose
- Embed script: `http://localhost:3000/assets/js/embed.js` (not `/embed.js`)
- OIDC via Keycloak reader realm; Turnstile test keys in compose
- Workers `coral-sync`: needs **`CORAL_API_TOKEN`** (Coral Admin → create token, or login + `createToken` mutation). HMAC-only JWT is rejected.
- Create/open/close story on publish/unpublish

### Local Coral admin (after seed)
- Admin UI: http://localhost:3000/admin — email `admin@example.com` / `CoralAdmin1!`  
  (not `reader-demo` — that is Keycloak, and admin form requires an email)
- Stream readers (prefer this for local HTTP):
  - On the story comments panel use **Sign in with Email**
  - Email `commenter@example.com` / password `Commenter1!`
  - (Keycloak OIDC `reader-demo` / `reader` still works via API; some browsers drop Keycloak’s Secure cookies on `http://localhost`)
- Story: http://localhost:3001/stories/city-council-approves-riverfront-plan

### Per-story comments toggle
- Admin story editor: **Comments enabled** checkbox in SEO panel
- Publish writes `commentsEnabled` into `seo` + outbox `story.published` payload
- Delivery `GET /api/v1/stories/{slug}` includes top-level `commentsEnabled`
- Site story page embeds Coral when enabled; shows “Comments are closed” otherwise

### Site env
```env
NEXT_PUBLIC_CORAL_URL=http://localhost:3000
NEXT_PUBLIC_SITE_URL=http://localhost:3001
CORAL_SIGNING_SECRET=local-dev-signing-secret-change-me  # workers
```

### Phase 9 done-criteria

- [x] Reader realm + Coral OIDC wiring in docker-compose
- [x] `commentsEnabled` in publish events + delivery API + site embed
- [x] Workers coral-sync consumer (`CORAL_API_TOKEN` + create/open/close)
- [x] Staff/reader realm isolation (no coral client in staff realm)
- [x] Coral tenant install + embed path fix (`/assets/js/embed.js`)
- [x] Live reader login + post a comment in the browser (local email; OIDC skipped on HTTP localhost)

## Phase 10 — Production hardening (current)

### 10.1 Terraform (`infra/terraform/`)
- DigitalOcean VPC + DOKS, managed Postgres + **read replica**, managed Redis
- OpenSearch droplet (staging cost control; swap to managed OS in large prod)
- `terraform.tfvars.example` — never commit real tokens

### 10.2 CI/CD (both lanes)
- Existing CI: `.github/workflows/typescript.yml` + `go.yml`
- Deploy: `deploy-ts.yml` / `deploy-go.yml` → GHCR images + optional kubectl rollout
- Dockerfiles for delivery, workers, editorial-core, site, admin
- K8s manifests: `infra/k8s/apps.yaml` + `secrets.example.yaml`

### 10.3 Cloudflare (`infra/cloudflare/`)
- Edge Worker: domain routing + `/_flags.json` site-flags
- Zone settings JSON: cache rules, WAF rate limit, Zero Trust Access for admin
- Workers purge: Cache-Tag preferred; **URL-list fallback** (`CF_PURGE_MODE=url`)

### 10.4 Keycloak + Coral prod
- Pinned images in k8s: Keycloak `26.2.4`, Coral Talk `9.11.3`
- Staff vs reader realm isolation unchanged from Phase 9

### 10.5 Observability
- Structured OTel-shaped logging in Delivery / Workers / Editorial Core
- Local stack: `infra/observability/docker-compose.yml` (collector + Tempo + Grafana `:3002`)
- Sentry via `SENTRY_DSN` env (k8s secret)

### 10.6 Load test
```bash
DELIVERY_URL=http://localhost:8081 k6 run infra/load/breaking-news.js
```
Thresholds: p95 alerts/live < 500ms, error rate < 1%

### 10.7 Runbooks (`ops/runbooks/`)
- `rollback.md` — image SHA rollback (must be drilled in staging)
- `staging-deploy.md` — DO token → terraform → k8s → CI → smoke → rollback drill
- `backup-dr.md` — RPO/RTO + restore drills
- `breaking-news.md` — purge → warm → push triage

### Phase 10 done-criteria

- [x] Terraform for managed k8s + Postgres/replica + Redis + OpenSearch
- [x] CI/CD deploy workflows (both lanes) + container images
- [x] Cloudflare prod config + edge purge with tag/URL fallback
- [x] Keycloak + Coral pinned in k8s manifests
- [x] OTel/Grafana scaffolding + Sentry env hooks
- [x] Breaking-news k6 load test
- [x] Backups/DR + rollback runbooks
- [x] Staging deploy checklist documented (`ops/runbooks/staging-deploy.md`)
- [ ] Live staging URL + rollback drill executed (needs DigitalOcean token)

## Phase 11 — Admin UX (panel completeness)

Not in the original 10-phase wiring — fills `08-newsroom-panel-ux.md` chrome that phases 1–10 left as scaffolds.

### Delivered
- **Keycloak staff login** — password form (`editor` / `editor`) + OIDC PKCE (`/auth/callback`)
- No more paste-token gate as the primary path
- **Role-aware dashboard** (`/`) — live strip (alerts / in-review / published today), approval queue for editors, my-work grouping for reporters, analytics placeholder slot
- **Workflow board** (`/workflow`) — draft → review → published columns with gated actions
- **Stories list** — status filters, search, Live + Edit links
- Sticky shell with user/role + Sign out

### Login
1. Open http://localhost:5173/login  
2. Sign in as `editor` / `editor`  
   (or “Continue with Keycloak”)

### Phase 11 done-criteria
- [x] Real Keycloak login (not paste-only)
- [x] Dashboard home (role-aware queues)
- [x] Workflow kanban surface
- [x] Drag-and-drop cards + reject-with-note API
- [x] Full settings/RBAC/staff screens
- [x] TipTap slash menu + richer sidebar polish

## Phase 12 — Prove the paper (live publish loop)

Checkpoint after Admin UX: one Article type story through draft → review → publish → Delivery → site → search.

### Verified locally (2026-07-14)
- Article + Opinion content types seeded (Types → **Add Article + Opinion**)
- Published sample: **City council approves riverfront redevelopment plan**
- Slug: `city-council-approves-riverfront-plan`
- Editorial Core status `published`
- Delivery `GET /api/v1/stories/{slug}` → 200 + `Cache-Tag`
- Site `http://localhost:3001/stories/city-council-approves-riverfront-plan` → 200
- Search `GET /api/v1/search?q=riverfront` → hit with snippet
- Outbox relay ≤100ms; cache-purge + OpenSearch index OK
- Coral sync warned (expected when Coral profile is not running on `:3000`)

### Phase 12 done-criteria
- [x] Create Article → autosave → submit → publish
- [x] Story readable on Delivery API
- [x] Story renders on public site
- [x] Publish event relayed; search indexed
- [x] Story on homepage via Collections (HeroRow lead on `home`)
- [x] On-demand site revalidate after purge (`/api/revalidate` + worker nudge)
- [x] Coral stack up + tenant seed + story embed path
- [x] Reader posts a live comment (local Coral email auth)

### Homepage pin (newsroom practice)
1. Publish the story (slug required).
2. Admin → Collections → open **Homepage** (`home`) → pin story with layout **HeroRow**.
3. Site `http://localhost:3001/` shows the lead.

Sample lead now live: *City council approves riverfront redevelopment plan*

## Two lanes after Phase 2

TypeScript (Editorial Core / Admin / Site) and Go (Delivery / Workers) share **protobuf contracts** and the **Postgres schema**. Interleave when solo; split across engineers when staffed.
