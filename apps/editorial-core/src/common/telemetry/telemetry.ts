/**
 * Lightweight telemetry bootstrap for Editorial Core.
 * When OTEL_EXPORTER_OTLP_ENDPOINT / SENTRY_DSN are set, emit structured
 * correlation fields (full SDK can be swapped without changing call sites).
 */
export function initTelemetry(service = "editorial-core"): void {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  const sentry = process.env.SENTRY_DSN;
  const env = process.env.DEPLOY_ENV ?? "local";

  if (endpoint) {
    console.log(
      JSON.stringify({
        level: "info",
        msg: "otel configured",
        service,
        endpoint,
        "deployment.environment": env,
      }),
    );
  }
  if (sentry) {
    console.log(
      JSON.stringify({
        level: "info",
        msg: "sentry dsn present",
        service,
        "deployment.environment": env,
      }),
    );
  }
}

export function spanLog(name: string, ms: number, err?: unknown): void {
  console.log(
    JSON.stringify({
      level: err ? "error" : "info",
      msg: "span end",
      span: name,
      duration_ms: ms,
      err: err ? String(err) : undefined,
    }),
  );
}
