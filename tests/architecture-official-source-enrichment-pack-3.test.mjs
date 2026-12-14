import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const institutionId = "aayojan-school-of-architecture-and-design";
const sourceFile = "data/archive/institution-batches/institution-overrides-architecture-institutions-batch-12.json";
const auditFile = "data/architecture-official-source-enrichment-pack-3-audit.json";
const officialHosts = new Set(["aayojan.edu.in", "sites.google.com"]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("architecture enrichment pack 3 uses only institution-owned claim sources", async () => {
  const pack = await readJson(sourceFile);
  const [record] = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(record?.id, institutionId);
  assert.equal(record?.reviewStatus, "official-source-enriched");
  assert.equal(record?.officialWebsiteVerificationStatus, "verified");
  assert.ok(officialHosts.has(host(record?.officialWebsite)));
  assert.ok(officialHosts.has(host(record?.sourceUrl)));
  assert.ok(officialHosts.has(host(record?.admissionsWebsite)));
  assert.ok(officialHosts.has(host(record?.feeSource)));
  assert.ok(record?.programs?.length >= 4);
  assert.ok(record?.facilities?.includes("Hostels"));
  assert.ok(officialHosts.has(host(record?.placement?.sourceUrl)));
  assert.ok(officialHosts.has(host(record?.contact?.sourceUrl)));
  assert.ok(record?.officialLinks?.every(link => officialHosts.has(host(link.url))));
});

test("architecture enrichment pack 3 preserves unsupported-claim boundaries", { skip: __skipIfMissing('data/architecture-official-source-enrichment-pack-3-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  const text = await fs.readFile(sourceFile, "utf8");

  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  for (const key of [
    "annualFee",
    "feeAmount",
    "ranking",
    "rankings",
    "averagePackage",
    "highestPackage",
    "placementRate",
    "recruiters"
  ]) {
    assert.equal(text.includes(`"${key}"`), false, `${key} must remain absent`);
  }
});

test("architecture enrichment pack 3 is promoted into canonical domains", async () => {
  const [institutions, programs, admissions, fees, placements, accreditation, facilities, contacts, hostels, verification] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/fees.json"),
    readJson("data/institutions/placements.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/hostels.json"),
    readJson("data/institutions/verification.json")
  ]);

  assert.equal(institutions.institutions.find(record => record.id === institutionId)?.publicationStatus, "verified");
  assert.ok(programs.programs.some(record => record.institutionId === institutionId && record.name === "Bachelor of Architecture (B.Arch)"));
  assert.ok(admissions.admissions.some(record => record.institutionId === institutionId && record.admissionsWebsite));
  assert.ok(fees.fees.some(record => record.institutionId === institutionId && record.feeSource));
  assert.ok(placements.placements.some(record => record.institutionId === institutionId));
  assert.ok(accreditation.accreditation.some(record => record.institutionId === institutionId));
  assert.ok(facilities.facilities.some(record => record.institutionId === institutionId));
  assert.ok(contacts.contacts.some(record => record.institutionId === institutionId));
  assert.ok(hostels.hostels.some(record => record.institutionId === institutionId));

  for (const dataset of ["institutions", "programs", "admissions", "fees", "placements", "accreditation", "facilities", "contacts", "hostels"]) {
    const evidence = verification.verifications.find(record => record.institutionId === institutionId && record.dataset === dataset);
    assert.equal(evidence?.status, "verified");
    assert.equal(evidence?.lastVerified, "2026-07-30");
    assert.ok(evidence?.officialSource);
  }
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}
