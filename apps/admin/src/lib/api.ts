const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";

export function getToken(): string {
  return localStorage.getItem("newsroom_token") ?? "";
}

export function setToken(token: string): void {
  localStorage.setItem("newsroom_token", token);
}

export function clearToken(): void {
  localStorage.removeItem("newsroom_token");
  localStorage.removeItem("newsroom_refresh_token");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  if (!token) {
    throw new Error("Missing bearer token");
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401) {
    clearToken();
    throw new Error("Session expired — please sign in again");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      message?: string | string[] | { message?: string; errors?: unknown };
      errors?: Array<{ field?: string; message?: string } | string>;
    };
    throw new Error(formatApiError(body, res.status));
  }
  return res.json() as Promise<T>;
}

function formatApiError(
  body: {
    message?: string | string[] | { message?: string; errors?: unknown };
    errors?: Array<{ field?: string; message?: string } | string>;
  },
  status: number,
): string {
  const nested =
    body.message && typeof body.message === "object" && !Array.isArray(body.message)
      ? body.message
      : null;
  const message =
    typeof body.message === "string"
      ? body.message
      : Array.isArray(body.message)
        ? body.message.join("; ")
        : nested?.message
          ? String(nested.message)
          : `Request failed: ${status}`;

  const rawErrors = Array.isArray(body.errors)
    ? body.errors
    : Array.isArray(nested?.errors)
      ? (nested.errors as Array<{ field?: string; message?: string } | string>)
      : [];

  if (rawErrors.length === 0) return message;

  const details = rawErrors
    .map((e) =>
      typeof e === "string"
        ? e
        : e.field
          ? `${e.field}: ${e.message ?? "invalid"}`
          : (e.message ?? "invalid"),
    )
    .join("; ");
  return `${message} (${details})`;
}

