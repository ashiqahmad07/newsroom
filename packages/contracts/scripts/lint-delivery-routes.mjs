#!/usr/bin/env node
/**
 * CI lint: Delivery API route naming per 09-delivery-api-conventions.md
 * Parses openapi.yaml paths and rejects violations.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parse as parseYaml } from "yaml";

const root = dirname(fileURLToPath(import.meta.url));
const specPath = join(root, "..", "openapi.yaml");
const raw = readFileSync(specPath, "utf8");
const spec = parseYaml(raw);

const forbiddenSegments = [
  "slug",
  "get",
  "view",
  "page",
  "render",
  "frontend",
  "mobile",
  "delivery",
  "fetch",
];

const verbPatterns = /^(get|post|put|delete|create|update|list|find)/i;

const paths = Object.keys(spec.paths ?? {});
const errors = [];

for (const path of paths) {
  if (path.endsWith("/")) {
    errors.push(`${path}: trailing slash`);
  }
  if (path !== path.toLowerCase()) {
    errors.push(`${path}: must be lowercase`);
  }
  const segments = path.split("/").filter(Boolean);
  for (const seg of segments) {
    if (forbiddenSegments.includes(seg.toLowerCase())) {
      errors.push(`${path}: forbidden segment "${seg}"`);
    }
    if (verbPatterns.test(seg)) {
      errors.push(`${path}: verb-like segment "${seg}"`);
    }
  }
  if (!path.startsWith("/api/v1/") && !path.startsWith("/internal/")) {
    errors.push(`${path}: must be under /api/v1/ or /internal/`);
  }
}

if (errors.length) {
  console.error("Delivery API route lint FAILED:\n" + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}

console.log(`Delivery API route lint OK (${paths.length} paths)`);
