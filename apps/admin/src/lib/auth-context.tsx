import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, clearToken, getToken, setToken } from "./api";
import type { MeResponse } from "./types";
import { clearAuth, getStoredToken } from "./auth";

type AuthState = {
  loading: boolean;
  me: MeResponse | null;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => void;
  isAuthenticated: boolean;
  hasPermission: (...perms: string[]) => boolean;
  primaryRole: string | null;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    const token = getStoredToken() || getToken();
    if (!token) {
      setMe(null);
      setLoading(false);
      return;
    }
    if (!getToken()) setToken(token);
    setLoading(true);
    setError(null);
    try {
      const data = await api.me();
      setMe(data);
    } catch (e) {
      clearToken();
      clearAuth();
      setMe(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  const value = useMemo<AuthState>(() => {
    const permissions = new Set(me?.permissions ?? []);
    const primaryRole = me?.assignments?.[0]?.role ?? null;
    return {
      loading,
      me,
      error,
      refresh,
      signOut: () => {
        clearToken();
        clearAuth();
        window.location.href = "/login";
      },
      isAuthenticated: Boolean(me),
      hasPermission: (...perms: string[]) => perms.some((p) => permissions.has(p)),
      primaryRole,
    };
  }, [loading, me, error]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
