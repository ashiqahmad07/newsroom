/**
 * Build a URL-safe slug from a Bangla/English headline.
 * Keeps Bengali letters; strips other punctuation; ASCII-lowercases Latin.
 */
export function slugifyHeadline(headline: string, maxLen = 80): string {
  const base = headline
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  const truncated = base.slice(0, maxLen).replace(/-$/, "");
  return truncated || `story-${Date.now()}`;
}

export function nextSlugCandidate(base: string, attempt: number): string {
  if (attempt <= 1) return base;
  return `${base}-${attempt}`;
}
