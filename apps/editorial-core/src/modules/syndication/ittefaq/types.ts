export const ITTEFAQ_ORIGIN = "https://www.ittefaq.com.bd";

export type ArticleLink = {
  id: string;
  url: string;
  publishedAt?: string;
};

export type ArticleBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "quote"; text: string }
  | { type: "image"; src: string; alt?: string; caption?: string };

export type ParsedArticle = {
  sourceRef: string;
  url: string;
  headline: string;
  summary?: string;
  publishedAt?: string;
  heroImageUrl?: string;
  heroImageCaption?: string;
  author?: string;
  blocks: ArticleBlock[];
};

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ParseError";
  }
}

export type ProseMark = { type: string; attrs?: Record<string, unknown> };
export type ProseNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseNode[];
  text?: string;
  marks?: ProseMark[];
};
export type ProseDoc = { type: "doc"; content: ProseNode[] };
