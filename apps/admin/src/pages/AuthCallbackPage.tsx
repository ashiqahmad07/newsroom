import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { finishOidcCallback } from "../lib/auth";
import { useAuth } from "../lib/auth-context";

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        await finishOidcCallback(window.location.search);
        await refresh();
        navigate("/", { replace: true });
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [navigate, refresh]);

  if (error) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-lg font-semibold">Sign-in failed</h1>
        <p className="mt-2 text-sm text-red-600">{error}</p>
        <button
          type="button"
          className="mt-4 text-sm text-blue-600 underline"
          onClick={() => navigate("/login")}
        >
          Back to login
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
      Completing Keycloak sign-in…
    </div>
  );
}
