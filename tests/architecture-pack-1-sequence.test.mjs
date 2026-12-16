import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const packFile = "data/archive/institution-batches/institution-overrides-architecture-institutions-batch-1.json";
const sequenceFile = "data/coa-architecture-directory-pack-1-sequence.json";
const auditFile = "data/coa-architecture-pack-1-sequence-audit.json";

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("COA architecture pack 1 follows official directory serials 1 through 40", async () => {
  const pack = await readJson(packFile);
  const sequence = await readJson(sequenceFile);
  const records = pack.universities || [];
  const rows = sequence.rows || [];

  assert.equal(sequence.packNumber, 1);
  assert.equal(sequence.sourceLastUpdated, "2026-07-09");
  assert.equal(records.length, 40);
  assert.equal(rows.length, 40);
  assert.deepEqual(rows.map(row => row[0]), Array.from({ length: 40 }, (_, index) => index + 1));
  assert.deepEqual(records.map(record => record.coaInstitutionCode), rows.map(row => row[1]));
  assert.equal(new Set(rows.map(row => row[1])).size, 40);
});

test("COA architecture pack 1 preserves source-limited publication controls", async () => {
  const pack = await readJson(packFile);
  const text = await fs.readFile(packFile, "utf8");
  const records = pack.universities || [];

  assert.ok(records.every(record => record.country === "India"));
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));

  for (const prohibitedKey of [
    "approvedIntake",
    "seatCount",
    "annualFee",
    "approvalStatus",
    "approvalPeriod",
    "recognitionStatus",
    "ranking",
    "placementRate"
  ]) {
    assert.equal(text.includes(`\"${prohibitedKey}\"`), false);
  }
});

test("COA architecture pack 1 preserves source-limited publication controls (historical audit)", { skip: __skipIfMissing('data/coa-architecture-pack-1-sequence-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.status, "sequence-locked-source-limited");
  assert.equal(audit.recordCount, 40);
});
