"use client";

import dynamic from "next/dynamic";
import type { CollectionItem } from "../../lib/delivery";
import { LayoutRow } from "../layouts/LayoutRegistry";

const LazyLayoutRow = dynamic(
  () => import("../layouts/LayoutRegistry").then((m) => m.LayoutRow),
  { loading: () => <p aria-busy="true">Loading…</p> },
);

export function CollectionView({
  items,
  eagerCount = 1,
}: {
  items: CollectionItem[];
  eagerCount?: number;
}) {
  const rows = groupTopLevelRows(items);

  return (
    <div>
      {rows.map((row, index) =>
        index < eagerCount ? (
          <LayoutRow
            key={row.key}
            layout={row.layout}
            items={row.items}
            options={row.options}
          />
        ) : (
          <LazyLayoutRow
            key={row.key}
            layout={row.layout}
            items={row.items}
            options={row.options}
          />
        ),
      )}
    </div>
  );
}

type RowGroup = {
  key: string;
  layout?: string | undefined;
  options?: Record<string, unknown> | undefined;
  items: CollectionItem[];
};

function groupTopLevelRows(items: CollectionItem[]): RowGroup[] {
  return items.map((item) => {
    if (item.itemType === "collection" && item.collection) {
      return {
        key: item.collection.id,
        ...(item.layout ? { layout: item.layout } : {}),
        ...(item.options ? { options: item.options } : {}),
        items: item.collection.items,
      };
    }
    return {
      key: item.story?.id ?? `pos-${item.position}`,
      ...(item.layout ? { layout: item.layout } : {}),
      ...(item.options ? { options: item.options } : {}),
      items: [item],
    };
  });
}
