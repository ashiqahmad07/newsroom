import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArticleLinks, parseArticleLinksWithDates } from "../list-parser";
import { parseArticle } from "../article-parser";
import { blocksToProseMirror } from "../to-prosemirror";
import { slugifyHeadline } from "../slug";
import { extractAjaxPager } from "../ajax-list";
import {
  parseBangladeshDayRange,
  publishedAtInRange,
} from "../date-range";

const fixtures = join(__dirname, "../__fixtures__");

function load(name: string): string {
  return readFileSync(join(fixtures, name), "utf8");
}

describe("ittefaq list-parser", () => {
  it("extracts unique numeric article links from a category page", () => {
    const html = load("national.html");
    const links = parseArticleLinks(html);
    expect(links.length).toBeGreaterThan(5);
    const ids = links.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(links[0]?.url).toMatch(/ittefaq\.com\.bd\/\d+\//);
  });

  it("extracts publishedAt from listing cards", () => {
    const html = load("national.html");
    const links = parseArticleLinksWithDates(html);
    const withDates = links.filter((l) => l.publishedAt);
    expect(withDates.length).toBeGreaterThan(5);
    expect(withDates[0]?.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe("ittefaq ajax-list", () => {
  it("extracts infinite-scroll pager config", () => {
    const html = load("national.html");
    const pager = extractAjaxPager(html);
    expect(pager).toEqual(
      expect.objectContaining({
        widgetId: "459",
        pageId: "1100",
        pageSize: 20,
      }),
    );
  });
});

describe("ittefaq date-range", () => {
  it("parses Bangladesh day boundaries", () => {
    const range = parseBangladeshDayRange("2026-07-15");
    expect(range.dateFrom).toBe("2026-07-15");
    expect(range.dateTo).toBe("2026-07-15");
    expect(publishedAtInRange("2026-07-15T23:59:00+06:00", range.start, range.end)).toBe(true);
    expect(publishedAtInRange("2026-07-14T23:59:00+06:00", range.start, range.end)).toBe(false);
  });
});

describe("ittefaq article-parser", () => {
  it("parses NewsArticle JSON-LD + body paragraphs", () => {
    const html = load("article-798733.html");
    const parsed = parseArticle(
      html,
      "https://www.ittefaq.com.bd/798733/test-slug",
    );
    expect(parsed.sourceRef).toBe("798733");
    expect(parsed.headline.length).toBeGreaterThan(5);
    expect(parsed.blocks.some((b) => b.type === "paragraph")).toBe(true);
    expect(
      parsed.blocks.filter((b) => b.type === "paragraph").length,
    ).toBeGreaterThan(0);
  });
});

describe("ittefaq to-prosemirror", () => {
  it("converts blocks and maps image asset ids", () => {
    const doc = blocksToProseMirror(
      [
        { type: "paragraph", text: "হ্যালো" },
        { type: "heading", level: 2, text: "শিরোনাম" },
        {
          type: "image",
          src: "https://cdn.ittefaqbd.com/a.jpg",
          alt: "pic",
        },
        { type: "quote", text: "উদ্ধৃতি" },
      ],
      new Map([["https://cdn.ittefaqbd.com/a.jpg", "asset-1"]]),
    );
    expect(doc.type).toBe("doc");
    expect(doc.content[0]?.type).toBe("paragraph");
    expect(doc.content[1]?.type).toBe("heading");
    expect(doc.content[2]?.type).toBe("image");
    expect(doc.content[2]?.attrs?.assetId).toBe("asset-1");
    expect(doc.content[3]?.type).toBe("blockquote");
  });
});

describe("ittefaq slug", () => {
  it("keeps bangla letters in slug", () => {
    const slug = slugifyHeadline("ঢাকায় বড় খবর!");
    expect(slug.length).toBeGreaterThan(3);
    expect(slug).toMatch(/[\u0980-\u09FF]/);
    expect(slug).not.toMatch(/!/);
  });
});
