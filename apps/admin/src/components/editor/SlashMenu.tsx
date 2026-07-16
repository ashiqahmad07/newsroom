import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import type { SlashItem } from "./slash-commands";

export type SlashMenuRef = {
  onKeyDown: (event: KeyboardEvent) => boolean;
};

type Props = {
  items: SlashItem[];
  command: (item: SlashItem) => void;
};

export const SlashMenu = forwardRef<SlashMenuRef, Props>(function SlashMenu(
  { items, command },
  ref,
) {
  const [selected, setSelected] = useState(0);

  useEffect(() => setSelected(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: (event) => {
      if (event.key === "ArrowUp") {
        setSelected((i) => (i + items.length - 1) % items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        setSelected((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === "Enter") {
        const item = items[selected];
        if (item) command(item);
        return true;
      }
      return false;
    },
  }));

  if (items.length === 0) {
    return (
      <div className="slash-menu rounded-lg border border-zinc-200 bg-white p-2 text-sm text-zinc-500 shadow-lg">
        No blocks match
      </div>
    );
  }

  return (
    <div className="slash-menu max-h-72 overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-lg">
      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
        Insert block
      </p>
      {items.map((item, index) => (
        <button
          key={item.title}
          type="button"
          className={`flex w-full flex-col items-start px-3 py-2 text-left text-sm ${
            index === selected ? "bg-zinc-100" : "hover:bg-zinc-50"
          }`}
          onMouseEnter={() => setSelected(index)}
          onMouseDown={(e) => {
            e.preventDefault();
            command(item);
          }}
        >
          <span className="font-medium text-zinc-900">{item.title}</span>
          <span className="text-xs text-zinc-500">{item.description}</span>
        </button>
      ))}
    </div>
  );
});
