import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertEnvelopeShape, loadFixture } from "../src/envelope.mjs";

describe("shared outbox envelope fixtures", () => {
  it("loads story.published with required shape", () => {
    const env = loadFixture("story.published.json");
    assertEnvelopeShape(env);
    assert.equal(env.eventType, "story.published");
    assert.ok(
      env.payload.cacheTags.includes("story:11111111-1111-4111-8111-111111111111"),
    );
  });

  it("loads story.unpublished with required shape", () => {
    const env = loadFixture("story.unpublished.json");
    assertEnvelopeShape(env);
    assert.equal(env.eventType, "story.unpublished");
    assert.equal(env.payload.reason, "legal");
  });
});
