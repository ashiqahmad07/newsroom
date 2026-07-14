import type { ReactNode, ComponentType } from "react";
import type { CollectionItem } from "../../lib/delivery";

export function HeroRow({
  items,
  options,
}: {
  items: CollectionItem[];
  options?: Record<string, unknown>;
}) {
  const stories = items.filter((i) => i.story).map((i) => i.story!);
  const lead = stories[0];
  const rest = stories.slice(1, 4);
  const scheme = (options?.colorScheme as string) ?? "default";

  return (
    <section data-layout="HeroRow" data-scheme={scheme}>
      {lead && (
        <article>
          <h2>
            <a href={`/stories/${lead.slug}`}>{lead.headline}</a>
          </h2>
        </article>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
        {rest.map((s) => (
          <article key={s.id}>
            <h3>
              <a href={`/stories/${s.slug}`}>{s.headline}</a>
            </h3>
          </article>
        ))}
      </div>
    </section>
  );
}

export function FourColGrid({
  items,
  options,
}: {
  items: CollectionItem[];
  options?: Record<string, unknown>;
}) {
  const stories = items.filter((i) => i.story).map((i) => i.story!);
  const scheme = (options?.colorScheme as string) ?? "default";

  return (
    <section data-layout="FourColGrid" data-scheme={scheme}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "1rem" }}>
        {stories.map((s) => (
          <article key={s.id}>
            <h3>
              <a href={`/stories/${s.slug}`}>{s.headline}</a>
            </h3>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DefaultRow({ items }: { items: CollectionItem[] }) {
  return (
    <section data-layout="default">
      <ul>
        {items
          .filter((i) => i.story)
          .map((i) => (
            <li key={i.story!.id}>
              <a href={`/stories/${i.story!.slug}`}>{i.story!.headline}</a>
            </li>
          ))}
      </ul>
    </section>
  );
}

const layoutRegistry: Record<
  string,
  ComponentType<{ items: CollectionItem[]; options?: Record<string, unknown> }>
> = {
  HeroRow,
  FourColGrid,
};

export function LayoutRow({
  layout,
  items,
  options,
}: {
  layout?: string | undefined;
  items: CollectionItem[];
  options?: Record<string, unknown> | undefined;
}) {
  const Component = (layout && layoutRegistry[layout]) || DefaultRow;
  return (
    <Component
      items={items}
      {...(options ? { options } : {})}
    />
  );
}
