import type { Alert } from "../../lib/delivery";

export function AlertBar({ alerts }: { alerts: Alert[] }) {
  if (!alerts.length) return null;
  return (
    <aside
      role="alert"
      style={{
        background: "#b91c1c",
        color: "#fff",
        padding: "0.75rem 1rem",
      }}
    >
      {alerts.map((a) => (
        <div key={a.id}>
          <strong>{a.level}</strong>: {a.headline}
          {a.url ? (
            <>
              {" "}
              <a href={a.url} style={{ color: "#fecaca" }}>
                More
              </a>
            </>
          ) : null}
        </div>
      ))}
    </aside>
  );
}
