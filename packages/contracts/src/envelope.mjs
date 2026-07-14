import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(__dirname, "../fixtures");

/**
 * @typedef {{
 *   eventId: string;
 *   eventType: string;
 *   eventVersion: number;
 *   occurredAt: string;
 *   publicationId: string;
 *   payload: Record<string, unknown>;
 * }} EnvelopeFixture
 */

/** @param {string} name */
export function loadFixture(name) {
  const raw = readFileSync(path.join(fixturesDir, name), "utf8");
  return /** @type {EnvelopeFixture} */ (JSON.parse(raw));
}

/** @param {EnvelopeFixture} env */
export function assertEnvelopeShape(env) {
  if (!env.eventId) throw new Error("eventId required");
  if (!env.eventType) throw new Error("eventType required");
  if (!Number.isInteger(env.eventVersion) || env.eventVersion < 1) {
    throw new Error("eventVersion must be >= 1");
  }
  if (!env.publicationId) throw new Error("publicationId required");
  if (!env.payload || typeof env.payload !== "object") {
    throw new Error("payload must be an object");
  }
  if (typeof env.payload.storyId !== "string") {
    throw new Error("payload.storyId required for story events");
  }
  if (!Array.isArray(env.payload.cacheTags)) {
    throw new Error("payload.cacheTags must be an array");
  }
}
