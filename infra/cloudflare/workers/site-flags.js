/**
 * Edge Worker — domain routing + site-flags.
 * Deploy: `npx wrangler deploy` from infra/cloudflare/
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const host = url.hostname;

    // Feature flags: /_flags.json serves KV snapshot (short TTL)
    if (url.pathname === "/_flags.json") {
      const raw = (await env.SITE_FLAGS.get("flags")) ?? "{}";
      return new Response(raw, {
        headers: {
          "content-type": "application/json",
          "cache-control": "public, max-age=30",
        },
      });
    }

    // Admin → Zero Trust Access should sit in front; Worker only rewrites origin
    if (host.startsWith("admin.")) {
      return fetch(new URL(url.pathname + url.search, env.ADMIN_ORIGIN), request);
    }

    // API Delivery
    if (host.startsWith("api.") || url.pathname.startsWith("/api/v1/")) {
      return fetch(new URL(url.pathname + url.search, env.DELIVERY_ORIGIN), request);
    }

    // Default: public site
    return fetch(new URL(url.pathname + url.search, env.SITE_ORIGIN), request);
  },
};
