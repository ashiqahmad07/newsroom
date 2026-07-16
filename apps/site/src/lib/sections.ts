/** Site section nav — TODO: replace with Delivery API sections when available. */
export type SiteSection = {
  slug: string;
  nameBn: string;
  nameEn: string;
};

export const SECTIONS: SiteSection[] = [
  { slug: "national", nameBn: "জাতীয়", nameEn: "Bangladesh" },
  { slug: "politics", nameBn: "রাজনীতি", nameEn: "Politics" },
  { slug: "international", nameBn: "আন্তর্জাতিক", nameEn: "International" },
  { slug: "sports", nameBn: "খেলা", nameEn: "Sports" },
  { slug: "entertainment", nameBn: "বিনোদন", nameEn: "Entertainment" },
  { slug: "business", nameBn: "বাণিজ্য", nameEn: "Business" },
  { slug: "technology", nameBn: "প্রযুক্তি", nameEn: "Tech" },
  { slug: "country", nameBn: "সারাদেশ", nameEn: "Country" },
  { slug: "capital", nameBn: "রাজধানী", nameEn: "Capital" },
  { slug: "opinion", nameBn: "মতামত", nameEn: "Opinion" },
];

export function getSectionBySlug(slug: string): SiteSection | null {
  return SECTIONS.find((s) => s.slug === slug) ?? null;
}

export function sectionHref(slug: string): string {
  return `/sections/${slug}`;
}
