import type { ProseDoc, ProseNode } from "../../lib/delivery";
import type { ReactNode } from "react";

const blockRegistry: Record<
  string,
  (node: ProseNode, key: string) => ReactNode
> = {
  paragraph: (node, key) => (
    <p key={key} className="article-body-p">
      {node.content?.map((child, i) => renderInline(child, `${key}-${i}`))}
    </p>
  ),
  heading: (node, key) => {
    const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 2)));
    const children = node.content?.map((child, i) =>
      renderInline(child, `${key}-${i}`),
    );
    const className = `article-body-h article-body-h${level}`;
    switch (level) {
      case 1:
        return (
          <h1 key={key} className={className}>
            {children}
          </h1>
        );
      case 2:
        return (
          <h2 key={key} className={className}>
            {children}
          </h2>
        );
      case 3:
        return (
          <h3 key={key} className={className}>
            {children}
          </h3>
        );
      case 4:
        return (
          <h4 key={key} className={className}>
            {children}
          </h4>
        );
      case 5:
        return (
          <h5 key={key} className={className}>
            {children}
          </h5>
        );
      default:
        return (
          <h6 key={key} className={className}>
            {children}
          </h6>
        );
    }
  },
  bulletList: (node, key) => (
    <ul key={key} className="article-body-ul">
      {node.content?.map((child, i) => renderNode(child, `${key}-${i}`))}
    </ul>
  ),
  orderedList: (node, key) => (
    <ol key={key} className="article-body-ol">
      {node.content?.map((child, i) => renderNode(child, `${key}-${i}`))}
    </ol>
  ),
  listItem: (node, key) => (
    <li key={key} className="article-body-li">
      {node.content?.map((child, i) => renderNode(child, `${key}-${i}`))}
    </li>
  ),
  blockquote: (node, key) => (
    <blockquote key={key} className="article-body-quote">
      {node.content?.map((child, i) => renderNode(child, `${key}-${i}`))}
    </blockquote>
  ),
  image: (node, key) => {
    const url =
      (node.attrs?.resolvedUrl as string) ??
      (node.attrs?.src as string) ??
      "";
    const alt = (node.attrs?.alt as string) ?? "";
    const caption = (node.attrs?.caption as string) ?? "";
    if (!url) return null;
    return (
      <figure key={key} className="article-inline-figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt} loading="lazy" className="article-body-img" />
        {caption ? (
          <figcaption className="article-inline-caption">{caption}</figcaption>
        ) : null}
      </figure>
    );
  },
  storyRef: (node, key) => {
    const resolved = node.attrs?.resolvedStory as
      | { headline: string; slug: string }
      | undefined;
    if (!resolved) return null;
    return (
      <a
        key={key}
        href={`/stories/${resolved.slug}`}
        className="article-body-story-ref"
      >
        {resolved.headline}
      </a>
    );
  },
};

function renderInline(node: ProseNode, key: string): ReactNode {
  if (node.type === "text") {
    let el: ReactNode = node.text ?? "";
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") el = <strong key={`${key}-b`}>{el}</strong>;
      if (mark.type === "italic") el = <em key={`${key}-i`}>{el}</em>;
      if (mark.type === "link") {
        const href = mark.attrs?.href as string | undefined;
        el = href ? (
          <a key={`${key}-a`} href={href} className="article-body-link">
            {el}
          </a>
        ) : (
          <span key={`${key}-a`}>{el}</span>
        );
      }
    }
    return <span key={key}>{el}</span>;
  }
  return renderNode(node, key);
}

function renderNode(node: ProseNode, key: string): ReactNode {
  const fn = blockRegistry[node.type];
  if (fn) return fn(node, key);
  if (node.content) {
    return (
      <div key={key} data-unknown-block={node.type}>
        {node.content.map((child, i) => renderNode(child, `${key}-${i}`))}
      </div>
    );
  }
  return null;
}

export function BodyRenderer({ doc }: { doc: ProseDoc }) {
  if (!doc?.content?.length) {
    return <p className="article-body-empty">No content.</p>;
  }
  return (
    <div className="article-body-content">
      {doc.content.map((node, i) => renderNode(node, `root-${i}`))}
    </div>
  );
}
