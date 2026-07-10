import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const medicalPackFiles = [1, 2, 3, 4].map(number => `data/institution-overrides-medical-colleges-batch-${number}.json`);
const lawPackFiles = [
  "data/institution-overrides-law-colleges-batch-1.json",
  "data/institution-overrides-law-colleges-batch-2.json",
  "data/institution-overrides-law-colleges-batch-3.json",
  "data/institution-overrides-law-colleges-batch-3-tamil-nadu.json"
];

test("NMC medical college pack 4 is unique and source-limited", async () => {
  const pack = JSON.parse(await fs.readFile("data/institution-overrides-medical-colleges-batch-4.json", "utf8"));
  const records = pack.universities || [];
  const ids = records.map(record => record.id);

  assert.equal(pack.meta?.recordCount, 40);
  assert.equal(records.length, 40);
  assert.equal(new Set(ids).size, 40);
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));
  assert.ok(records.every(record => /^https:\/\//.test(record.sourceUrl || "")));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("nmc.org.in")));
  assert.ok(records.every(record => record.indexable === true));
});

test("source-limited medical pack 4 does not make volatile claims", async () => {
  const text = await fs.readFile("data/institution-overrides-medical-colleges-batch-4.json", "utf8");
  const prohibitedKeys = ["seatCount", "approvedIntake", "annualFee", "recognitionStatus", "hospitalBeds", "ranking", "placementRate"];

  prohibitedKeys.forEach(key => assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until official verification`));
});

test("BCI law college pack 3 adds 40 source-limited public records", async () => {
  const primary = JSON.parse(await fs.readFile("data/institution-overrides-law-colleges-batch-3.json", "utf8"));
  const tamilNadu = JSON.parse(await fs.readFile("data/institution-overrides-law-colleges-batch-3-tamil-nadu.json", "utf8"));
  const combined = [...(primary.universities || []), ...(tamilNadu.universities || [])];
  const publicRecords = combined.filter(record => record.indexable !== false);
  const ids = publicRecords.map(record => record.id);

  assert.equal(primary.meta?.newRecordCount, 13);
  assert.equal(tamilNadu.meta?.newRecordCount, 27);
  assert.equal(publicRecords.length, 40);
  assert.equal(new Set(ids).size, 40);
  assert.ok(publicRecords.every(record => record.reviewStatus === "source-limited"));
  assert.ok(publicRecords.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(publicRecords.every(record => !record.officialWebsite));
  assert.ok(publicRecords.every(record => /^https:\/\//.test(record.sourceUrl || "")));
  assert.ok(publicRecords.every(record => String(record.regulatorSourceUrl || "").includes("barcouncilofindia.org")));
});

test("legacy combined Chennai law college is non-public and points to both current campuses", async () => {
  const pack = JSON.parse(await fs.readFile("data/institution-overrides-law-colleges-batch-3.json", "utf8"));
  const legacy = (pack.universities || []).find(record => record.id === "dr-ambedkar-government-law-college-chennai");

  assert.ok(legacy);
  assert.equal(legacy.indexable, false);
  assert.equal(legacy.reviewStatus, "superseded");
  assert.deepEqual(legacy.supersededBy, [
    "dr-ambedkar-government-law-college-pattarai-perambudur",
    "dr-ambedkar-government-law-college-pudupakkam"
  ]);
});

test("source-limited law pack 3 does not make volatile claims", async () => {
  const texts = await Promise.all([
    fs.readFile("data/institution-overrides-law-colleges-batch-3.json", "utf8"),
    fs.readFile("data/institution-overrides-law-colleges-batch-3-tamil-nadu.json", "utf8")
  ]);
  const text = texts.join("\n");
  const prohibitedKeys = ["seatCount", "approvedIntake", "annualFee", "approvalStatus", "recognitionStatus", "ranking", "placementRate"];

  prohibitedKeys.forEach(key => assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until official verification`));
});

test("public medical college names use one canonical id across all medical packs", async () => {
  const collisions = await findPublicNameCollisions(medicalPackFiles);
  assert.deepEqual(collisions, []);
});

test("public law college names use one canonical id across all law packs", async () => {
  const collisions = await findPublicNameCollisions(lawPackFiles);
  assert.deepEqual(collisions, []);
});

test("directory pages load transparent source labels after the base directory script", async () => {
  const indexHtml = await fs.readFile("universities/index.html", "utf8");
  const detailHtml = await fs.readFile("universities/details.html", "utf8");
  const sourceScript = "../assets/js/university-source-transparency.js";
  const baseScript = "../assets/js/university-directory.js";

  assert.ok(indexHtml.indexOf(baseScript) < indexHtml.indexOf(sourceScript));
  assert.ok(detailHtml.indexOf(baseScript) < detailHtml.indexOf(sourceScript));
  assert.match(detailHtml, /university-source-transparency\.js[\s\S]*university-detail-fallback\.js/);
});

test("directory labels regulator fallbacks and detail fallback covers current medical and law packs", async () => {
  const transparency = await fs.readFile("assets/js/university-source-transparency.js", "utf8");
  const fallback = await fs.readFile("assets/js/university-detail-fallback.js", "utf8");

  assert.match(transparency, /\[\"nmc\.org\.in\", \"NMC Registry\"\]/);
  assert.match(transparency, /officialIsRegistryFallback/);
  assert.match(transparency, /Source & Verification/);
  assert.match(fallback, /addBatchFiles\(files, \"institution-overrides-medical-colleges-batch\", 4\)/);
  assert.match(fallback, /addBatchFiles\(files, \"institution-overrides-law-colleges-batch\", 3\)/);
  assert.match(fallback, /institution-overrides-law-colleges-batch-3-tamil-nadu\.json/);
});

async function findPublicNameCollisions(fileNames) {
  const publicNames = new Map();

  for (const fileName of fileNames) {
    const parsed = JSON.parse(await fs.readFile(fileName, "utf8"));
    for (const record of parsed.universities || []) {
      if (record.indexable === false || !record.name) continue;
      const nameKey = normalizeInstitutionName(record.name);
      const ids = publicNames.get(nameKey) || new Set();
      ids.add(record.id);
      publicNames.set(nameKey, ids);
    }
  }

  return Array.from(publicNames.entries())
    .filter(([, ids]) => ids.size > 1)
    .map(([name, ids]) => `${name}: ${Array.from(ids).join(", ")}`);
}

function normalizeInstitutionName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|of|and|for|at|in)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
