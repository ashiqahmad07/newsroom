import type { ArticleBlock, ProseDoc, ProseNode } from "./types";

function textNode(text: string): ProseNode {
  return { type: "text", text };
}

function paragraph(text: string): ProseNode {
  return { type: "paragraph", content: text ? [textNode(text)] : [] };
}

export function blocksToProseMirror(
  blocks: ArticleBlock[],
  assetIdByUrl: Map<string, string>,
): ProseDoc {
  const content: ProseNode[] = [];

  for (const block of blocks) {
    if (block.type === "paragraph") {
      content.push(paragraph(block.text));
      continue;
    }
    if (block.type === "heading") {
      content.push({
        type: "heading",
        attrs: { level: block.level },
        content: [textNode(block.text)],
      });
      continue;
    }
    if (block.type === "quote") {
      content.push({
        type: "blockquote",
        content: [paragraph(block.text)],
      });
      continue;
    }
    if (block.type === "image") {
      const assetId = assetIdByUrl.get(block.src);
      if (!assetId) continue;
      content.push({
        type: "image",
        attrs: {
          assetId,
          src: `asset://${assetId}`,
          alt: block.alt ?? "",
          caption: block.caption ?? "",
        },
      });
    }
  }

  if (content.length === 0) {
    content.push(paragraph(""));
  }

  return { type: "doc", content };
}
