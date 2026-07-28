import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const packFiles = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(number =>
  `data/archive/institution-batches/institution-overrides-architecture-institutions-batch-${number}.json`
);
const pack9File = packFiles.at(-1);

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("COA architecture pack 9 contains 40 India-only controlled records", async () => {
  const pack = await readJson(pack9File);
  const records = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 40);
  assert.equal(pack.meta?.sourceLastUpdated, "2026-07-09");
  assert.deepEqual(pack.meta?.excludedDirectorySerials, [340]);
  assert.equal(records.length, 40);
  assert.equal(new Set(records.map(record => record.id)).size, 40);
  assert.equal(new Set(records.map(record => record.coaInstitutionCode)).size, 40);
  assert.deepEqual(
    records.map(record => record.coaDirectorySerial),
    Array.from({ length: 41 }, (_, index) => 322 + index).filter(serial => serial !== 340)
  );
  assert.ok(records.every(record => record.country === "India"));
  assert.ok(!records.some(record => record.coaInstitutionCode === "UP06A"));
  assert.ok(!records.some(record => String(record.city).toLowerCase() === "dubai"));
});

test("COA pack 9 has the verified four-state distribution", async () => {
  const pack = await readJson(pack9File);
  const counts = (pack.universities || []).reduce((result, record) => {
    result[record.state] = (result[record.state] || 0) + 1;
    return result;
  }, {});

  assert.deepEqual(counts, {
    Telangana: 9,
    Uttarakhand: 3,
    "Uttar Pradesh": 20,
    "West Bengal": 8
  });
});

test("COA architecture packs 1 through 9 use 360 unique regulator identities", async () => {
  const packs = await Promise.all(packFiles.map(readJson));
  const records = packs.flatMap(pack => pack.universities || []);

  assert.equal(records.length, 360);
  assert.equal(new Set(records.map(record => record.coaInstitutionCode)).size, 360);
  assert.equal(new Set(records.map(record => record.id)).size, 360);
});

test("pack 9 remains source-limited and excludes volatile claims", async () => {
  const pack = await readJson(pack9File);
  const records = pack.universities || [];
  const text = await fs.readFile(pack9File, "utf8");

  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));
  assert.ok(records.every(record => record.affiliatingUniversity));
  assert.ok(records.every(record => String(record.sourceUrl || "").includes("ecoa.in")));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("coa.gov.in")));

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
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until verified`);
  }
});

test("pack 9 seed, affiliation controls and canonical migration are wired", async () => {
  const seed = await readJson("data/coa-architecture-directory-pack-9-seed.json");
  const controls = await readJson("data/coa-architecture-directory-affiliations-pack-9.json");
  const mapping = await readJson("data/institutions/legacy-id-map.json");

  assert.equal((seed.rows || []).length, 40);
  assert.deepEqual(seed.excludedDirectorySerials, [340]);
  assert.equal(controls.affiliations?.IITR, "Indian Institute of Technology Roorkee");
  assert.equal(controls.affiliations?.IITKGP, "Indian Institute of Technology Kharagpur");
  assert.equal(controls.affiliations?.JADAVPUR, "Jadavpur University");
  assert.ok(mapping.mappings.some(item =>
    item.sourceFiles.includes("data/archive/institution-batches/institution-overrides-architecture-institutions-batch-9.json")
  ));
});
