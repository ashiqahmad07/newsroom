import * as cheerio from "cheerio";
import { ITTEFAQ_ORIGIN } from "./types";
import { IttefaqFetcher } from "./fetcher";
import { parseArticleLinksWithDates } from "./list-parser";

export type AjaxPager = {
  widgetId: string;
  pageId: string;
  subpageId: string;
  pageSize: number;
  initialOffset: number;
  archiveTime: string;
};

type AjaxResponse = {
  html?: string;
  finished?: boolean | number | string;
};

/** Extract infinite-scroll widget config from a category or archive page. */
export function extractAjaxPager(html: string): AjaxPager | null {
  const $ = cheerio.load(html);
  const $loadMore = $(".ajax_load_more[data-fkpageid]").first();
  if (!$loadMore.length) return null;

  const idAttr = $loadMore.attr("id") ?? "";
  const widgetMatch = idAttr.match(/ajax_load_more_(\d+)/);
  const widgetId = widgetMatch?.[1];
  const pageId = $loadMore.attr("data-fkpageid")?.trim();
  if (!widgetId || !pageId) return null;

  const pageSizeMatch = html.match(
    new RegExp(`number_of_items_${widgetId}\\s*=\\s*(\\d+)`),
  );
  const pageSize = pageSizeMatch ? Number(pageSizeMatch[1]) : 20;
  const startFrom = Number($loadMore.attr("data-startfrom") ?? pageSize);

  return {
    widgetId,
    pageId,
    subpageId: $loadMore.attr("data-subpageid")?.trim() || "0",
    pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20,
    initialOffset: Number.isFinite(startFrom) ? startFrom : pageSize,
    archiveTime: $loadMore.attr("data-archivetime")?.trim() ?? "",
  };
}

function ajaxUrl(pager: AjaxPager, start: number): string {
  const params = new URLSearchParams({
    widget: pager.widgetId,
    start: String(start),
    count: String(pager.pageSize),
    page_id: pager.pageId,
    subpage_id: pager.subpageId,
    author: "0",
    tags: "",
    archive_time: pager.archiveTime,
    filter: "",
  });
  return `${ITTEFAQ_ORIGIN}/api/theme_engine/get_ajax_contents?${params}`;
}

async function fetchAjaxHtml(
  pager: AjaxPager,
  start: number,
  fetcher: IttefaqFetcher,
): Promise<{ html: string; finished: boolean }> {
  const url = ajaxUrl(pager, start);
  const raw = await fetcher.fetchJson<AjaxResponse>(url);
  const finished =
    raw.finished === true ||
    raw.finished === 1 ||
    raw.finished === "1" ||
    !raw.html;
  return { html: raw.html ?? "", finished };
}

export async function fetchAllListingPages(
  listUrl: string,
  fetcher: IttefaqFetcher,
  opts: {
    maxPages?: number;
    onPage?: (
      links: ReturnType<typeof parseArticleLinksWithDates>,
    ) => boolean | void;
  } = {},
): Promise<ReturnType<typeof parseArticleLinksWithDates>> {
  const firstHtml = await fetcher.fetchHtml(listUrl);
  const pager = extractAjaxPager(firstHtml);
  const seen = new Set<string>();
  const all: ReturnType<typeof parseArticleLinksWithDates> = [];

  const addLinks = (html: string): boolean => {
    const batch = parseArticleLinksWithDates(html);
    const newLinks: typeof batch = [];
    for (const link of batch) {
      if (seen.has(link.id)) continue;
      seen.add(link.id);
      all.push(link);
      newLinks.push(link);
    }
    if (opts.onPage) {
      const stop = opts.onPage(newLinks);
      if (stop === false) return false;
    }
    return true;
  };

  if (!addLinks(firstHtml)) return all;
  if (!pager) return all;

  const maxPages = opts.maxPages ?? 150;
  let start = pager.initialOffset;
  let finished = false;

  for (let page = 0; page < maxPages && !finished; page++) {
    const batch = await fetchAjaxHtml(pager, start, fetcher);
    if (!batch.html) break;
    if (!addLinks(batch.html)) break;
    finished = batch.finished;
    start += pager.pageSize;
  }

  return all;
}
