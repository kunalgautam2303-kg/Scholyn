import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const institutionId = "aalim-muhammed-salegh-academy-of-architecture";
const sourceFile = "data/archive/institution-batches/institution-overrides-architecture-institutions-batch-10.json";
const auditFile = "data/architecture-official-source-enrichment-pack-1-audit.json";
const officialHost = "amsarch.ac.in";

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("architecture enrichment pack uses institute-owned sources", async () => {
  const pack = await readJson(sourceFile);
  const [record] = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(record?.id, institutionId);
  assert.equal(record?.reviewStatus, "official-source-enriched");
  assert.equal(record?.officialWebsiteVerificationStatus, "verified");
  assert.equal(host(record?.officialWebsite), officialHost);
  assert.equal(host(record?.sourceUrl), officialHost);
  assert.equal(host(record?.admissionsWebsite), officialHost);
  assert.ok(record?.programs?.some(program => program.name === "Bachelor of Architecture (B.Arch)" && program.duration === "5 years"));
  assert.ok(record?.admissionProcess);
  assert.ok(record?.facilities?.includes("Hostel"));
  assert.ok(record?.contact?.address);
  assert.equal(host(record?.contact?.sourceUrl), officialHost);
  assert.ok(record?.officialLinks?.filter(link => host(link.url) === officialHost).length >= 5);
});

test("architecture enrichment pack keeps unsupported claims unpublished", { skip: __skipIfMissing('data/architecture-official-source-enrichment-pack-1-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  const text = await fs.readFile(sourceFile, "utf8");

  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  for (const key of [
    "annualFee",
    "feeStructure",
    "scholarships",
    "accreditation",
    "rankings",
    "averagePackage",
    "highestPackage",
    "placementRate",
    "recruiters"
  ]) {
    assert.equal(text.includes(`"${key}"`), false, `${key} must remain absent until officially verified`);
  }
});

test("architecture enrichment is promoted into canonical domain records", async () => {
  const [
    institutions,
    programs,
    admissions,
    placements,
    facilities,
    contacts,
    hostels,
    verification
  ] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/placements.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/hostels.json"),
    readJson("data/institutions/verification.json")
  ]);

  const institution = institutions.institutions.find(record => record.id === institutionId);
  assert.equal(institution?.officialWebsite, "https://amsarch.ac.in/");
  assert.equal(institution?.publicationStatus, "verified");
  assert.ok(programs.programs.some(record => record.institutionId === institutionId && record.name === "Bachelor of Architecture (B.Arch)"));
  assert.ok(admissions.admissions.some(record => record.institutionId === institutionId && record.admissionsWebsite));
  assert.ok(placements.placements.some(record => record.institutionId === institutionId));
  assert.ok(facilities.facilities.some(record => record.institutionId === institutionId));
  assert.ok(contacts.contacts.some(record => record.institutionId === institutionId));
  assert.ok(hostels.hostels.some(record => record.institutionId === institutionId));

  for (const dataset of ["institutions", "programs", "admissions", "placements", "facilities", "contacts", "hostels"]) {
    const evidence = verification.verifications.find(record => record.institutionId === institutionId && record.dataset === dataset);
    assert.equal(evidence?.status, "verified");
    assert.equal(evidence?.lastVerified, "2026-07-30");
    assert.ok(evidence?.officialSource);
  }
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}
