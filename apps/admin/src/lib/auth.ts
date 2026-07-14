/** Keycloak OIDC helpers for Admin SPA (staff realm). */

const KEYCLOAK_URL = import.meta.env.VITE_KEYCLOAK_URL ?? "http://localhost:8080";
const REALM = import.meta.env.VITE_KEYCLOAK_REALM ?? "staff";
const CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? "admin-spa";

const TOKEN_KEY = "newsroom_token";
const REFRESH_KEY = "newsroom_refresh_token";

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? "";
}

export function clearAuth(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem("newsroom_pkce_verifier");
  sessionStorage.removeItem("newsroom_pkce_state");
}

export function setAuthTokens(access: string, refresh?: string): void {
  localStorage.setItem(TOKEN_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

function realmBase(): string {
  return `${KEYCLOAK_URL.replace(/\/$/, "")}/realms/${REALM}`;
}

function tokenEndpoint(): string {
  return `${realmBase()}/protocol/openid-connect/token`;
}

function authEndpoint(): string {
  return `${realmBase()}/protocol/openid-connect/auth`;
}

function logoutEndpoint(): string {
  return `${realmBase()}/protocol/openid-connect/logout`;
}

function redirectUri(): string {
  return `${window.location.origin}/auth/callback`;
}

async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomString(len = 64): string {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => ("0" + (b % 36).toString(36)).slice(-1)).join("");
}

/** Start Authorization Code + PKCE login (browser redirect). */
export async function beginOidcLogin(): Promise<void> {
  const verifier = randomString(64);
  const state = randomString(32);
  sessionStorage.setItem("newsroom_pkce_verifier", verifier);
  sessionStorage.setItem("newsroom_pkce_state", state);
  const challenge = await sha256Base64Url(verifier);
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid profile email",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  window.location.href = `${authEndpoint()}?${params}`;
}

/** Complete PKCE callback — exchanges `code` for tokens. */
export async function finishOidcCallback(search: string): Promise<void> {
  const params = new URLSearchParams(search);
  const err = params.get("error");
  if (err) throw new Error(params.get("error_description") ?? err);
  const code = params.get("code");
  const state = params.get("state");
  const expected = sessionStorage.getItem("newsroom_pkce_state");
  if (!code) throw new Error("Missing authorization code");
  if (!state || state !== expected) throw new Error("Invalid OAuth state");

  const verifier = sessionStorage.getItem("newsroom_pkce_verifier");
  if (!verifier) throw new Error("Missing PKCE verifier");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: CLIENT_ID,
    code,
    redirect_uri: redirectUri(),
    code_verifier: verifier,
  });
  const res = await fetch(tokenEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token exchange failed: ${text}`);
  }
  const json = (await res.json()) as { access_token: string; refresh_token?: string };
  setAuthTokens(json.access_token, json.refresh_token);
  sessionStorage.removeItem("newsroom_pkce_verifier");
  sessionStorage.removeItem("newsroom_pkce_state");
}

/** Local/dev password login via public admin-spa client (direct grants). */
export async function loginWithPassword(username: string, password: string): Promise<void> {
  const body = new URLSearchParams({
    grant_type: "password",
    client_id: CLIENT_ID,
    username,
    password,
    scope: "openid profile email",
  });
  const res = await fetch(tokenEndpoint(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Login failed: ${text}`);
  }
  const json = (await res.json()) as { access_token: string; refresh_token?: string };
  setAuthTokens(json.access_token, json.refresh_token);
}

export function logout(): void {
  const refresh = localStorage.getItem(REFRESH_KEY);
  clearAuth();
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    post_logout_redirect_uri: window.location.origin + "/login",
  });
  if (refresh) params.set("refresh_token", refresh);
  window.location.href = `${logoutEndpoint()}?${params}`;
}

export { KEYCLOAK_URL, REALM, CLIENT_ID, TOKEN_KEY };
