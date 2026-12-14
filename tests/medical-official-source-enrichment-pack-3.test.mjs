import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const institutionId = "adesh-institute-of-medical-sciences-and-research-bathinda";
const sourceFile = "data/archive/institution-batches/institution-overrides-medical-colleges-batch-16.json";
const auditFile = "data/medical-official-source-enrichment-pack-3-audit.json";
const officialHosts = new Set([
  "aimsr.adeshuniversity.ac.in",
  "adeshuniversity.ac.in",
  "administration.adeshuniversity.ac.in"
]);
const authorityHosts = new Set(["msmer.nmc.org.in", "aimsrbha.nmcindia.ac.in"]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("medical enrichment pack 3 uses institution-owned claim sources", async () => {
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
  assert.equal(record?.programs?.length, 25);
  assert.ok(record?.programs?.some(program => program.name.includes("MBBS") && program.duration === "5.5 years"));
  assert.ok(record?.programs?.some(program => program.name === "Master of Public Health (MPH)"));
  assert.ok(record?.programs?.every(program => officialHosts.has(host(program.sourceUrl))));
  assert.ok(record?.facilities?.includes("Multispecialty teaching hospital"));
  assert.ok(record?.hostel?.summary);
  assert.equal(record?.contact?.email, "aimsr@adeshuniversity.ac.in");
  assert.ok(officialHosts.has(host(record?.contact?.sourceUrl)));
  assert.ok(record?.officialLinks?.every(link => officialHosts.has(host(link.url)) || authorityHosts.has(host(link.url))));
  assert.ok(record?.regulatorSources?.every(source => authorityHosts.has(host(source.url))));
});

test("medical enrichment pack 3 preserves unsupported-claim boundaries", { skip: __skipIfMissing('data/college-library-national-enrichment-loop-audit.json', 'data/medical-official-source-enrichment-pack-3-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  const text = await fs.readFile(sourceFile, "utf8");

  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  for (const key of [
    "annualFee",
    "feeAmount",
    "scholarship",
    "scholarships",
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

test("medical enrichment pack 3 is promoted into supported canonical domains", async () => {
  const [institutions, programs, admissions, fees, accreditation, facilities, hostels, contacts, verification] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/fees.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/hostels.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/verification.json")
  ]);

  assert.equal(institutions.institutions.find(record => record.id === institutionId)?.publicationStatus, "verified");
  assert.equal(programs.programs.filter(record => record.institutionId === institutionId).length, 25);
  assert.ok(admissions.admissions.some(record => record.institutionId === institutionId && record.admissionsWebsite));
  assert.ok(fees.fees.some(record => record.institutionId === institutionId && record.feeSource));
  assert.ok(accreditation.accreditation.some(record => record.institutionId === institutionId));
  assert.ok(facilities.facilities.some(record => record.institutionId === institutionId));
  assert.ok(hostels.hostels.some(record => record.institutionId === institutionId));
  assert.ok(contacts.contacts.some(record => record.institutionId === institutionId));

  for (const dataset of ["institutions", "programs", "admissions", "fees", "accreditation", "facilities", "hostels", "contacts"]) {
    const evidence = verification.verifications.find(record => record.institutionId === institutionId && record.dataset === dataset);
    assert.equal(evidence?.status, "verified");
    assert.equal(evidence?.lastVerified, "2026-07-30");
    assert.ok(evidence?.officialSource);
  }
});

test("deterministic queue defers an inaccessible official site without substituting third-party claims", { skip: __skipIfMissing('data/college-library-national-enrichment-loop-audit.json', 'data/medical-official-source-enrichment-pack-3-audit.json') }, async () => {
  const audit = await readJson("data/college-library-national-enrichment-loop-audit.json");
  const deferred = audit.sourceExceptions?.find(item => item.institution === "ADA's Minerva College of Architecture");

  assert.equal(deferred?.status, "deferred");
  assert.match(deferred?.reason || "", /official website.*unavailable/i);
  assert.match(deferred?.reason || "", /no third-party/i);
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}
// Validation anchor: generated Adesh medical enrichment is synchronized.
