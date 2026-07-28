import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";

const packFiles = [1, 2, 3, 4, 5, 6, 7].map(number =>
  `data/archive/institution-batches/institution-overrides-architecture-institutions-batch-${number}.json`
);
const seedFiles = [2, 3, 4, 5, 6, 7].map(number =>
  `data/coa-architecture-directory-pack-${number}-seed.json`
);

for (const [index, fileName] of packFiles.entries()) {
  const packNumber = index + 1;

  test(`COA architecture pack ${packNumber} contains 40 controlled source records`, async () => {
    const pack = await readJson(fileName);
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

test("all seven COA architecture packs use 280 unique regulator identities", async () => {
  const packs = await Promise.all(packFiles.map(readJson));
  const records = packs.flatMap(pack => pack.universities || []);
  const codes = records.map(record => record.coaInstitutionCode);
  const ids = records.map(record => record.id);

  assert.equal(records.length, 280);
  assert.equal(new Set(codes).size, 280);
  assert.equal(new Set(ids).size, 280);

  const idByCode = new Map(records.map(record => [record.coaInstitutionCode, record.id]));
  assert.equal(idByCode.size, 280);
  assert.ok(records.every(record => idByCode.get(record.coaInstitutionCode) === record.id));
});

test("materialized COA packs 2 through 7 follow the exact official directory sequence", async () => {
  const [pack2, pack3, pack4, pack5, pack6, pack7] = await Promise.all(packFiles.slice(1).map(readJson));

  assert.deepEqual(
    (pack2.universities || []).map(record => record.coaDirectorySerial),
    range(41, 81).filter(serial => serial !== 65)
  );
  assert.deepEqual((pack3.universities || []).map(record => record.coaDirectorySerial), range(82, 121));
  assert.deepEqual((pack4.universities || []).map(record => record.coaDirectorySerial), range(122, 161));
  assert.deepEqual((pack5.universities || []).map(record => record.coaDirectorySerial), range(162, 201));
  assert.deepEqual((pack6.universities || []).map(record => record.coaDirectorySerial), range(202, 241));
  assert.deepEqual((pack7.universities || []).map(record => record.coaDirectorySerial), range(242, 281));

  assert.ok(!(pack2.universities || []).some(record => String(record.city).toLowerCase() === "dubai"));
  assert.ok(!(pack2.universities || []).some(record => record.coaInstitutionCode === "KA02A"));
});

test("COA packs 2 through 7 have the verified official state distributions", async () => {
  const [pack2, pack3, pack4, pack5, pack6, pack7] = await Promise.all(packFiles.slice(1).map(readJson));

  assert.deepEqual(countByState(pack2.universities), {
    "Himachal Pradesh": 2,
    Haryana: 15,
    Jharkhand: 1,
    "Jammu and Kashmir": 4,
    Karnataka: 18
  });
  assert.deepEqual(countByState(pack3.universities), { Karnataka: 21, Kerala: 19 });
  assert.deepEqual(countByState(pack4.universities), { Kerala: 13, Maharashtra: 27 });
  assert.deepEqual(countByState(pack5.universities), { Maharashtra: 40 });
  assert.deepEqual(countByState(pack6.universities), {
    Maharashtra: 10,
    Meghalaya: 1,
    "Madhya Pradesh": 13,
    Mizoram: 1,
    Odisha: 7,
    Punjab: 8
  });
  assert.deepEqual(countByState(pack7.universities), {
    Punjab: 6,
    Puducherry: 1,
    Rajasthan: 13,
    "Tamil Nadu": 20
  });
});

test("COA materializer inputs and supplemental affiliation controls are auditable", async () => {
  const config = await readJson("data/coa-architecture-directory-config.json");
  const pack7Config = await readJson("data/coa-architecture-directory-affiliations-pack-7.json");
  const packageJson = await readJson("package.json");
  const materializer = await fs.readFile("scripts/materialize-coa-architecture-packs.mjs", "utf8");

  assert.equal(config.meta?.sourceLastUpdated, "2026-07-09");
  assert.match(config.meta?.sourceRegistryUrl || "", /ecoa\.in/);
  assert.equal(packageJson.scripts?.["data:legacy:materialize"], "node scripts/materialize-coa-architecture-packs.mjs");
  assert.doesNotMatch(packageJson.scripts?.["data:validate"] || "", /materialize/);
  assert.match(materializer, /coaDirectorySerial/);
  assert.match(materializer, /coa-architecture-directory-affiliations-pack/);
  assert.equal(pack7Config.affiliations?.ANNA, "Anna University, Chennai");
  assert.equal(pack7Config.affiliations?.NITT, "National Institute of Technology Tiruchirappalli");
  assert.equal(config.nameOverridesByCode?.MH16, "D.Y. Patil School of Architecture, Navi Mumbai");
  assert.equal(config.nameOverridesByCode?.MH75, "D.Y. Patil School of Architecture, Pune");

  for (const seedFile of seedFiles) {
    const seed = await readJson(seedFile);
    assert.equal((seed.rows || []).length, 40);
  }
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

async function readJson(fileName) {
  return JSON.parse(await fs.readFile(fileName, "utf8"));
}

function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

function countByState(records = []) {
  return records.reduce((counts, record) => {
    counts[record.state] = (counts[record.state] || 0) + 1;
    return counts;
  }, {});
}
