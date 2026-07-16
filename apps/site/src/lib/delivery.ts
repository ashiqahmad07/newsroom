export function deliveryBaseUrl(): string {
  if (typeof window !== "undefined") {
    return (
      process.env.NEXT_PUBLIC_DELIVERY_API_URL ??
      process.env.DELIVERY_API_URL ??
      "http://localhost:8081"
    );
  }
  return process.env.DELIVERY_API_URL ?? "http://localhost:8081";
}

export type StoryTeaser = {
  id: string;
  headline: string;
  slug: string;
  publishedAt?: string | null;
  heroImageUrl?: string | null;
  heroImage?: { url?: string | null } | null;
  dek?: string | null;
  summary?: string | null;
};

export type CollectionItem = {
  position: number;
  itemType: "story" | "collection";
  layout?: string;
  options?: Record<string, unknown>;
  story?: StoryTeaser;
  collection?: CollectionTree;
};

export type CollectionTree = {
  id: string;
  slug: string;
  name: string;
  type: string;
  items: CollectionItem[];
};

export type Story = {
  id: string;
  headline: string;
  slug: string;
  body: ProseDoc;
  customFields: Record<string, unknown>;
  seo: Record<string, unknown>;
  commentsEnabled?: boolean;
  publishedAt?: string | null;
  bylines: { staffId: string; role: string; display: string }[];
};

export type ProseDoc = {
  type: string;
  content?: ProseNode[];
};

export type ProseNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
};

export type Alert = {
  id: string;
  headline: string;
  level: string;
  url?: string | null;
};

export async function fetchCollection(
  slug: string,
  depth = 3,
  opts?: { noStore?: boolean },
): Promise<CollectionTree | null> {
  try {
    const tags = [`collection:${slug}`];
    if (slug === "home") tags.push("homepage");
    const res = await fetch(
      `${deliveryBaseUrl()}/api/v1/collections/${encodeURIComponent(slug)}?depth=${depth}`,
      opts?.noStore
        ? { cache: "no-store" }
        : { next: { revalidate: 120, tags } },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`collection ${slug}: ${res.status}`);
    return res.json() as Promise<CollectionTree>;
  } catch {
    return null;
  }
}

export async function fetchStory(slug: string): Promise<Story | null> {
  try {
    const res = await fetch(
      `${deliveryBaseUrl()}/api/v1/stories/${encodeURIComponent(slug)}`,
      { next: { revalidate: 120, tags: [`story:${slug}`] } },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`story ${slug}: ${res.status}`);
    return res.json() as Promise<Story>;
  } catch {
    return null;
  }
}

export async function fetchAlerts(): Promise<Alert[]> {
  try {
    const res = await fetch(`${deliveryBaseUrl()}/api/v1/alerts`, {
      next: { revalidate: 30, tags: ["alerts"] },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { alerts: Alert[] };
    return data.alerts ?? [];
  } catch {
    return [];
  }
}

export type SearchResult = {
  id: string;
  slug: string;
  headline: string;
  snippet: string;
  publishedAt?: string;
};

export async function fetchSectionStories(
  slug: string,
  limit = 24,
): Promise<StoryTeaser[]> {
  try {
    const res = await fetch(
      `${deliveryBaseUrl()}/api/v1/sections/${encodeURIComponent(slug)}/stories?limit=${limit}`,
      { cache: "no-store" },
    );
    if (res.status === 404) return [];
    if (!res.ok) throw new Error(`section ${slug}: ${res.status}`);
    const data = (await res.json()) as { stories?: StoryTeaser[] };
    return data.stories ?? [];
  } catch {
    return [];
  }
}

export async function fetchSearch(
  q: string,
  cursor?: string,
): Promise<{ results: SearchResult[]; cursor?: string }> {
  const params = new URLSearchParams({ q });
  if (cursor) params.set("cursor", cursor);
  const res = await fetch(
    `${deliveryBaseUrl()}/api/v1/search?${params}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(`search failed: ${res.status}`);
  return res.json() as Promise<{ results: SearchResult[]; cursor?: string }>;
}