export const api = {
  me: () => request<import("./types").MeResponse>("/me"),
  listContentTypes: () => request<import("./types").ContentType[]>("/content-types"),
  createContentType: (body: unknown) =>
    request<import("./types").ContentType>("/content-types", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listStories: (params?: { status?: string; source?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.source) sp.set("source", params.source);
    const q = sp.toString();
    return request<import("./types").StoryRow[]>(
      q ? `/stories?${q}` : "/stories",
    );
  },
  getStory: (id: string) => request<import("./types").StoryDetail>(`/stories/${id}`),
  createStory: (body: { contentTypeId: string; headline?: string }) =>
    request<import("./types").StoryRow>("/stories", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteStory: (id: string) =>
    request<{ id: string; deleted: boolean }>(`/stories/${id}`, {
      method: "DELETE",
    }),
  bulkDeleteStories: (ids: string[]) =>
    request<{ deleted: number; failed: number; errors: { id: string; error: string }[] }>(
      "/stories/bulk-delete",
      {
        method: "POST",
        body: JSON.stringify({ ids }),
      },
    ),
  autosaveStory: (id: string, body: unknown) =>
    request(`/stories/${id}/autosave`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  acquireLock: (id: string) =>
    request(`/stories/${id}/lock`, { method: "POST", body: "{}" }),
  releaseLock: (id: string) =>
    request(`/stories/${id}/unlock`, { method: "POST", body: "{}" }),
  rollback: (id: string, version: number) =>
    request(`/stories/${id}/rollback`, {
      method: "POST",
      body: JSON.stringify({ version }),
    }),

  submitStory: (id: string, note?: string) =>
    request(`/stories/${id}/submit`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  publishStory: (id: string, body?: { note?: string; commentsEnabled?: boolean }) =>
    request(`/stories/${id}/publish`, {
      method: "POST",
      body: JSON.stringify(body ?? {}),
    }),
  unpublishStory: (id: string, note?: string) =>
    request(`/stories/${id}/unpublish`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  rejectStory: (id: string, note: string) =>
    request(`/stories/${id}/reject`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  approveSyndicatedStory: (id: string) =>
    request(`/stories/${id}/approve-syndicated`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  approveSyndicatedBulk: (ids: string[]) =>
    request<{ approved: number; failed: number; errors: { id: string; error: string }[] }>(
      "/stories/syndicated/approve-bulk",
      { method: "POST", body: JSON.stringify({ ids }) },
    ),
  submitSyndicatedBulk: (ids: string[]) =>
    request<{ submitted: number; failed: number; errors: { id: string; error: string }[] }>(
      "/stories/syndicated/submit-bulk",
      { method: "POST", body: JSON.stringify({ ids }) },
    ),

  // Internal notes
  listStoryNotes: (storyId: string) =>
    request<import("./types").StoryNoteRow[]>(`/stories/${storyId}/notes`),
  createStoryNote: (storyId: string, body: string, parentId?: string) =>
    request<import("./types").StoryNoteRow>(`/stories/${storyId}/notes`, {
      method: "POST",
      body: JSON.stringify({ body, parentId }),
    }),
  updateStoryNote: (storyId: string, noteId: string, body: string) =>
    request(`/stories/${storyId}/notes/${noteId}`, {
      method: "PATCH",
      body: JSON.stringify({ body }),
    }),
  deleteStoryNote: (storyId: string, noteId: string) =>
    request(`/stories/${storyId}/notes/${noteId}`, { method: "DELETE" }),

  // Live blog
  listLiveEntries: (storyId: string) =>
    request<import("./types").LiveEntry[]>(`/stories/${storyId}/entries`),
  createLiveEntry: (
    storyId: string,
    body: { body: Record<string, unknown>; pinned?: boolean; keyEvent?: boolean; publish?: boolean },
  ) =>
    request<{ entry: import("./types").LiveEntry }>(`/stories/${storyId}/entries`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateLiveEntry: (
    storyId: string,
    entryId: string,
    body: Record<string, unknown>,
  ) =>
    request<{ entry: import("./types").LiveEntry }>(
      `/stories/${storyId}/entries/${entryId}`,
      { method: "PATCH", body: JSON.stringify(body) },
    ),
  deleteLiveEntry: (storyId: string, entryId: string) =>
    request(`/stories/${storyId}/entries/${entryId}`, { method: "DELETE" }),
  livePresence: (storyId: string) =>
    request<{ storyId: string; editors: { staffId: string; displayName: string }[] }>(
      `/stories/${storyId}/live-presence`,
      { method: "POST", body: "{}" },
    ),

  // Alerts
  listAlerts: () => request<import("./types").AlertRow[]>("/alerts"),
  createAlert: (body: {
    headline: string;
    level: string;
    url?: string;
    expiresAt?: string;
  }) =>
    request<import("./types").AlertRow>("/alerts", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateAlert: (id: string, body: Record<string, unknown>) =>
    request<import("./types").AlertRow>(`/alerts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  sendAlert: (id: string, confirmed: true, note?: string) =>
    request(`/alerts/${id}/send`, {
      method: "POST",
      body: JSON.stringify({ confirmed, note }),
    }),
  expireAlert: (id: string) =>
    request(`/alerts/${id}/expire`, { method: "POST", body: "{}" }),

  // Collections
  listCollections: () => request<import("./types").CollectionRow[]>("/collections"),
  getCollection: (id: string) =>
    request<import("./types").CollectionDetail>(`/collections/${id}`),
  createCollection: (body: {
    slug: string;
    name: string;
    type?: string;
    rules?: Record<string, unknown>;
  }) =>
    request<import("./types").CollectionRow>("/collections", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateCollection: (id: string, body: Record<string, unknown>) =>
    request(`/collections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  replaceCollectionItems: (
    id: string,
    items: import("./types").CollectionItemInput[],
  ) =>
    request(`/collections/${id}/items`, {
      method: "PUT",
      body: JSON.stringify({ items }),
    }),
  pickerStories: () =>
    request<import("./types").StoryPickerRow[]>("/collections/picker/stories"),

  // Sections
  listSections: () => request<import("./types").SectionRow[]>("/sections"),
  createSection: async (body: { slug: string; name: string; description?: string }) => {
    const res = await request<
      | { section: import("./types").SectionRow }
      | import("./types").SectionRow
    >("/sections", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return "section" in res ? res.section : res;
  },
  updateSection: (
    id: string,
    body: { name?: string; description?: string | null; status?: string },
  ) =>
    request<import("./types").SectionRow>(`/sections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // Media
  listAssets: (q?: string, kind?: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (kind) params.set("kind", kind);
    const qs = params.toString();
    return request<import("./types").AssetRow[]>(`/media/assets${qs ? `?${qs}` : ""}`);
  },
  createAsset: (body: { kind: string; filename?: string; mime?: string }) =>
    request<{ asset: import("./types").AssetRow; uploadPath: string }>("/media/assets", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  uploadAsset: async (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    const token = localStorage.getItem("newsroom_token") ?? "";
    const base = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";
    const res = await fetch(`${base}/media/assets/${id}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
    return res.json();
  },
  updateAsset: (id: string, body: Record<string, unknown>) =>
    request<import("./types").AssetRow>(`/media/assets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  // Staff & RBAC (requires staff.manage)
  listStaffUsers: () => request<import("./types").StaffUserRow[]>("/staff/users"),
  updateStaffUser: (
    id: string,
    body: { displayName?: string; email?: string; title?: string; status?: string },
  ) =>
    request<import("./types").StaffUserRow>(`/staff/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  listDesks: () => request<import("./types").DeskRow[]>("/staff/desks"),
  createDesk: (body: { slug: string; name: string }) =>
    request<import("./types").DeskRow>("/staff/desks", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  listRoleAssignments: () =>
    request<import("./types").RoleAssignmentRow[]>("/staff/role-assignments"),
  createRoleAssignment: (body: {
    userId: string;
    role: string;
    deskId?: string | null;
  }) =>
    request<import("./types").RoleAssignmentRow>("/staff/role-assignments", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  deleteRoleAssignment: (id: string) =>
    request<{ id: string; deleted: boolean }>(`/staff/role-assignments/${id}`, {
      method: "DELETE",
    }),

  // Syndication (Ittefaq)
  syndicationStatus: () =>
    request<{
      running: boolean;
      lastFinishedAt: string | null;
      enabled: boolean;
    }>("/syndication/status"),
  listSyndicationRuns: (limit = 10) =>
    request<
      Array<{
        id: string;
        sourceName: string;
        mode: string;
        status: string;
        startedAt: string;
        finishedAt: string | null;
        stats: {
          found?: number;
          matched?: number;
          imported?: number;
          skipped?: number;
          failed?: number;
          dateFrom?: string;
          dateTo?: string;
          errors?: { url: string; error: string }[];
        };
        triggeredBy: string | null;
      }>
    >(`/syndication/runs?limit=${limit}`),
  getSyndicationRun: (id: string) =>
    request<Record<string, unknown>>(`/syndication/runs/${id}`),
  startSyndicationRun: (body: {
    mode: "latest" | "date" | "range";
    categories?: string[];
    perCategory?: number;
    dateFrom?: string;
    dateTo?: string;
  }) =>
    request<{ runId: string }>("/syndication/runs", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  search: (q: string, cursor?: string) => {
    const base = import.meta.env.VITE_DELIVERY_URL ?? "http://localhost:8081";
    const params = new URLSearchParams({ q });
    if (cursor) params.set("cursor", cursor);
    return fetch(`${base}/api/v1/search?${params}`).then((r) => r.json());
  },
};
