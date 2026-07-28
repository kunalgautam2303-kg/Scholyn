import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const medicalPackFiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(number => `data/archive/institution-batches/institution-overrides-medical-colleges-batch-${number}.json`);
const lawPackFiles = [
  "data/archive/institution-batches/institution-overrides-law-colleges-batch-1.json",
  "data/archive/institution-batches/institution-overrides-law-colleges-batch-2.json",
  "data/archive/institution-batches/institution-overrides-law-colleges-batch-3.json",
  "data/archive/institution-batches/institution-overrides-law-colleges-batch-3-tamil-nadu.json"
];
const architecturePackFiles = ["data/archive/institution-batches/institution-overrides-architecture-institutions-batch-1.json"];

const medicalPackExpectations = new Map([
  [4, { "Madhya Pradesh": 13, Rajasthan: 15, Bihar: 7, Odisha: 5 }],
  [5, { "Andhra Pradesh": 17, Kerala: 9, Telangana: 14 }],
  [6, { Assam: 8, Karnataka: 16, Maharashtra: 16 }],
  [7, { "Tamil Nadu": 15, Gujarat: 15, "Uttar Pradesh": 10 }],
  [8, { "Tamil Nadu": 15, Gujarat: 10, "Uttar Pradesh": 15 }],
  [9, { "West Bengal": 24, Chhattisgarh: 10, "Jammu and Kashmir": 6 }],
  [10, { Odisha: 15, Haryana: 8, Punjab: 7, Uttarakhand: 5, Jharkhand: 3, "Himachal Pradesh": 2 }]
]);

for (const [packNumber, expectedStateCounts] of medicalPackExpectations) {
  test(`NMC medical college pack ${packNumber} adds 40 unique source-limited records`, async () => {
    const pack = await readJson(`data/archive/institution-batches/institution-overrides-medical-colleges-batch-${packNumber}.json`);
    const records = pack.universities || [];
    const ids = records.map(record => record.id);
    const stateCounts = records.reduce((counts, record) => {
      counts[record.state] = (counts[record.state] || 0) + 1;
      return counts;
    }, {});

    assert.equal(pack.meta?.recordCount, 40);
    assert.equal(records.length, 40);
    assert.equal(new Set(ids).size, 40);
    assert.deepEqual(stateCounts, expectedStateCounts);
    assert.ok(records.every(record => record.reviewStatus === "source-limited"));
    assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
    assert.ok(records.every(record => !record.officialWebsite));
    assert.ok(records.every(record => /^https:\/\//.test(record.sourceUrl || "")));
    assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("nmc.org.in")));
    assert.ok(records.every(record => record.indexable === true));
  });

  test(`source-limited medical pack ${packNumber} does not make volatile claims`, async () => {
    const text = await fs.readFile(`data/archive/institution-batches/institution-overrides-medical-colleges-batch-${packNumber}.json`, "utf8");
    const prohibitedKeys = [
      "seatCount",
      "approvedIntake",
      "annualFee",
      "recognitionStatus",
      "hospitalBeds",
      "ranking",
      "placementRate",
      "bondAmount",
      "stipend"
    ];

    prohibitedKeys.forEach(key => assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until official verification`));
  });
}

test("BCI law college pack 3 adds 40 source-limited public records", async () => {
  const primary = await readJson("data/archive/institution-batches/institution-overrides-law-colleges-batch-3.json");
  const tamilNadu = await readJson("data/archive/institution-batches/institution-overrides-law-colleges-batch-3-tamil-nadu.json");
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
  const pack = await readJson("data/archive/institution-batches/institution-overrides-law-colleges-batch-3.json");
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
    fs.readFile("data/archive/institution-batches/institution-overrides-law-colleges-batch-3.json", "utf8"),
    fs.readFile("data/archive/institution-batches/institution-overrides-law-colleges-batch-3-tamil-nadu.json", "utf8")
  ]);
  const text = texts.join("\n");
  const prohibitedKeys = ["seatCount", "approvedIntake", "annualFee", "approvalStatus", "recognitionStatus", "ranking", "placementRate"];

  prohibitedKeys.forEach(key => assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until official verification`));
});

test("COA architecture institution pack 1 adds 40 unique source-limited records", async () => {
  const pack = await readJson(architecturePackFiles[0]);
  const records = pack.universities || [];
  const ids = records.map(record => record.id);
  const codes = records.map(record => record.coaInstitutionCode);
  const stateCounts = records.reduce((counts, record) => {
    counts[record.state] = (counts[record.state] || 0) + 1;
    return counts;
  }, {});

  assert.equal(pack.meta?.recordCount, 40);
  assert.equal(pack.meta?.sourceLastUpdated, "2026-07-09");
  assert.equal(records.length, 40);
  assert.equal(new Set(ids).size, 40);
  assert.equal(new Set(codes).size, 40);
  assert.deepEqual(stateCounts, {
    "Andhra Pradesh": 7,
    Assam: 1,
    Bihar: 2,
    Chhattisgarh: 2,
    Chandigarh: 1,
    Delhi: 7,
    Goa: 1,
    Gujarat: 19
  });
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));
  assert.ok(records.every(record => String(record.sourceUrl || "").includes("ecoa.in")));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("coa.gov.in")));
  assert.ok(records.every(record => record.affiliatingUniversity));
  assert.ok(records.every(record => record.indexable === true));
});

test("source-limited COA architecture pack 1 omits volatile approval and outcome claims", async () => {
  const text = await fs.readFile(architecturePackFiles[0], "utf8");
  const prohibitedKeys = [
    "approvedIntake",
    "seatCount",
    "annualFee",
    "approvalStatus",
    "approvalPeriod",
    "recognitionStatus",
    "ranking",
    "placementRate"
  ];

  prohibitedKeys.forEach(key => assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until current verification`));
});

test("public medical college names use one canonical id across all ten medical packs", async () => {
  const collisions = await findPublicNameCollisions(medicalPackFiles);
  assert.deepEqual(collisions, []);
});

test("public law college names use one canonical id across all law packs", async () => {
  const collisions = await findPublicNameCollisions(lawPackFiles);
  assert.deepEqual(collisions, []);
});

test("public architecture institution names use one canonical id within active COA packs", async () => {
  const collisions = await findPublicNameCollisions(architecturePackFiles);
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

test("directory labels regulator sources and loads canonical specialist records", async () => {
  const transparency = await fs.readFile("assets/js/university-source-transparency.js", "utf8");
  const fallback = await fs.readFile("assets/js/university-detail-fallback.js", "utf8");
  const loader = await fs.readFile("assets/js/institution-data-loader.js", "utf8");

  assert.match(transparency, /\["nmc\.org\.in", "NMC Registry"\]/);
  assert.match(transparency, /\["ecoa\.in", "COA Approved Institutions"\]/);
  assert.match(transparency, /officialIsRegistryFallback/);
  assert.match(transparency, /Source & Verification/);
  assert.match(loader, /institutionId/);
  assert.match(loader, /verification\.json/);
  assert.match(fallback, /ScholynInstitutionData/);
  assert.doesNotMatch(fallback, /institution-overrides/);
});

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

async function findPublicNameCollisions(fileNames) {
  const publicNames = new Map();

  for (const fileName of fileNames) {
    const parsed = await readJson(fileName);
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
