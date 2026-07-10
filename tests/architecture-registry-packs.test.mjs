import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const packFiles = [1, 2, 3].map(number =>
  `data/institution-overrides-architecture-institutions-batch-${number}.json`
);

for (const [index, fileName] of packFiles.entries()) {
  const packNumber = index + 1;

  test(`COA architecture pack ${packNumber} contains 40 controlled source records`, async () => {
    const pack = JSON.parse(await fs.readFile(fileName, "utf8"));
    const records = pack.universities || [];
    const ids = records.map(record => record.id);
    const codes = records.map(record => record.coaInstitutionCode);

    assert.equal(pack.meta?.recordCount, 40);
    assert.equal(pack.meta?.sourceLastUpdated, "2026-07-09");
    assert.equal(records.length, 40);
    assert.equal(new Set(ids).size, 40);
    assert.equal(new Set(codes).size, 40);
    assert.ok(records.every(record => record.country === "India"));
    assert.ok(records.every(record => record.reviewStatus === "source-limited"));
    assert.ok(records.every(record => record.officialWebsiteVerificationStatus === "pending"));
    assert.ok(records.every(record => !record.officialWebsite));
    assert.ok(records.every(record => record.affiliatingUniversity));
    assert.ok(records.every(record => String(record.sourceUrl || "").includes("ecoa.in")));
    assert.ok(records.every(record => String(record.regulatorSourceUrl || "").includes("coa.gov.in")));
    assert.ok(records.every(record => record.indexable === true));
  });

  test(`COA architecture pack ${packNumber} excludes volatile unverified claims`, async () => {
    const text = await fs.readFile(fileName, "utf8");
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

    prohibitedKeys.forEach(key => {
      assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent until current verification`);
    });
  });
}

test("all three COA architecture packs use 120 unique regulator identities", async () => {
  const packs = await Promise.all(packFiles.map(async fileName =>
    JSON.parse(await fs.readFile(fileName, "utf8"))
  ));
  const records = packs.flatMap(pack => pack.universities || []);
  const codes = records.map(record => record.coaInstitutionCode);
  const ids = records.map(record => record.id);

  assert.equal(records.length, 120);
  assert.equal(new Set(codes).size, 120);
  assert.equal(new Set(ids).size, 120);

  const idByCode = new Map(records.map(record => [record.coaInstitutionCode, record.id]));
  assert.equal(idByCode.size, 120);
  assert.ok(records.every(record => idByCode.get(record.coaInstitutionCode) === record.id));
});

test("pack 2 preserves India-only scope and its documented state distribution", async () => {
  const pack = JSON.parse(await fs.readFile(packFiles[1], "utf8"));
  const stateCounts = (pack.universities || []).reduce((counts, record) => {
    counts[record.state] = (counts[record.state] || 0) + 1;
    return counts;
  }, {});

  assert.deepEqual(stateCounts, {
    Gujarat: 4,
    Haryana: 14,
    "Himachal Pradesh": 3,
    Punjab: 1,
    Jharkhand: 1,
    "Jammu and Kashmir": 4,
    Karnataka: 13
  });
  assert.ok((pack.universities || []).every(record => record.country === "India"));
  assert.ok(!(pack.universities || []).some(record => String(record.city).toLowerCase() === "dubai"));
});

test("runtime detail fallback covers COA architecture packs 1 through 3", async () => {
  const fallback = await fs.readFile("assets/js/university-detail-fallback.js", "utf8");
  assert.match(
    fallback,
    /addBatchFiles\(files, "institution-overrides-architecture-institutions-batch", 1\)/
  );
  assert.match(fallback, /institution-overrides-architecture-institutions-batch-2\.json/);
  assert.match(fallback, /institution-overrides-architecture-institutions-batch-3\.json/);
});
