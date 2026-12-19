import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = "data/archive/institution-batches/institution-overrides-colleges-batch-2001-source-limited-deep-enrichment.json";
const auditFile = "data/college-deep-official-source-enrichment-pack-2-audit.json";
const institutionId = "aishe-c-59634";
const allowedHosts = new Set([
  "sjpm.org",
  "dbrau.ac.in",
  "dbrau.samarth.ac.in"
]);

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, "utf8"));
}

test("source-limited college pack 2 records official evidence without inventing unsupported fields", async () => {
  const document = await readJson(sourceFile);
  const [record] = document.universities;
  const serialized = JSON.stringify(record).toLowerCase();

  assert.equal(document.meta?.recordCount, 1);
  assert.equal(record.id, institutionId);
  assert.equal(record.reviewStatus, "official-source-enriched");
  assert.equal(record.officialWebsiteVerificationStatus, "verified");
  assert.equal(host(record.officialWebsite), "sjpm.org");
  assert.ok(record.summary.includes("source-limited official review"));
  assert.doesNotMatch(record.summary, /AISHE-listed|jpcollege\.in\.com/);
  assert.ok(record.sourceLimitations.some(note => note.includes("sjpm.org")));
  assert.ok(record.sourceLimitations.every(note => !/AISHE-listed|jpcollege\.in\.com/.test(note)));
  assert.ok(record.fieldNotes?.programs.includes("No current programme"));
  assert.ok(record.fieldNotes?.fees.includes("No official fee table"));
  assert.equal(record.programs, undefined);
  assert.equal(record.feeSource, undefined);
  assert.equal(record.scholarships, undefined);
  assert.equal(record.rankings, undefined);
  assert.equal(record.placement?.summary.includes("No official placement report"), true);
  assert.equal(record.contact?.address.includes("Dabrai, Samshabad, Agra"), true);
  assert.ok(record.officialLinks.every(link => allowedHosts.has(host(link.url))), "only official or authority hosts are allowed");

  for (const blocked of ["averagepackage", "highestpackage", "placementrate", "recruiters", "ranking position", "annualfee", "feeamount"]) {
    assert.equal(serialized.includes(blocked), false, `${blocked} must remain absent`);
  }
});

test("source-limited college pack 2 records official evidence without inventing unsupported fields (historical audit)", { skip: __skipIfMissing('data/college-deep-official-source-enrichment-pack-2-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.sourcePolicy?.thirdPartyClaimsUsed, false);
  assert.equal(audit.publicationBoundary?.programmeNamesPublished, false);
});

test("source-limited college pack 2 is promoted into canonical records", async () => {
  const [
    institutions,
    admissions,
    accreditation,
    placements,
    contacts,
    verification
  ] = await Promise.all([
    readJson("data/institutions/institutions.json"),
    readJson("data/institutions/admissions.json"),
    readJson("data/institutions/accreditation.json"),
    readJson("data/institutions/placements.json"),
    readJson("data/institutions/contacts.json"),
    readJson("data/institutions/verification.json")
  ]);

  const institution = institutions.institutions.find(record => record.id === institutionId);
  assert.equal(institution?.publicationStatus, "verified");
  assert.ok(institution?.sourceLimitations?.some(note => note.includes("sjpm.org")));
  assert.ok(institution?.sourceLimitations?.every(note => !/AISHE-listed|jpcollege\.in\.com/.test(note)));
  assert.ok(institution?.fieldNotes?.programs.includes("No current programme"));
  assert.ok(admissions.admissions.some(record => record.institutionId === institutionId && record.admissionProcess.includes("No college-owned current admission page")));
  assert.ok(accreditation.accreditation.some(record => record.institutionId === institutionId));
  assert.ok(placements.placements.some(record => record.institutionId === institutionId && record.placement.summary.includes("No official placement report")));
  assert.ok(contacts.contacts.some(record => record.institutionId === institutionId && record.contact.address.includes("Dabrai")));
  assert.equal(verification.verifications.find(record => record.institutionId === institutionId && record.dataset === "institutions")?.status, "verified");
});

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
}
