import type { IttefaqCategory } from "./categories";
import {
  estimateDateScrapeMaxPages,
  publishedAtInRange,
  type BangladeshDayRange,
} from "./date-range";
import { fetchAllListingPages } from "./ajax-list";
import { IttefaqFetcher } from "./fetcher";
import { ITTEFAQ_ORIGIN, type ArticleLink } from "./types";

export async function fetchCategoryLinksInRange(
  category: IttefaqCategory,
  range: BangladeshDayRange,
  fetcher: IttefaqFetcher,
): Promise<ArticleLink[]> {
  const listUrl = `${ITTEFAQ_ORIGIN}${category.path}`;
  const maxPages = estimateDateScrapeMaxPages(range.start);
  const matched: ArticleLink[] = [];
  let emptyStreak = 0;
  let sawInRange = false;
  let pageIndex = 0;

  await fetchAllListingPages(listUrl, fetcher, {
    maxPages,
    onPage: (batch) => {
      pageIndex++;
      let pageMatches = 0;
      const times: number[] = [];

      for (const link of batch) {
        if (link.publishedAt) {
          const t = new Date(link.publishedAt).getTime();
          if (!Number.isNaN(t)) times.push(t);
        }
        if (publishedAtInRange(link.publishedAt, range.start, range.end)) {
          matched.push(link);
          pageMatches++;
        }
      }

      if (pageMatches > 0) {
        sawInRange = true;
        emptyStreak = 0;
      } else {
        emptyStreak++;
      }

      const oldestInBatch = times.length ? Math.min(...times) : null;
      if (
        oldestInBatch !== null &&
        oldestInBatch < range.start.getTime() &&
        ((sawInRange && emptyStreak >= 2) || (!sawInRange && pageIndex >= 4))
      ) {
        return false;
      }
      return true;
    },
  });

  const seen = new Set<string>();
  return matched.filter((link) => {
    if (seen.has(link.id)) return false;
    seen.add(link.id);
    return true;
  });
}
