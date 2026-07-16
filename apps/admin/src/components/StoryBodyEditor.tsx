import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { useEffect } from "react";
import { SlashCommandExtension } from "./editor/SlashCommandExtension";

interface Props {
  value: Record<string, unknown>;
  onChange: (doc: Record<string, unknown>) => void;
}

export function StoryBodyEditor({ value, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Placeholder.configure({ placeholder: "Write the story… Type / for blocks" }),
      Link.configure({ openOnClick: false, autolink: true }),
      Image.configure({ inline: false }),
      SlashCommandExtension,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => onChange(ed.getJSON() as Record<string, unknown>),
  });

  useEffect(() => {
    if (!editor) return;
    const current = JSON.stringify(editor.getJSON());
    const incoming = JSON.stringify(value);
    if (current !== incoming) {
      editor.commands.setContent(value, false);
    }
  }, [editor, value]);

  if (!editor) return null;

  return (
    <div className="story-editor rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-1 border-b border-zinc-100 px-3 py-2">
        <ToolbarButton
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
          label="B"
          title="Bold"
        />
        <ToolbarButton
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          label="I"
          title="Italic"
        />
        <span className="mx-1 h-5 w-px bg-zinc-200" />
        <ToolbarButton
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          label="H2"
          title="Heading 2"
        />
        <ToolbarButton
          active={editor.isActive("heading", { level: 3 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          label="H3"
          title="Heading 3"
        />
        <ToolbarButton
          active={editor.isActive("blockquote")}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          label="Quote"
          title="Blockquote"
        />
        <ToolbarButton
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          label="List"
          title="Bullet list"
        />
        <span className="mx-1 h-5 w-px bg-zinc-200" />
        <ToolbarButton
          onClick={() => {
            const url = window.prompt("Embed URL (YouTube, tweet, etc.)");
            if (url) editor.chain().focus().setLink({ href: url }).run();
          }}
          label="Link"
          title="Insert link"
        />
        <ToolbarButton
          onClick={() => {
            const assetId = window.prompt("Asset ID from Media library");
            if (assetId) {
              editor
                .chain()
                .focus()
                .setImage({ src: `asset://${assetId}`, alt: "" })
                .run();
            }
          }}
          label="Image"
          title="Insert image"
        />
        <span className="ml-auto text-xs text-zinc-400">Type / for blocks</span>
      </div>
      <EditorContent editor={editor} className="story-editor-content min-h-[360px] px-5 py-4" />
    </div>
  );
}

function ToolbarButton({
  onClick,
  label,
  title,
  active,
}: {
  onClick: () => void;
  label: string;
  title?: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded px-2 py-1 text-xs font-medium ${
        active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
      }`}
    >
      {label}
    </button>
  );
}
