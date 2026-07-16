import type { Editor, Range } from "@tiptap/core";

export type SlashItem = {
  title: string;
  description: string;
  keywords: string[];
  command: (ctx: { editor: Editor; range: Range }) => void;
};

export const SLASH_ITEMS: SlashItem[] = [
  {
    title: "Paragraph",
    description: "Plain text block",
    keywords: ["p", "text", "paragraph"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setParagraph().run();
    },
  },
  {
    title: "Heading 2",
    description: "Section heading",
    keywords: ["h2", "heading", "title"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleHeading({ level: 2 }).run();
    },
  },
  {
    title: "Heading 3",
    description: "Subsection heading",
    keywords: ["h3", "heading", "subtitle"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleHeading({ level: 3 }).run();
    },
  },
  {
    title: "Quote",
    description: "Block quotation",
    keywords: ["quote", "blockquote", "pull"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    title: "Bullet list",
    description: "Unordered list",
    keywords: ["ul", "bullet", "list"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    title: "Numbered list",
    description: "Ordered list",
    keywords: ["ol", "numbered", "list"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    title: "Divider",
    description: "Horizontal rule",
    keywords: ["hr", "divider", "line", "rule"],
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    title: "Image",
    description: "DAM asset by ID",
    keywords: ["image", "photo", "picture", "asset"],
    command: ({ editor, range }) => {
      const assetId = window.prompt("Asset ID from Media library");
      if (!assetId?.trim()) return;
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setImage({ src: `asset://${assetId.trim()}`, alt: "" })
        .run();
    },
  },
  {
    title: "Embed link",
    description: "URL or social embed",
    keywords: ["link", "embed", "url", "youtube", "tweet"],
    command: ({ editor, range }) => {
      const url = window.prompt("Paste embed URL");
      if (!url?.trim()) return;
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "paragraph",
          content: [
            {
              type: "text",
              text: url.trim(),
              marks: [{ type: "link", attrs: { href: url.trim() } }],
            },
          ],
        })
        .run();
    },
  },
];

export function filterSlashItems(query: string): SlashItem[] {
  const q = query.toLowerCase().trim();
  if (!q) return SLASH_ITEMS;
  return SLASH_ITEMS.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.includes(q)),
  );
}
