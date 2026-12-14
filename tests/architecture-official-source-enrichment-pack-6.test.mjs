import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const institutionId = "acharya-s-nrv-school-of-architecture";
const sourceFile = "data/archive/institution-batches/institution-overrides-architecture-institutions-batch-15.json";
const auditFile = "data/architecture-official-source-enrichment-pack-6-audit.json";
const claimHosts = new Set(["anrvsa.ac.in", "acharya.ac.in"]);
const authorityHost = "ecoa.in";
const socialHosts = new Set(["facebook.com", "instagram.com", "linkedin.com", "youtube.com"]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("architecture enrichment pack 6 uses institution-owned claim sources", async () => {
  const pack = await readJson(sourceFile);
  const [record] = pack.universities || [];

  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(record?.id, institutionId);
  assert.equal(record?.reviewStatus, "official-source-enriched");
  assert.equal(record?.officialWebsiteVerificationStatus, "verified");
  assert.ok(claimHosts.has(host(record?.officialWebsite)));
  assert.ok(claimHosts.has(host(record?.sourceUrl)));
  assert.ok(claimHosts.has(host(record?.admissionsWebsite)));
  assert.ok(claimHosts.has(host(record?.feeSource)));
  assert.equal(record?.programs?.length, 1);
  assert.equal(record?.programs?.[0]?.name, "Bachelor of Architecture (B.Arch)");
  assert.equal(record?.programs?.[0]?.duration, "5 years");
  assert.ok(record?.programs?.[0]?.entranceExams?.includes("NATA"));
  assert.ok(record?.scholarships?.length >= 2);
  assert.equal(host(record?.accreditation?.sourceUrl), "anrvsa.ac.in");
  assert.equal(host(record?.placement?.sourceUrl), "anrvsa.ac.in");
  assert.equal(host(record?.hostel?.sourceUrl), "anrvsa.ac.in");
  assert.ok(record?.facilities?.includes("Architecture design studios"));
  assert.ok(claimHosts.has(host(record?.contact?.sourceUrl)));
  assert.ok(record?.officialLinks?.every(link => claimHosts.has(host(link.url)) || host(link.url) === authorityHost));
  assert.ok(record?.regulatorSources?.every(source => host(source.url) === authorityHost));
  assert.ok(record?.socialLinks?.every(link => socialHosts.has(host(link.url))));
});

test("architecture enrichment pack 6 preserves volatile-claim boundaries", { skip: __skipIfMissing('data/architecture-official-source-enrichment-pack-6-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  const text = await fs.readFile(sourceFile, "utf8");

  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary?.placementSourcePublished, true);
  assert.equal(audit.publicationBoundary?.salaryPackagesPublished, false);
  for (const key of [
    "annualFee",
    "feeAmount",
    "ranking",
    "rankings",
    "averagePackage",
    "highestPackage",
    "placementRate",
    "recruiters",
    "seats",
    "intake",
    "cutoff",
    "cutoffs"
  ]) {
    assert.equal(text.includes(`"${key}"`), false, `${key} must remain absent`);
  }
});

test("architecture enrichment pack 6 is promoted into supported canonical domains", async () => {
  const [institutions, programs, admissions, fees, placements, accreditation, facilities, contacts, scholarships, hostels, socialLinks, verification] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/programs.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/fees.json"),
    readJson("data/institutions/placements.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/facilities.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/scholarships.json"),
    readJson("data/institutions/hostels.json"),
    readJson("data/institutions/social-links.json"),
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
  assert.ok(scholarships.scholarships.some(record => record.institutionId === institutionId));
  assert.ok(hostels.hostels.some(record => record.institutionId === institutionId));
  assert.ok(socialLinks.socialLinks.some(record => record.institutionId === institutionId));

  for (const dataset of ["institutions", "programs", "admissions", "fees", "placements", "accreditation", "facilities", "contacts", "scholarships", "hostels", "social-links"]) {
    const evidence = verification.verifications.find(record => record.institutionId === institutionId && record.dataset === dataset);
    assert.equal(evidence?.status, "verified");
    assert.equal(evidence?.lastVerified, "2026-07-30");
    assert.ok(evidence?.officialSource);
  }
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
}
