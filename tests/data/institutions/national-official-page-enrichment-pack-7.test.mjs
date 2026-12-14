import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { existsSync as __existsSync } from 'node:fs';
const __skipIfMissing = (...files) => { const missing = files.filter((file) => !__existsSync(file)); return missing.length ? `${missing.join(', ')} is gitignored and not present in this checkout` : false; };

const sourceFile = 'data/archive/institution-batches/institution-overrides-institutes-batch-28.json';
const auditFile = 'data/national-official-page-enrichment-pack-7-audit.json';
const expectedIds = [
  'binod-bihari-mahto-koyalanchal-university',
  'cluster-university-srinagar'
];

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

function host(value) {
  return new URL(value).hostname.toLowerCase().replace(/^www\./, '');
}

function isAllowedSource(value, expectedRoot) {
  const valueHost = host(value);
  return valueHost === expectedRoot
    || valueHost.endsWith(`.${expectedRoot}`)
    || valueHost === 'scholarships.gov.in';
}

test('pack 7 enriches two existing canonical records with dated controls', async () => {
  const pack = await readJson(sourceFile);
  const records = pack.universities || [];
  assert.equal(pack.meta?.recordCount, 2);
  assert.deepEqual(records.map(record => record.id), expectedIds);
  for (const record of records) {
    assert.equal(record.indexable, true);
    assert.equal(record.reviewStatus, 'official-source-enriched');
    assert.equal(record.lastVerifiedAt, '2026-07-11');
    assert.equal(record.nextReviewAt, '2027-01-11');
  }
});

test('pack 7 institution identity and evidence routes stay on allowed official hosts', async () => {
  const records = (await readJson(sourceFile)).universities;
  const expectedRoots = new Map([
    ['binod-bihari-mahto-koyalanchal-university', 'bbmku.ac.in'],
    ['cluster-university-srinagar', 'cusrinagar.edu.in']
  ]);

  for (const record of records) {
    const expectedRoot = expectedRoots.get(record.id);
    assert.ok(expectedRoot);
    assert.equal(record.officialWebsiteVerificationStatus, 'verified');
    assert.ok(isAllowedSource(record.officialWebsite, expectedRoot));
    assert.ok(isAllowedSource(record.sourceUrl, expectedRoot));
    assert.ok(isAllowedSource(record.admissionsWebsite, expectedRoot));
    assert.ok(isAllowedSource(record.feeSource, expectedRoot));
    assert.ok(record.programs.length > 0);
    assert.ok(record.admissionProcess);
    assert.ok(record.scholarships.length > 0);
    assert.ok(record.accreditation.length > 0);
    assert.ok(record.facilities.length > 0);
    assert.ok(record.contact?.sourceUrl);
    assert.ok(record.officialLinks.length >= 8);
    for (const link of record.officialLinks) {
      assert.ok(isAllowedSource(link.url, expectedRoot), `${link.url} must remain on ${expectedRoot} or an approved authority host`);
    }
  }
});

test('pack 7 excludes aggregators and volatile numeric claims', async () => {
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

test('pack 7 audit preserves registry and publication boundaries', { skip: __skipIfMissing('data/national-official-page-enrichment-pack-7-audit.json') }, async () => {
  const audit = await readJson(auditFile);
  assert.equal(audit.scope?.records, 2);
  assert.equal(audit.scope?.existingCanonicalIdentitiesOnly, true);
  assert.equal(audit.scope?.aisheRegistryIdentityCount, 71841);
  assert.equal(audit.scope?.aisheOnlyPublicPages, 0);
  assert.equal(audit.scope?.aisheOnlySitemapEntries, 0);
  assert.deepEqual(audit.institutions.map(record => record.id), expectedIds);
  assert.equal(audit.publicationControls?.institutionOwnedOrOfficialAuthoritySourcesOnly, true);
  assert.equal(audit.publicationControls?.aggregatorsExcluded, true);
  assert.equal(audit.publicationControls?.unsupportedNumericClaimsExcluded, true);
  assert.ok(audit.activeSourceExceptions.some(item => item.institution.includes('Cooch Behar')));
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
