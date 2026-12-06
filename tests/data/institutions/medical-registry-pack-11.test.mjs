import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { mergeInstitutionRecords, sortInstitutionSourceFiles } from "../../../scripts/institution-data-utils.mjs";

const pack11File = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-11.json";
const medicalPackFiles = [
  ...Array.from({ length: 12 }, (_, index) => `data/archive/institution-batches/institution-overrides-medical-colleges-batch-${index + 1}.json`),
  "data/archive/institution-batches/institution-overrides-medical-colleges-batch-13-canonical-migrations.json"
].sort((first, second) => sortInstitutionSourceFiles(first.split("/").at(-1), second.split("/").at(-1)));

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("ABVMU medical pack 11 contains 40 ordered MBBS discovery records", async () => {
  const pack = await readJson(pack11File);
  const records = pack.universities || [];
  const expectedSerials = Array.from({ length: 42 }, (_, index) => index + 1).filter(serial => serial !== 3 && serial !== 23);
  assert.equal(pack.meta?.recordCount, 40);
  assert.deepEqual(pack.meta?.excludedRegistrySerials, [3, 23]);
  assert.equal(records.length, 40);
  assert.equal(new Set(records.map(record => record.id)).size, 40);
  assert.deepEqual(records.map(record => record.abvmuRegistrySerial), expectedSerials);
  assert.ok(records.every(record => record.state === "Uttar Pradesh" && record.country === "India"));
  assert.ok(records.every(record => record.category === "NMC Medical College"));
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => record.indexable === true));
});

test("ABVMU pack 11 excludes non-MBBS specialist registry entries", async () => {
  const records = (await readJson(pack11File)).universities || [];
  const names = records.map(record => record.name);
  assert.ok(!records.some(record => [3, 23].includes(record.abvmuRegistrySerial)));
  assert.ok(!names.includes("Sanjay Gandhi Postgraduate Institute of Medical Sciences"));
  assert.ok(!names.includes("Post Graduate Institute of Child Health"));
});

test("ABVMU pack 11 uses official university and NMC source links", async () => {
  const records = (await readJson(pack11File)).universities || [];
  assert.ok(records.every(record => String(record.sourceUrl || "").includes("abvmuup.edu.in/affiliated-college.php")));
  assert.ok(records.every(record => record.sourceLabel === "ABVMU Affiliated Medical Colleges"));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("nmc.org.in")));
  assert.ok(records.every(record => String(record.registrySource || "").includes("Atal Bihari Vajpayee Medical University")));
  assert.ok(records.every(record => !record.officialWebsite));
});

test("ABVMU pack 11 omits volatile intake, approval and outcome claims", async () => {
  const text = await fs.readFile(pack11File, "utf8");
  for (const key of ["seatCount", "approvedIntake", "annualFee", "recognitionStatus", "approvalStatus", "hospitalBeds", "ranking", "placementRate", "bondAmount", "stipend"]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until current verification`);
  }
});

test("ABVMU pack 11 reuses established canonical IDs where already aligned", async () => {
  const bySerial = new Map(((await readJson(pack11File)).universities || []).map(record => [record.abvmuRegistrySerial, record.id]));
  assert.equal(bySerial.get(1), "sn-medical-college-agra");
  assert.equal(bySerial.get(2), "mahamaya-rajkiya-allopathic-medical-college-ambedkar-nagar");
  assert.equal(bySerial.get(4), "government-medical-college-azamgarh");
  assert.equal(bySerial.get(26), "baba-raghav-das-medical-college-gorakhpur");
  assert.equal(bySerial.get(31), "maharani-laxmi-bai-medical-college-jhansi");
  assert.equal(bySerial.get(39), "ganesh-shankar-vidyarthi-memorial-medical-college");
});

test("effective public medical names resolve to one canonical ID across all active packs", async () => {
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
