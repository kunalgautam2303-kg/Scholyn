import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const packFiles = [1, 2, 3, 4, 5, 6, 7, 8].map(number =>
  `data/archive/institution-batches/institution-overrides-architecture-institutions-batch-${number}.json`
);
const pack8File = packFiles.at(-1);

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

test("COA architecture pack 8 contains 40 controlled source records", async () => {
  const pack = await readJson(pack8File);
  const records = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 40);
  assert.equal(pack.meta?.sourceLastUpdated, "2026-07-09");
  assert.equal(records.length, 40);
  assert.equal(new Set(records.map(record => record.id)).size, 40);
  assert.equal(new Set(records.map(record => record.coaInstitutionCode)).size, 40);
  assert.deepEqual(
    records.map(record => record.coaDirectorySerial),
    Array.from({ length: 40 }, (_, index) => 282 + index)
  );
  assert.ok(records.every(record => record.country === "India"));
  assert.ok(records.every(record => record.reviewStatus === "source-limited"));
  assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
  assert.ok(records.every(record => !record.officialWebsite));
  assert.ok(records.every(record => record.affiliatingUniversity));
  assert.ok(records.every(record => String(record.sourceUrl || "").includes("ecoa.in")));
  assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("coa.gov.in")));
});

test("COA pack 8 has the verified Tamil Nadu and Telangana distribution", async () => {
  const pack = await readJson(pack8File);
  const counts = (pack.universities || []).reduce((result, record) => {
    result[record.state] = (result[record.state] || 0) + 1;
    return result;
  }, {});

  assert.deepEqual(counts, { "Tamil Nadu": 36, Telangana: 4 });
});

test("COA architecture packs 1 through 8 use 320 unique regulator identities", async () => {
  const packs = await Promise.all(packFiles.map(readJson));
  const records = packs.flatMap(pack => pack.universities || []);

  assert.equal(records.length, 320);
  assert.equal(new Set(records.map(record => record.coaInstitutionCode)).size, 320);
  assert.equal(new Set(records.map(record => record.id)).size, 320);
});

test("pack 8 disambiguates the two CAAD campuses without losing regulator aliases", async () => {
  const pack = await readJson(pack8File);
  const byCode = new Map((pack.universities || []).map(record => [record.coaInstitutionCode, record]));
  const thiruvallur = byCode.get("TN66");
  const chennai = byCode.get("TN79");

  assert.equal(thiruvallur?.id, "caad-chennai-academy-of-architecture-and-design-thiruvallur");
  assert.equal(thiruvallur?.name, "CAAD Chennai Academy of Architecture and Design, Thiruvallur");
  assert.deepEqual(thiruvallur?.aliases, ["CAAD Chennai Academy of Architecture and Design"]);
  assert.equal(chennai?.id, "caad-chennai-academy-of-architecture-and-design-chennai");
  assert.equal(chennai?.name, "CAAD Chennai Academy of Architecture and Design, Chennai");
  assert.deepEqual(chennai?.aliases, ["CAAD Chennai Academy of Architecture and Design"]);
});

test("pack 8 omits volatile approval and outcome claims", async () => {
  const text = await fs.readFile(pack8File, "utf8");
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

test("pack 8 seed, affiliation controls and canonical migration are wired", async () => {
  const seed = await readJson("data/coa-architecture-directory-pack-8-seed.json");
  const controls = await readJson("data/coa-architecture-directory-affiliations-pack-8.json");
  const mapping = await readJson("data/institutions/legacy-id-map.json");

  assert.equal((seed.rows || []).length, 40);
  assert.equal(controls.affiliations?.JNAFAU, "Jawaharlal Nehru Architecture and Fine Arts University, Hyderabad");
  assert.equal(controls.idOverridesByCode?.TN66, "caad-chennai-academy-of-architecture-and-design-thiruvallur");
  assert.equal(controls.idOverridesByCode?.TN79, "caad-chennai-academy-of-architecture-and-design-chennai");
  assert.ok(mapping.mappings.some(item =>
    item.sourceFiles.includes("data/archive/institution-batches/institution-overrides-architecture-institutions-batch-8.json")
  ));
});
