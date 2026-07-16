import { ITTEFAQ_ORIGIN } from "./types";

export type FetcherOptions = {
  userAgent: string;
  delayMs: number;
  timeoutMs?: number;
  retries?: number;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function normalizeIttefaqUrl(url: string): string {
  let u = url.trim();
  if (u.startsWith("//")) u = `https:${u}`;
  if (u.startsWith("/")) u = `${ITTEFAQ_ORIGIN}${u}`;
  try {
    const parsed = new URL(u);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return u;
  }
}

export class IttefaqFetcher {
  private lastRequestAt = 0;

  constructor(private readonly opts: FetcherOptions) {}

  async fetchHtml(url: string): Promise<string> {
    const normalized = normalizeIttefaqUrl(url);
    await this.throttle();

    const retries = this.opts.retries ?? 2;
    const timeoutMs = this.opts.timeoutMs ?? 15_000;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(normalized, {
          signal: controller.signal,
          headers: {
            "User-Agent": this.opts.userAgent,
            Accept: "text/html,application/xhtml+xml",
            "Accept-Language": "bn,en;q=0.8",
          },
        });
        clearTimeout(timer);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${normalized}`);
        }
        const html = await res.text();
        if (!html.includes("<html") || html.length < 1000) {
          throw new Error(
            `Stub or empty response from ${normalized} (${html.length} bytes)`,
          );
        }
        return html;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await sleep(500 * (attempt + 1));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(String(lastError));
  }

  async fetchJson<T>(url: string): Promise<T> {
    const normalized = normalizeIttefaqUrl(url);
    await this.throttle();

    const retries = this.opts.retries ?? 2;
    const timeoutMs = this.opts.timeoutMs ?? 15_000;
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(normalized, {
          signal: controller.signal,
          headers: {
            "User-Agent": this.opts.userAgent,
            Accept: "application/json,text/plain,*/*",
            "Accept-Language": "bn,en;q=0.8",
          },
        });
        clearTimeout(timer);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${normalized}`);
        }
        return (await res.json()) as T;
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await sleep(500 * (attempt + 1));
        }
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(String(lastError));
  }

  private async throttle(): Promise<void> {
    const elapsed = Date.now() - this.lastRequestAt;
    const wait = this.opts.delayMs - elapsed;
    if (wait > 0) await sleep(wait);
    this.lastRequestAt = Date.now();
  }
}
