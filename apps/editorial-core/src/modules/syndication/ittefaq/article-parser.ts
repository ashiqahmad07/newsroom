import * as cheerio from "cheerio";
import {
  ParseError,
  type ArticleBlock,
  type ParsedArticle,
} from "./types";
import { normalizeIttefaqUrl } from "./fetcher";

function textOf($el: cheerio.Cheerio<any>): string {
  return $el.text().replace(/\s+/g, " ").trim();
}

function pickNewsArticleLd(
  $: cheerio.CheerioAPI,
): Record<string, unknown> | null {
  const scripts = $('script[type="application/ld+json"]');
  for (let i = 0; i < scripts.length; i++) {
    const raw = $(scripts[i]).html()?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const candidates = Array.isArray(parsed) ? parsed : [parsed];
      for (const c of candidates) {
        if (
          c &&
          typeof c === "object" &&
          (c as { "@type"?: string })["@type"] === "NewsArticle"
        ) {
          return c as Record<string, unknown>;
        }
      }
    } catch {
      // ignore bad ld+json
    }
  }
  return null;
}

function og($: cheerio.CheerioAPI, prop: string): string | undefined {
  const content =
    $(`meta[property="${prop}"]`).attr("content") ||
    $(`meta[name="${prop}"]`).attr("content");
  return content?.trim() || undefined;
}

function extractSourceRef(url: string): string {
  const m = url.match(/ittefaq\.com\.bd\/(\d+)\//i) || url.match(/\/(\d+)\//);
  if (!m?.[1]) throw new ParseError(`Cannot extract article id from ${url}`);
  return m[1];
}

function extractBlocks($: cheerio.CheerioAPI): ArticleBlock[] {
  const holders = [
    ".jw_detail_content_holder",
    ".content_detail_body",
    "article .detail_content",
  ];
  let $root: cheerio.Cheerio<any> | null = null;
  for (const sel of holders) {
    const found = $(sel).first();
    if (found.length) {
      $root = found;
      break;
    }
  }
  if (!$root) throw new ParseError("Article body container not found");

  $root
    .find(
      ".detail_widget2, .contents_listing, .social_share, .ads, script, style, iframe",
    )
    .remove();

  const blocks: ArticleBlock[] = [];

  $root.children().each((_, el) => {
    const tag = ((el as { tagName?: string }).tagName ?? "").toLowerCase();
    const $el = $(el);

    if (tag === "p") {
      const text = textOf($el);
      if (!text) return;
      blocks.push({ type: "paragraph", text });
      return;
    }
    if (tag === "h2" || tag === "h3") {
      const text = textOf($el);
      if (!text) return;
      blocks.push({ type: "heading", level: tag === "h2" ? 2 : 3, text });
      return;
    }
    if (tag === "blockquote") {
      const text = textOf($el);
      if (!text) return;
      blocks.push({ type: "quote", text });
      return;
    }
    if (tag === "figure" || tag === "div") {
      const $img = $el.find("img").first();
      if ($img.length) {
        const src = $img.attr("data-src") || $img.attr("src") || "";
        if (!src || src.startsWith("data:")) return;
        const caption = textOf($el.find("figcaption").first()) || undefined;
        const alt = $img.attr("alt")?.trim();
        blocks.push({
          type: "image",
          src: normalizeIttefaqUrl(src),
          ...(alt ? { alt } : {}),
          ...(caption ? { caption } : {}),
        });
      }
      if (tag === "div") {
        $el.find("> p").each((__, p) => {
          const text = textOf($(p));
          if (text) blocks.push({ type: "paragraph", text });
        });
      }
      return;
    }
    if (tag === "img") {
      const src = $el.attr("data-src") || $el.attr("src") || "";
      if (!src || src.startsWith("data:")) return;
      const alt = $el.attr("alt")?.trim();
      blocks.push({
        type: "image",
        src: normalizeIttefaqUrl(src),
        ...(alt ? { alt } : {}),
      });
    }
  });

  const paragraphs = blocks.filter((b) => b.type === "paragraph");
  if (paragraphs.length === 0) {
    throw new ParseError("Article body yielded 0 paragraphs");
  }
  return blocks;
}

export function parseArticle(html: string, url: string): ParsedArticle {
  const $ = cheerio.load(html);
  const ld = pickNewsArticleLd($);
  const sourceRef = extractSourceRef(url);

  const headline =
    (typeof ld?.headline === "string" ? ld.headline : undefined) ||
    og($, "og:title") ||
    $("h1").first().text().trim();
  if (!headline) throw new ParseError("Missing headline");

  const summary =
    (typeof ld?.description === "string" ? ld.description : undefined) ||
    og($, "og:description");

  const publishedAt =
    (typeof ld?.datePublished === "string" ? ld.datePublished : undefined) ||
    og($, "article:published_time");

  let heroImageUrl: string | undefined;
  const ldImage = ld?.image;
  if (typeof ldImage === "string") heroImageUrl = ldImage;
  else if (ldImage && typeof ldImage === "object" && "url" in ldImage) {
    heroImageUrl = String((ldImage as { url: unknown }).url);
  }
  heroImageUrl = heroImageUrl || og($, "og:image");
  if (heroImageUrl) heroImageUrl = normalizeIttefaqUrl(heroImageUrl);

  let author: string | undefined;
  const ldAuthor = ld?.author;
  if (typeof ldAuthor === "string") author = ldAuthor;
  else if (ldAuthor && typeof ldAuthor === "object" && "name" in ldAuthor) {
    author = String((ldAuthor as { name: unknown }).name);
  }

  const blocks = extractBlocks($);

  return {
    sourceRef,
    url: decodeURI(normalizeIttefaqUrl(url)),
    headline,
    blocks,
    ...(summary ? { summary } : {}),
    ...(publishedAt ? { publishedAt } : {}),
    ...(heroImageUrl ? { heroImageUrl } : {}),
    ...(author ? { author } : {}),
  };
}
