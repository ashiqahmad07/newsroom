import { notFound } from "next/navigation";
import { CollectionView } from "../../../components/collection/CollectionView";
import { fetchCollection } from "../../../lib/delivery";

type Props = { params: Promise<{ slug: string }> };

export default async function SectionPage({ params }: Props) {
  const { slug } = await params;
  const collection = await fetchCollection(`section-${slug}`);
  if (!collection) notFound();

  return (
    <main
      style={{ fontFamily: "system-ui", maxWidth: 1200, margin: "0 auto", padding: "1rem" }}
    >
      <header>
        <h1>{collection.name}</h1>
      </header>
      <CollectionView items={collection.items} eagerCount={2} />
    </main>
  );
}
