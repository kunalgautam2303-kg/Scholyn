import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const packFiles = Array.from({ length: 9 }, (_, index) =>
  `data/archive/institution-batches/institution-overrides-architecture-institutions-batch-${index + 1}.json`
);

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("COA India undergraduate identity coverage contains 360 unique source records", async () => {
  const packs = await Promise.all(packFiles.map(readJson));
  const records = packs.flatMap(pack => pack.universities || []);

  assert.equal(packs.length, 9);
  assert.ok(packs.every(pack => pack.meta?.recordCount === 40));
  assert.equal(records.length, 360);
  assert.equal(new Set(records.map(record => record.coaInstitutionCode)).size, 360);
  assert.equal(new Set(records.map(record => record.id)).size, 360);
  assert.ok(records.every(record => record.country === "India"));
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));
});

test("deterministic COA packs 2 through 9 cover serials 41 through 362 except two Dubai rows", async () => {
  const packs = await Promise.all(packFiles.slice(1).map(readJson));
  const records = packs.flatMap(pack => pack.universities || []);
  const expectedSerials = Array.from({ length: 322 }, (_, index) => index + 41)
    .filter(serial => serial !== 65 && serial !== 340);

  assert.equal(records.length, 320);
  assert.deepEqual(records.map(record => record.coaDirectorySerial), expectedSerials);
  assert.ok(!records.some(record => record.coaInstitutionCode === "KA02A"));
  assert.ok(!records.some(record => record.coaInstitutionCode === "UP06A"));
  assert.ok(!records.some(record => String(record.city || "").toLowerCase() === "dubai"));
});

test("COA completion audit matches generated source coverage", { skip: __skipIfMissing('data/coa-undergraduate-india-registry-completion-audit.json') }, async () => {
  const audit = await readJson("data/coa-undergraduate-india-registry-completion-audit.json");
  const mapping = await readJson("data/institutions/legacy-id-map.json");

  assert.equal(audit.status, "identity-coverage-complete-source-limited");
  assert.equal(audit.scope?.sourceDirectoryRows, 362);
  assert.equal(audit.scope?.expectedIndiaRecords, 360);
  assert.equal(audit.scope?.coveredIndiaRecords, 360);
  assert.equal(audit.scope?.materializedPackCount, 9);
  assert.deepEqual(
    audit.scope?.excludedNonIndiaRows?.map(row => row.serial),
    [65, 340]
  );
  assert.ok(mapping.mappings.some(item =>
    item.sourceFiles.includes("data/archive/institution-batches/institution-overrides-architecture-institutions-batch-9.json")
  ));
});

test("COA completion layer excludes volatile claims across all nine packs", async () => {
  const texts = await Promise.all(packFiles.map(fileName => fs.readFile(fileName, "utf8")));
  const combined = texts.join("\n");

  for (const key of [
    "approvedIntake",
    "seatCount",
    "annualFee",
    "approvalStatus",
    "approvalPeriod",
    "recognitionStatus",
    "ranking",
    "placementRate"
  ]) {
    assert.equal(combined.includes(`\"${key}\"`), false, `${key} must remain absent until current verification`);
  }
});
