import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workflows = [
  ".github/workflows/build-universities-master.yml",
  ".github/workflows/sync-generated-output-pr.yml"
];

for (const workflowPath of workflows) {
  test(`${workflowPath} watches canonical institution layers`, () => {
    const source = fs.readFileSync(path.join(rootDir, workflowPath), "utf8");

    for (const requiredPath of [
      "data/institutions/**",
      "data/registry/aishe/**",
      "data/staging/institutions/**",
      "data/generated/institutions/**",
      "data/archive/institution-batches/**",
      "assets/js/institution-data-loader.js"
    ]) {
      assert.match(source, new RegExp(escapeRegExp(requiredPath)));
    }

    assert.doesNotMatch(source, /data\/institution-overrides/);
    assert.doesNotMatch(source, /data\/aishe\//);
  });
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
