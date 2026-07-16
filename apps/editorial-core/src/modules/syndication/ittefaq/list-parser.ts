import * as cheerio from "cheerio";
import { ITTEFAQ_ORIGIN, type ArticleLink } from "./types";
import { normalizeIttefaqUrl } from "./fetcher";

const ARTICLE_HREF =
  /^(?:https?:)?\/\/(?:www\.)?ittefaq\.com\.bd\/(\d+)\/([^?#]*)/i;
const ARTICLE_PATH = /^\/(\d+)\/([^?#]*)/;

function extractLinkFromHref(href: string): ArticleLink | null {
  let id: string | undefined;
  let pathSlug = "";

  const abs = href.match(ARTICLE_HREF);
  if (abs) {
    id = abs[1];
    pathSlug = abs[2] ?? "";
  } else {
    const rel = href.match(ARTICLE_PATH);
    if (rel) {
      id = rel[1];
      pathSlug = rel[2] ?? "";
    }
  }
  if (!id) return null;

  const url = normalizeIttefaqUrl(
    href.startsWith("http") || href.startsWith("//")
      ? href
      : `${ITTEFAQ_ORIGIN}/${id}/${pathSlug}`,
  );
  return { id, url: decodeURI(url) };
}

function publishedAtNear($: cheerio.CheerioAPI, el: unknown): string | undefined {
  const $el = $(el as never);
  const $card = $el.closest(".each, .info, .col_in, [class*='content_']");
  const published =
    $card.find(".time.aitm[data-published]").first().attr("data-published") ??
    $el.parents().find(".time.aitm[data-published]").first().attr("data-published");
  return published?.trim() || undefined;
}

export function parseArticleLinks(html: string): ArticleLink[] {
  return parseArticleLinksWithDates(html).map(({ id, url }) => ({ id, url }));
}

export function parseArticleLinksWithDates(html: string): ArticleLink[] {
  const $ = cheerio.load(html);
  const seen = new Set<string>();
  const out: ArticleLink[] = [];

  $("a[href]").each((_, el) => {
    const href = ($(el).attr("href") ?? "").trim();
    if (!href) return;

    const link = extractLinkFromHref(href);
    if (!link || seen.has(link.id)) return;
    seen.add(link.id);

    const publishedAt = publishedAtNear($, el);
    out.push(publishedAt ? { ...link, publishedAt } : link);
  });

  return out;
}
