# Seed Coral Talk tenant for local newsroom (idempotent-ish).
# Prefers POST /api/install; no-ops when tenant already exists.
#
# Usage:
#   pwsh ./scripts/seed-coral-tenant.ps1

$ErrorActionPreference = "Stop"
$CoralUrl = $env:CORAL_URL
if (-not $CoralUrl) { $CoralUrl = "http://localhost:3000" }

Write-Host "Checking $CoralUrl ..."
$health = Invoke-WebRequest -Uri "$CoralUrl/api/health" -UseBasicParsing -TimeoutSec 10
if ($health.Content -ne "OK") {
  throw "Coral health unexpected: $($health.Content)"
}

# If install GET returns 204 with "already" or redirects away, tenant may exist.
try {
  $check = Invoke-WebRequest -Uri "$CoralUrl/api/install" -Method GET -UseBasicParsing -TimeoutSec 10
  Write-Host "install GET -> $($check.StatusCode)"
} catch {
  Write-Host "install GET failed (tenant may exist): $($_.Exception.Message)"
}

$payload = @{
  tenant = @{
    organization = @{
      name         = "Newsroom"
      contactEmail = "admin@example.com"
      url          = "http://localhost:3001"
    }
    locale = "en-US"
  }
  site = @{
    name           = "Newsroom Site"
    contactEmail   = "admin@example.com"
    url            = "http://localhost:3001"
    allowedOrigins = @("http://localhost:3001")
  }
  user = @{
    username = "coraladmin"
    password = "CoralAdmin1!"
    email    = "admin@example.com"
  }
} | ConvertTo-Json -Depth 10

try {
  $res = Invoke-WebRequest -Uri "$CoralUrl/api/install" -Method POST -ContentType "application/json" `
    -Body ([Text.Encoding]::UTF8.GetBytes($payload)) -UseBasicParsing -TimeoutSec 60
  Write-Host "Coral tenant installed ($($res.StatusCode)). Admin: coraladmin / CoralAdmin1!"
} catch {
  $code = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
  $txt = ""
  if ($_.Exception.Response) {
    $txt = (New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd()
  }
  if ($code -eq 400 -and $txt -match "already|installed|exists") {
    Write-Host "Tenant already installed."
  } elseif ($code -eq 429) {
    Write-Host "Rate limited — wait ~15s and retry, or open $CoralUrl/install"
  } else {
    Write-Host "Install response $code $txt"
    Write-Host "If tenant exists, ignore. Else open $CoralUrl/install (use a real email like admin@example.com)."
  }
}

Write-Host "Embed script: $CoralUrl/assets/js/embed.js"
Write-Host "Admin:        $CoralUrl/admin  (admin@example.com / CoralAdmin1!)"

# Stream auth: local email/password (OIDC/Keycloak popup breaks in embedded Simple Browser on HTTP localhost).
Write-Host "Configuring local email auth for stream readers..."
try {
  $login = Invoke-RestMethod -Uri "$CoralUrl/api/auth/local" -Method POST -ContentType "application/json" `
    -Body '{"email":"admin@example.com","password":"CoralAdmin1!"}'
  $mutation = @{
    query = 'mutation($input: UpdateSettingsInput!) { updateSettings(input: $input) { clientMutationId } }'
    variables = @{
      input = @{
        clientMutationId = "local-stream-auth"
        settings = @{
          auth = @{
            sessionDuration = 7776000
            integrations = @{
              local = @{
                enabled           = $true
                allowRegistration = $true
                targetFilter      = @{ admin = $true; stream = $true }
              }
              oidc = @{
                enabled             = $false
                allowRegistration   = $false
                name                = "Keycloak"
                clientID            = "coral"
                clientSecret        = "coral-dev-secret-change-me"
                issuer              = "http://localhost:8080/realms/reader"
                authorizationURL    = "http://localhost:8080/realms/reader/protocol/openid-connect/auth"
                tokenURL            = "http://host.docker.internal:8080/realms/reader/protocol/openid-connect/token"
                jwksURI             = "http://host.docker.internal:8080/realms/reader/protocol/openid-connect/certs"
                targetFilter        = @{ admin = $false; stream = $false }
              }
            }
          }
        }
      }
    }
  } | ConvertTo-Json -Depth 20
  Invoke-RestMethod -Uri "$CoralUrl/api/graphql" -Method POST `
    -Headers @{ Authorization = "Bearer $($login.token)"; "Content-Type" = "application/json" } `
    -Body ([Text.Encoding]::UTF8.GetBytes($mutation)) | Out-Null
  Write-Host "Local stream auth enabled. Commenter: commenter@example.com / Commenter1!"
} catch {
  Write-Host "Auth configure skipped: $($_.Exception.Message)"
  Write-Host "In Coral Admin → Configure → Authentication, enable Local for the comment stream."
}
