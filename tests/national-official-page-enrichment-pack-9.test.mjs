import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-30.json';
const auditFile = 'data/national-official-page-enrichment-pack-9-audit.json';
const expectedId = 'dhanalakshmi-srinivasan-university';

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isInstitutionHost(value, expectedRoot) {
  const valueHost = host(value);
  return valueHost === expectedRoot || valueHost.endsWith(`.${expectedRoot}`);
}

test('pack 9 enriches the existing canonical DSU record with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 1);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.id, expectedId);
  assert.equal(records[0]?.indexable, true);
  assert.equal(records[0]?.reviewStatus, 'official-source-enriched');
  assert.equal(records[0]?.lastVerifiedAt, '2026-07-11');
  assert.equal(records[0]?.nextReviewAt, '2027-01-11');
});

test('pack 9 identity and evidence routes stay on the verified institution host', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  const expectedRoot = 'dsuniversity.ac.in';
  assert.equal(record.officialWebsiteVerificationStatus, 'verified');
  assert.ok(isInstitutionHost(record.officialWebsite, expectedRoot));
  assert.ok(isInstitutionHost(record.sourceUrl, expectedRoot));
  assert.ok(isInstitutionHost(record.admissionsWebsite, expectedRoot));
  assert.ok(isInstitutionHost(record.feeSource, expectedRoot));
  assert.ok(record.programs.length >= 10);
  assert.ok(record.admissionProcess);
  assert.ok(record.scholarships.length > 0);
  assert.ok(record.accreditation.length > 0);
  assert.ok(record.facilities.length > 0);
  assert.ok(isInstitutionHost(record.contact?.sourceUrl, expectedRoot));
  assert.ok(record.officialLinks.length >= 10);
  for (const link of record.officialLinks) {
    assert.ok(isInstitutionHost(link.url, expectedRoot), `${link.url} must remain on ${expectedRoot}`);
  }
});

test('pack 9 records current DSU admissions, fee, scholarship and quality routes', async () => {
  const record = (await readJson(sourceFile)).universities[0];
  assert.equal(record.admissionsWebsite, 'https://admissions.dsuniversity.ac.in/');
  assert.equal(record.feeSource, 'https://dsuniversity.ac.in/ad-fee-structure.php');
  assert.ok(record.officialLinks.some(link => link.url === 'https://dsuniversity.ac.in/dsu-scholarship.php'));
  assert.ok(record.officialLinks.some(link => link.url === 'https://dsuniversity.ac.in/dsu-act-statutes'));
  assert.ok(record.officialLinks.some(link => link.url === 'https://dsuniversity.ac.in/dsu-accreditation'));
  assert.ok(record.officialLinks.some(link => link.url === 'https://dsuniversity.ac.in/iqac'));
  assert.ok(record.officialLinks.some(link => link.url === 'https://dsuniversity.ac.in/dsu-hostel.php'));
});

test('pack 9 excludes aggregators and volatile numeric claims', async () => {
  const text = await fs.readFile(sourceFile, 'utf8');
  for (const blockedHost of ['shiksha.com', 'collegedunia.com', 'careers360.com', 'wikipedia.org']) {
    assert.equal(text.includes(blockedHost), false, `${blockedHost} must remain absent`);
  }
  for (const key of [
    'annualFee',
    'feeAmount',
    'approvedIntake',
    'seatCount',
    'seatMatrix',
    'cutoff',
    'cutOff',
    'ranking',
    'placementRate',
    'averageSalary',
    'medianSalary',
    'highestSalary',
    'bondAmount',
    'stipend',
    'outcomes'
  ]) {
    assert.equal(text.includes(`\"${key}\"`), false, `${key} must remain absent`);
  }
});

test('pack 9 audit preserves generated counts, validation, identity and publication boundaries', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-9-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.status, 'protected-validation-passed');
  assert.equal(audit.scope?.records, 1);
  assert.equal(audit.scope?.existingCanonicalIdentitiesOnly, true);
  assert.equal(audit.scope?.aisheRegistryIdentityCount, 71841);
  assert.equal(audit.scope?.aisheOnlyPublicPages, 0);
  assert.equal(audit.scope?.aisheOnlySitemapEntries, 0);
  assert.equal(audit.institutions[0]?.id, expectedId);
  assert.equal(audit.generatedOutput?.institutionSourceRecords, 1629);
  assert.equal(audit.generatedOutput?.canonicalInstitutions, 1558);
  assert.equal(audit.generatedOutput?.duplicateSourceIdsMerged, 69);
  assert.equal(audit.generatedOutput?.internalCourseCandidates, 140);
  assert.equal(audit.generatedOutput?.rejectedCourseLabels, 182);
  assert.equal(audit.publicationControls?.institutionOwnedSourcesOnly, true);
  assert.equal(audit.publicationControls?.aggregatorsExcluded, true);
  assert.equal(audit.publicationControls?.unsupportedNumericClaimsExcluded, true);
  assert.equal(audit.protectedValidation?.siteQuality, 'success');
  assert.equal(audit.protectedValidation?.seoBuild, 'success');
  assert.equal(audit.protectedValidation?.generatedOutputSynchronization, 'success');
  assert.ok(audit.activeSourceExceptions.some(item => item.institution.includes('Rajendra Prasad')));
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
