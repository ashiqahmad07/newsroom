import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { beginOidcLogin, loginWithPassword } from "../lib/auth";
import { useAuth } from "../lib/auth-context";

export function LoginPage() {
  const { isAuthenticated, loading, refresh } = useAuth();
  const [username, setUsername] = useState("editor");
  const [password, setPassword] = useState("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  async function onPasswordLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await loginWithPassword(username, password);
      await refresh();
      window.location.href = "/";
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse at 20% 20%, #3f3f46 0%, transparent 50%), radial-gradient(ellipse at 80% 80%, #27272a 0%, transparent 45%)",
        }}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900/90 p-8 shadow-2xl backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Newsroom
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-white">Staff sign-in</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Keycloak staff realm · CMS access only (no Coral moderation).
        </p>

        {error && (
          <p className="mt-4 rounded-lg border border-red-900/60 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <form className="mt-6 space-y-3" onSubmit={(e) => void onPasswordLogin(e)}>
          <label className="block text-sm text-zinc-300">
            Username
            <input
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-zinc-500"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label className="block text-sm text-zinc-300">
            Password
            <input
              type="password"
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-zinc-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-zinc-600">
          <div className="h-px flex-1 bg-zinc-800" />
          or
          <div className="h-px flex-1 bg-zinc-800" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void beginOidcLogin()}
          className="w-full rounded-lg border border-zinc-600 px-4 py-2.5 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
        >
          Continue with Keycloak (OIDC)
        </button>

        <p className="mt-6 text-center text-xs text-zinc-600">
          Local default: <code className="text-zinc-400">editor / editor</code>
        </p>
      </div>
    </div>
  );
}
