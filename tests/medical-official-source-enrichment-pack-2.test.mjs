import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const institutionId = "acsr-government-medical-college-nellore";
const sourceFile = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-15.json";
const auditFile = "data/medical-official-source-enrichment-pack-2-audit.json";
const officialHost = "acsrgmcnlr.com";
const authorityHosts = new Set(["msmer.nmc.org.in", "acsrgmc.nmcindia.ac.in"]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("medical enrichment pack 2 uses institution-owned claim sources", async () => {
  const pack = await readJson(sourceFile);
  const [record] = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(record?.id, institutionId);
  assert.equal(record?.reviewStatus, "official-source-enriched");
  assert.equal(record?.officialWebsiteVerificationStatus, "verified");
  assert.equal(host(record?.officialWebsite), officialHost);
  assert.equal(host(record?.sourceUrl), officialHost);
  assert.equal(host(record?.admissionsWebsite), officialHost);
  assert.equal(host(record?.feeSource), officialHost);
  assert.equal(record?.programs?.length, 2);
  assert.ok(record?.programs?.some(program => program.name.includes("MBBS") && program.duration.includes("5.5 years")));
  assert.ok(record?.programs?.some(program => program.name.includes("MD/MS") && program.duration === "3 years"));
  assert.ok(record?.programs?.every(program => host(program.sourceUrl) === officialHost));
  assert.ok(record?.facilities?.includes("Government medical teaching hospital"));
  assert.equal(record?.contact?.email, "info@acsrgmc.edu.in");
  assert.equal(host(record?.contact?.sourceUrl), officialHost);
  assert.ok(record?.officialLinks?.every(link => host(link.url) === officialHost || authorityHosts.has(host(link.url))));
  assert.ok(record?.regulatorSources?.every(source => authorityHosts.has(host(source.url))));
});

test("medical enrichment pack 2 preserves unsupported-claim boundaries", { skip: __skipIfMissing('data/medical-official-source-enrichment-pack-2-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  const text = await fs.readFile(sourceFile, "utf8");

  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  for (const key of [
    "annualFee",
    "feeAmount",
    "scholarship",
    "scholarships",
    "hostel",
    "ranking",
    "rankings",
    "placement",
    "placements",
    "averagePackage",
    "highestPackage",
    "placementRate",
    "recruiters",
    "seats",
    "intake",
    "cutoff",
    "cutoffs",
    "stipend",
    "stipendAmount"
  ]) {
    assert.equal(text.includes(`"${key}"`), false, `${key} must remain absent`);
  }
});

test("medical enrichment pack 2 is promoted into supported canonical domains", async () => {
  const [institutions, programs, admissions, fees, accreditation, facilities, contacts, verification] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/fees.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/verification.json")
  ]);

  assert.equal(institutions.institutions.find(record => record.id === institutionId)?.publicationStatus, "verified");
  assert.ok(programs.programs.some(record => record.institutionId === institutionId && record.name.includes("MBBS")));
  assert.ok(programs.programs.some(record => record.institutionId === institutionId && record.name.includes("MD/MS")));
  assert.ok(admissions.admissions.some(record => record.institutionId === institutionId && record.admissionsWebsite));
  assert.ok(fees.fees.some(record => record.institutionId === institutionId && record.feeSource));
  assert.ok(accreditation.accreditation.some(record => record.institutionId === institutionId));
  assert.ok(facilities.facilities.some(record => record.institutionId === institutionId));
  assert.ok(contacts.contacts.some(record => record.institutionId === institutionId));

  for (const dataset of ["institutions", "programs", "admissions", "fees", "accreditation", "facilities", "contacts"]) {
    const evidence = verification.verifications.find(record => record.institutionId === institutionId && record.dataset === dataset);
    assert.equal(evidence?.status, "verified");
    assert.equal(evidence?.lastVerified, "2026-07-30");
    assert.ok(evidence?.officialSource);
  }
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}
