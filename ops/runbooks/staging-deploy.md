# Staging cloud deploy checklist — Phase 10

Closes the last Phase 10 done-criterion once run against a **real** DigitalOcean staging project (not local Docker).

## Prerequisites

- [ ] DigitalOcean account + API token (`DIGITALOCEAN_TOKEN`)
- [ ] Cloudflare zone (optional for first staging; use DO LB hostname)
- [ ] GitHub repo secrets: `GHCR` push rights, `KUBECONFIG_B64` (base64 kubeconfig after cluster exists)
- [ ] Fill `infra/terraform/terraform.tfvars` from `terraform.tfvars.example` (never commit)

## 1. Provision data plane + DOKS

```bash
cd infra/terraform
terraform init
terraform validate
terraform plan -out=stg.plan
terraform apply stg.plan
```

Save outputs: cluster id, DB host, Redis URL. Fetch kubeconfig:

```bash
doctl kubernetes save <cluster-id>
# then base64 for GitHub Actions:
base64 -w0 ~/.kube/config   # Linux/mac
# Windows PowerShell: [Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.kube\config"))
```

## 2. Secrets & manifests

1. Copy `infra/k8s/secrets.example.yaml` → private secret apply (or External Secrets later).
2. Set `DATABASE_URL`, `REDIS_URL`, Keycloak URLs, `CORAL_*`, Cloudflare purge keys.
3. Apply apps: `kubectl apply -f infra/k8s/apps.yaml`

## 3. CI deploy

1. Merge to `main` (or push deploy workflows).
2. Confirm GHCR images appear with `:sha-…` tags.
3. Confirm `deploy-ts.yml` / `deploy-go.yml` roll deployments when `KUBECONFIG_B64` is set.

## 4. Smoke (staging URL)

- [ ] Admin login (staff Keycloak)
- [ ] Publish article → Delivery GET → site renders
- [ ] Comments (Coral) if enabled
- [ ] Homepage collection update + purge

## 5. Rollback drill (required)

Execute `ops/runbooks/rollback.md` on staging:

1. Deploy a harmless noop image tag.
2. Roll back Delivery then Editorial Core to previous SHA.
3. Record times + who ran it in team notes.

When this file’s boxes are checked **on staging**, Phase 10 “Live prod URL + staging drill of rollback” is satisfied for staging; prod is the same procedure with prod tfvars.
