import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { mergeInstitutionRecords, sortInstitutionSourceFiles } from "../../../scripts/institution-data-utils.mjs";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const pack11File = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-11.json";
const pack12File = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-12.json";
const medicalPackFiles = [
  ...Array.from({ length: 12 }, (_, index) => `data/archive/institution-batches/institution-overrides-medical-colleges-batch-${index + 1}.json`),
  "data/archive/institution-batches/institution-overrides-medical-colleges-batch-13-canonical-migrations.json"
].sort((first, second) => sortInstitutionSourceFiles(first.split("/").at(-1), second.split("/").at(-1)));

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("ABVMU medical pack 12 contains the remaining 20 MBBS discovery records", async () => {
  const pack = await readJson(pack12File);
  const records = pack.universities || [];
  const expectedSerials = Array.from({ length: 21 }, (_, index) => index + 44).filter(serial => serial !== 58);
  assert.equal(pack.meta?.recordCount, 20);
  assert.deepEqual(pack.meta?.excludedRegistrySerials, [58]);
  assert.equal(records.length, 20);
  assert.equal(new Set(records.map(record => record.id)).size, 20);
  assert.deepEqual(records.map(record => record.abvmuRegistrySerial), expectedSerials);
  assert.ok(records.every(record => record.state === "Uttar Pradesh" && record.country === "India"));
  assert.ok(records.every(record => record.category === "NMC Medical College"));
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => record.indexable === true));
});

test("ABVMU medical pack 12 excludes the non-MBBS cardiology entry", async () => {
  const records = (await readJson(pack12File)).universities || [];
  assert.ok(!records.some(record => record.abvmuRegistrySerial === 58));
  assert.ok(!records.some(record => record.name === "LPS Institute of Cardiology"));
});

test("ABVMU packs 11 and 12 cover all 60 current MBBS registry identities", async () => {
  const [pack11, pack12] = await Promise.all([readJson(pack11File), readJson(pack12File)]);
  const records = [...(pack11.universities || []), ...(pack12.universities || [])];
  const expectedSerials = Array.from({ length: 65 }, (_, index) => index + 1).filter(serial => ![3, 23, 43, 58, 65].includes(serial));
  assert.equal(records.length, 60);
  assert.equal(new Set(records.map(record => record.id)).size, 60);
  assert.equal(new Set(records.map(record => record.abvmuRegistrySerial)).size, 60);
  assert.deepEqual(records.map(record => record.abvmuRegistrySerial), expectedSerials);
  assert.ok(!records.some(record => [3, 23, 43, 58, 65].includes(record.abvmuRegistrySerial)));
});

test("ABVMU completion audit matches packs 11 and 12", { skip: __skipIfMissing('data/abvmu-uttar-pradesh-mbbs-registry-completion-audit.json') }, async () => {
  const audit = await readJson("data/abvmu-uttar-pradesh-mbbs-registry-completion-audit.json");
  assert.equal(audit.status, "identity-coverage-complete-source-limited");
  assert.equal(audit.scope?.coveredSourceRecords, 60);
  assert.deepEqual(audit.scope?.sourcePacks, [11, 12]);
  assert.equal(audit.scope?.pack11Records, 40);
  assert.equal(audit.scope?.pack12Records, 20);
  assert.deepEqual(audit.excludedNonMbbsRegistryEntries?.map(entry => entry.serial), [3, 23, 43, 58, 65]);
});

test("ABVMU pack 12 uses official university and NMC source links", async () => {
  const records = (await readJson(pack12File)).universities || [];
  assert.ok(records.every(record => String(record.sourceUrl || "").includes("abvmuup.edu.in/affiliated-college.php")));
  assert.ok(records.every(record => record.sourceLabel === "ABVMU Affiliated Medical Colleges"));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("nmc.org.in")));
  assert.ok(records.every(record => String(record.registrySource || "").includes("Atal Bihari Vajpayee Medical University")));
  assert.ok(records.every(record => !record.officialWebsite));
});

test("ABVMU pack 12 omits volatile intake, approval and outcome claims", async () => {
  const text = await fs.readFile(pack12File, "utf8");
  for (const key of ["seatCount", "approvedIntake", "annualFee", "recognitionStatus", "approvalStatus", "hospitalBeds", "ranking", "placementRate", "bondAmount", "stipend"]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until current verification`);
  }
});

test("effective public medical names resolve to one canonical ID across all twelve packs", async () => {
  const effectiveRecords = new Map();
  for (const fileName of medicalPackFiles) {
    const pack = await readJson(fileName);
    for (const record of pack.universities || []) {
      const previous = effectiveRecords.get(record.id);
      effectiveRecords.set(record.id, previous ? mergeInstitutionRecords(previous, record) : { ...record });
    }
  }
  const nameToIds = new Map();
  for (const record of effectiveRecords.values()) {
    if (record.indexable === false || !record.name) continue;
    const normalized = normalizeInstitutionName(record.name);
    const ids = nameToIds.get(normalized) || new Set();
    ids.add(record.id);
    nameToIds.set(normalized, ids);
  }
  const collisions = Array.from(nameToIds.entries()).filter(([, ids]) => ids.size > 1).map(([name, ids]) => `${name}: ${Array.from(ids).join(", ")}`);
  assert.deepEqual(collisions, []);
});

test("runtime institution loading uses canonical domain joins", async () => {
  const [loader, fallback] = await Promise.all([
    fs.readFile("assets/js/institution-data-loader.js", "utf8"),
    fs.readFile("assets/js/university-detail-fallback.js", "utf8")
  ]);
  assert.match(loader, /institutionId/);
  assert.match(loader, /institutions\.json/);
  assert.match(fallback, /ScholynInstitutionData/);
  assert.doesNotMatch(fallback, /institution-overrides/);
});

function normalizeInstitutionName(value) {
  return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|of|and|for|at|in)\b/g, " ").replace(/\s+/g, " ").trim();
}
