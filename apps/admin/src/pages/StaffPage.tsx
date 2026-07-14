import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { ROLE_PERMISSIONS, STAFF_ROLES, formatRole, type StaffRole } from "../lib/rbac";
import type { DeskRow, RoleAssignmentRow, StaffUserRow } from "../lib/types";

export function StaffPage() {
  const { hasPermission } = useAuth();
  const [users, setUsers] = useState<StaffUserRow[]>([]);
  const [assignments, setAssignments] = useState<RoleAssignmentRow[]>([]);
  const [desks, setDesks] = useState<DeskRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [assignRole, setAssignRole] = useState<StaffRole>("reporter");
  const [assignDeskId, setAssignDeskId] = useState<string>("");
  const [deskName, setDeskName] = useState("");
  const [deskSlug, setDeskSlug] = useState("");
  const [matrixRole, setMatrixRole] = useState<StaffRole>("editor");

  const load = useCallback(async () => {
    const [u, a, d] = await Promise.all([
      api.listStaffUsers(),
      api.listRoleAssignments(),
      api.listDesks(),
    ]);
    setUsers(u);
    setAssignments(a);
    setDesks(d);
    setSelectedUserId((prev) => prev || u[0]?.id || "");
  }, []);

  useEffect(() => {
    if (!hasPermission("staff.manage")) return;
    load().catch((e: Error) => setError(e.message));
  }, [hasPermission, load]);

  const usersById = useMemo(() => {
    const map = new Map<string, StaffUserRow>();
    for (const u of users) map.set(u.id, u);
    return map;
  }, [users]);

  const desksById = useMemo(() => {
    const map = new Map<string, DeskRow>();
    for (const d of desks) map.set(d.id, d);
    return map;
  }, [desks]);

  if (!hasPermission("staff.manage")) {
    return <Navigate to="/" replace />;
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setBusy(true);
    setError(null);
    try {
      await api.createRoleAssignment({
        userId: selectedUserId,
        role: assignRole,
        deskId: assignDeskId || null,
      });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onRevoke(id: string) {
    if (!confirm("Revoke this role assignment?")) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteRoleAssignment(id);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(user: StaffUserRow, status: string) {
    setBusy(true);
    setError(null);
    try {
      await api.updateStaffUser(user.id, { status });
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function onCreateDesk(e: FormEvent) {
    e.preventDefault();
    if (!deskName.trim() || !deskSlug.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.createDesk({
        name: deskName.trim(),
        slug: deskSlug.trim().toLowerCase().replace(/\s+/g, "-"),
      });
      setDeskName("");
      setDeskSlug("");
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Staff & roles</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Users appear after their first CMS login (Keycloak staff realm). Assign publication
          roles here — Coral moderation stays in Coral Admin.
        </p>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3 rounded-xl border border-zinc-200 bg-white">
          <header className="border-b border-zinc-200 px-4 py-3">
            <h2 className="font-semibold">Staff users</h2>
            <p className="text-xs text-zinc-500">{users.length} profiles</p>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Email</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 font-medium">Roles</th>
                  <th className="px-4 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const roles = assignments
                    .filter((a) => a.userId === u.id)
                    .map((a) => formatRole(a.role));
                  return (
                    <tr key={u.id} className="border-t border-zinc-100">
                      <td className="px-4 py-2.5 font-medium">{u.displayName}</td>
                      <td className="px-4 py-2.5 text-zinc-600">{u.email}</td>
                      <td className="px-4 py-2.5">
                        <StatusPill status={u.status} />
                      </td>
                      <td className="px-4 py-2.5 text-zinc-600">
                        {roles.length ? roles.join(", ") : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {u.status === "active" ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void setStatus(u, "suspended")}
                            className="text-xs text-amber-800 hover:underline disabled:opacity-40"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void setStatus(u, "active")}
                            className="text-xs text-blue-700 hover:underline disabled:opacity-40"
                          >
                            Reactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-zinc-400">
                      No staff yet — have someone sign in via Keycloak first.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-2 space-y-4">
          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="font-semibold">Assign role</h2>
            <form onSubmit={onAssign} className="mt-3 space-y-3">
              <label className="block text-sm">
                <span className="text-zinc-600">User</span>
                <select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-zinc-600">Role</span>
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as StaffRole)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {formatRole(r)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-zinc-600">Desk (optional)</span>
                <select
                  value={assignDeskId}
                  onChange={(e) => setAssignDeskId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  <option value="">Publication-wide</option>
                  {desks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                disabled={busy || !selectedUserId}
                className="w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white disabled:opacity-40"
              >
                Assign
              </button>
            </form>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-4">
            <h2 className="font-semibold">Desks</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {desks.map((d) => (
                <li key={d.id} className="flex justify-between text-zinc-700">
                  <span>{d.name}</span>
                  <span className="text-xs text-zinc-400">{d.slug}</span>
                </li>
              ))}
              {desks.length === 0 && (
                <li className="text-xs text-zinc-400">No desks yet</li>
              )}
            </ul>
            <form onSubmit={onCreateDesk} className="mt-3 space-y-2 border-t border-zinc-100 pt-3">
              <input
                value={deskName}
                onChange={(e) => {
                  setDeskName(e.target.value);
                  if (!deskSlug || deskSlug === slugify(deskName)) {
                    setDeskSlug(slugify(e.target.value));
                  }
                }}
                placeholder="Desk name"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                value={deskSlug}
                onChange={(e) => setDeskSlug(e.target.value)}
                placeholder="slug"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy || !deskName.trim() || !deskSlug.trim()}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-40"
              >
                Add desk
              </button>
            </form>
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3">
          <div>
            <h2 className="font-semibold">Role assignments</h2>
            <p className="text-xs text-zinc-500">Current publication</p>
          </div>
        </header>
        <ul className="divide-y divide-zinc-100">
          {assignments.map((a) => {
            const user = usersById.get(a.userId);
            const desk = a.deskId ? desksById.get(a.deskId) : null;
            return (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {user?.displayName ?? a.userId}{" "}
                    <span className="font-normal text-zinc-500">· {formatRole(a.role)}</span>
                  </p>
                  <p className="text-xs text-zinc-500">
                    {desk ? `Desk: ${desk.name}` : "Publication-wide"} ·{" "}
                    {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onRevoke(a.id)}
                  className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                >
                  Revoke
                </button>
              </li>
            );
          })}
          {assignments.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-zinc-400">
              No assignments yet
            </li>
          )}
        </ul>
      </section>

      <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-semibold">Permission matrix</h2>
            <p className="text-xs text-zinc-500">Read-only · from 04-rbac-map</p>
          </div>
          <select
            value={matrixRole}
            onChange={(e) => setMatrixRole(e.target.value as StaffRole)}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {formatRole(r)}
              </option>
            ))}
          </select>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2">
          {ROLE_PERMISSIONS[matrixRole].map((p) => (
            <li
              key={p}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-xs text-zinc-700"
            >
              {p}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "active"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : status === "suspended"
        ? "bg-amber-50 text-amber-900 border-amber-200"
        : "bg-zinc-100 text-zinc-600 border-zinc-200";
  return (
    <span className={`inline-block rounded border px-1.5 py-0.5 text-xs ${tone}`}>
      {status}
    </span>
  );
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
