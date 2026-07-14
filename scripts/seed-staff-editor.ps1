# Recreate local staff Keycloak user: editor / editor
# Run after Keycloak volume resets when CMS login returns invalid_grant.

$ErrorActionPreference = "Stop"
$KeycloakUrl = if ($env:KEYCLOAK_URL) { $env:KEYCLOAK_URL.TrimEnd("/") } else { "http://localhost:8080" }
$AdminUser = if ($env:KEYCLOAK_ADMIN) { $env:KEYCLOAK_ADMIN } else { "admin" }
$AdminPass = if ($env:KEYCLOAK_ADMIN_PASSWORD) { $env:KEYCLOAK_ADMIN_PASSWORD } else { "admin" }

$tokRes = Invoke-RestMethod -Uri "$KeycloakUrl/realms/master/protocol/openid-connect/token" `
  -Method POST -ContentType "application/x-www-form-urlencoded" `
  -Body "grant_type=password&client_id=admin-cli&username=$AdminUser&password=$AdminPass"
$at = $tokRes.access_token
$H = @{ Authorization = "Bearer $at"; "Content-Type" = "application/json" }

# Disable forced TOTP on staff realm (breaks password login UX).
try {
  $totp = Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/authentication/required-actions/CONFIGURE_TOTP" `
    -Headers @{ Authorization = "Bearer $at" }
  $totp.enabled = $false
  $totp.defaultAction = $false
  Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/authentication/required-actions/CONFIGURE_TOTP" `
    -Method PUT -Headers $H -Body ($totp | ConvertTo-Json -Depth 5) | Out-Null
} catch {
  Write-Host "CONFIGURE_TOTP update skipped: $($_.Exception.Message)"
}

$existing = Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users?username=editor&exact=true" `
  -Headers @{ Authorization = "Bearer $at" }
if (-not $existing -or $existing.Count -eq 0) {
  Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users" -Method POST -Headers $H -Body (@{
    username = "editor"; email = "editor@example.com"; emailVerified = $true
    enabled = $true; firstName = "News"; lastName = "Editor"; requiredActions = @()
  } | ConvertTo-Json) | Out-Null
  Write-Host "Created staff user editor"
  $existing = Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users?username=editor&exact=true" `
    -Headers @{ Authorization = "Bearer $at" }
}

$uid = $existing[0].id
$u = Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users/$uid" -Headers @{ Authorization = "Bearer $at" }
$u.requiredActions = @()
$u.enabled = $true
$u.emailVerified = $true
Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users/$uid" -Method PUT -Headers $H `
  -Body ($u | ConvertTo-Json -Depth 6) | Out-Null

Invoke-RestMethod -Uri "$KeycloakUrl/admin/realms/staff/users/$uid/reset-password" -Method PUT -Headers $H `
  -Body (@{ type = "password"; value = "editor"; temporary = $false } | ConvertTo-Json) | Out-Null

$grant = Invoke-RestMethod -Uri "$KeycloakUrl/realms/staff/protocol/openid-connect/token" `
  -Method POST -ContentType "application/x-www-form-urlencoded" `
  -Body "grant_type=password&client_id=admin-spa&username=editor&password=editor"
Write-Host "OK: editor / editor (sub=$($uid))"
Write-Host "Then: call GET /api/v1/me with the token, and BOOTSTRAP_KEYCLOAK_SUB=$uid pnpm --filter @newsroom/editorial-core db:bootstrap-admin"
