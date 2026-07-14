import { AlertBar } from "../components/alerts/AlertBar";
import { CollectionView } from "../components/collection/CollectionView";
import { fetchAlerts, fetchCollection } from "../lib/delivery";

export default async function HomePage() {
  const [collection, alerts] = await Promise.all([
    fetchCollection("home"),
    fetchAlerts(),
  ]);

  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 1200, margin: "0 auto", padding: "1rem" }}>
      <header>
        <h1>Newsroom</h1>
        <nav style={{ marginTop: "0.5rem" }}>
          <a href="/search" style={{ marginRight: "1rem" }}>
            Search
          </a>
        </nav>
      </header>
      <AlertBar alerts={alerts} />
      {collection ? (
        <>
          <h2>{collection.name}</h2>
          <CollectionView items={collection.items} eagerCount={1} />
        </>
      ) : (
        <p>
          Homepage collection <code>home</code> not found. Publish a collection
          with slug <code>home</code> to render the front page.
        </p>
      )}
    </main>
  );
}
