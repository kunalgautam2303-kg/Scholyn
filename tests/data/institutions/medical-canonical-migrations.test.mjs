import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const migrationFile = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-13-canonical-migrations.json";
const canonicalTargets = new Set([
  "amar-shaheed-jodha-singh-ataiya-thakur-dariyao-singh-medical-college-fatehpur",
  "maharshi-vishwamitra-autonomous-state-medical-college-ghazipur",
  "rajarshi-dashrath-autonomous-state-medical-college-ayodhya",
  "uma-nath-singh-autonomous-state-medical-college-jaunpur"
]);

test("duplicate ABVMU medical identities remain non-public migration markers", async () => {
  const parsed = JSON.parse(await fs.readFile(migrationFile, "utf8"));
  const records = parsed.universities || [];

  assert.equal(parsed.meta?.recordCount, 4);
  assert.equal(records.length, 4);
  assert.equal(new Set(records.map(record => record.id)).size, 4);
  assert.ok(records.every(record => record.indexable === false));
  assert.ok(records.every(record => record.reviewStatus === "superseded"));
  assert.ok(records.every(record => Array.isArray(record.supersededBy) && record.supersededBy.length === 1));
  assert.deepEqual(new Set(records.flatMap(record => record.supersededBy)), canonicalTargets);
});
