import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { useEffect } from "react";

interface Props {
  value: Record<string, unknown>;
  onChange: (doc: Record<string, unknown>) => void;
}

export function StoryBodyEditor({ value, onChange }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: "Write the story… Type / for blocks" }),
      Link.configure({ openOnClick: false }),
      Image.configure({ inline: false }),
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
    <div className="rounded border border-zinc-300 bg-white">
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 p-2">
        <ToolbarButton
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
          label="Bold"
        />
        <ToolbarButton
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          label="Italic"
        />
        <ToolbarButton
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          label="H2"
        />
        <ToolbarButton
          onClick={() => {
            const url = window.prompt("Embed URL (YouTube, tweet, etc.)");
            if (url) editor.chain().focus().setLink({ href: url }).run();
          }}
          label="Embed link"
        />
        <ToolbarButton
          onClick={() => {
            const assetId = window.prompt("Asset ID (DAM — Phase 8)");
            if (assetId) {
              editor.chain().focus().setImage({ src: `asset://${assetId}`, alt: "" }).run();
            }
          }}
          label="Image"
        />
      </div>
      <EditorContent editor={editor} className="prose max-w-none min-h-[320px] p-4" />
    </div>
  );
}

function ToolbarButton({
  onClick,
  label,
  active,
}: {
  onClick: () => void;
  label: string;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-2 py-1 text-xs font-medium ${
        active ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
      }`}
    >
      {label}
    </button>
  );
}
