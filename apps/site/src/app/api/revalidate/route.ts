import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

/**
 * On-demand ISR invalidation. Workers call this after Delivery purge
 * so homepage/story pages update without waiting for revalidate TTL.
 *
 * POST { "tags": ["homepage", "collection:home", "story:my-slug"] }
 * Header: x-revalidate-secret (required when REVALIDATE_SECRET is set)
 */
export async function POST(req: NextRequest) {
  const configured = process.env.REVALIDATE_SECRET;
  if (configured) {
    const provided = req.headers.get("x-revalidate-secret");
    if (provided !== configured) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const body = (await req.json().catch(() => ({}))) as {
    tags?: string[];
    paths?: string[];
  };
  const tags = Array.isArray(body.tags) ? body.tags.filter((t) => typeof t === "string") : [];
  const paths = Array.isArray(body.paths)
    ? body.paths.filter((p) => typeof p === "string" && p.startsWith("/"))
    : [];

  for (const tag of tags) {
    revalidateTag(tag);
  }
  for (const path of paths) {
    revalidatePath(path);
  }

  if (tags.includes("homepage") || tags.includes("collection:home")) {
    revalidatePath("/");
  }

  for (const tag of tags) {
    if (!tag.startsWith("story:")) continue;
    const slug = tag.slice("story:".length);
    // Prefer slug tags (hyphenated paths). UUID ids are still valid for revalidateTag.
    if (/^[a-z0-9]+(?:-[a-z0-9]+)+$/i.test(slug) && slug.length <= 120) {
      revalidatePath(`/stories/${slug}`);
    }
  }

  return NextResponse.json({
    revalidated: true,
    tags,
    paths,
    now: Date.now(),
  });
}
