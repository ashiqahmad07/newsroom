export type IttefaqCategory = {
  path: string;
  nameBn: string;
  sectionSlug: string;
};

/** Verified crawl list (2026-07-16). */
export const ITTEFAQ_CATEGORIES: IttefaqCategory[] = [
  { path: "/national", nameBn: "জাতীয়", sectionSlug: "national" },
  { path: "/politics", nameBn: "রাজনীতি", sectionSlug: "politics" },
  { path: "/country", nameBn: "সারাদেশ", sectionSlug: "country" },
  { path: "/world-news", nameBn: "আন্তর্জাতিক", sectionSlug: "international" },
  { path: "/sports", nameBn: "খেলা", sectionSlug: "sports" },
  { path: "/entertainment", nameBn: "বিনোদন", sectionSlug: "entertainment" },
  { path: "/business", nameBn: "বাণিজ্য", sectionSlug: "business" },
  { path: "/tech", nameBn: "প্রযুক্তি", sectionSlug: "technology" },
  { path: "/opinion", nameBn: "মতামত", sectionSlug: "opinion" },
  { path: "/capital", nameBn: "রাজধানী", sectionSlug: "capital" },
];

export const LATEST_NEWS_PATH = "/latest-news";

export function sectionSlugForCategoryPath(path: string): string | null {
  const hit = ITTEFAQ_CATEGORIES.find((c) => c.path === path);
  return hit?.sectionSlug ?? null;
}

export function categoriesBySlug(
  slugs?: string[],
): IttefaqCategory[] {
  if (!slugs?.length) return ITTEFAQ_CATEGORIES;
  const set = new Set(slugs);
  return ITTEFAQ_CATEGORIES.filter(
    (c) => set.has(c.sectionSlug) || set.has(c.path.replace(/^\//, "")),
  );
}
