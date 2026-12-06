import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const files = {
  packageJson: JSON.parse(await fs.readFile('package.json', 'utf8')),
  policy: JSON.parse(await fs.readFile('data/phase1-institution-catalog-policy.json', 'utf8')),
  generator: await fs.readFile('scripts/build-phase1-institution-site.mjs', 'utf8'),
  publicationFilter: await fs.readFile('scripts/filter-public-institution-site.mjs', 'utf8'),
  seoQuality: await fs.readFile('scripts/scholyn-seo/content-quality.mjs', 'utf8'),
  seoGenerator: await fs.readFile('scripts/scholyn-seo/generate-pages.mjs', 'utf8'),
  sourceValidator: await fs.readFile('scripts/validate-phase1-institution-source.mjs', 'utf8'),
  artifactValidator: await fs.readFile('scripts/validate-phase1-institution-site.mjs', 'utf8'),
  searchWorker: await fs.readFile('assets/js/aishe-search-worker.js', 'utf8'),
  institutionLoader: await fs.readFile('assets/js/institution-data-loader.js', 'utf8'),
  deployment: await fs.readFile('.github/workflows/firebase-production.yml', 'utf8'),
  quality: await fs.readFile('.github/workflows/pr-quality.yml', 'utf8')
};

test('source registry remains intact while all available identities receive public profiles', () => {
  assert.equal(files.policy.snapshotIdentityCount, 71841);
  assert.equal(files.policy.identityRules.sourceRegistryRetainedForEnrichment, true);
  assert.equal(files.policy.identityRules.curatedIdentityNeverOverwritten, true);
  assert.equal(files.policy.publicationRules.publicProfilesRequireVerifiedProgrammes, false);
  assert.equal(files.policy.publicationRules.profilesWithoutVerifiedProgrammesRemainInternal, false);
  assert.equal(files.policy.publicationRules.allAvailableInstitutionIdentitiesReceiveBasicProfiles, true);
  assert.equal(files.policy.publicationRules.manualVerificationDoesNotBlockPublication, true);
  assert.equal(files.policy.publicationRules.availableCourseDataPublishesWithoutManualVerification, true);
  assert.equal(files.policy.publicationRules.missingOptionalFieldsRemainBlank, true);
  assert.deepEqual(files.policy.publicationRules.requiredPublicSections, ['institution identity']);
  assert.equal(files.policy.deployment.sourceRegistryIdentityCount, 71841);
  assert.equal(files.policy.deployment.requiredEntityPageCountMode, 'all-source-identities');
});

test('package scripts retain publish-first generation and validation in production', () => {
  const scripts = files.packageJson.scripts;
  assert.match(scripts['data:phase1:validate'], /validate-phase1-institution-source/);
  assert.match(scripts['phase1:build'], /build-phase1-institution-site/);
  assert.match(scripts['phase1:build'], /filter-public-institution-site/);
  assert.match(scripts['phase1:validate'], /validate-phase1-institution-site/);
  assert.match(scripts['production:build'], /phase1:build/);
});

test('institution publication scripts pass Node syntax validation', () => {
  for (const file of [
    'scripts/build-phase1-institution-site.mjs',
    'scripts/filter-public-institution-site.mjs',
    'scripts/validate-phase1-institution-source.mjs',
    'scripts/validate-phase1-institution-site.mjs',
    'scripts/load-canonical-institutions.mjs',
    'scripts/scholyn-seo/content-quality.mjs',
    'scripts/scholyn-seo/generate-pages.mjs'
  ]) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${file} syntax error:\n${result.stderr}`);
  }
});

test('institution SEO publication requires identity but not verification or optional sections', () => {
  assert.match(files.seoQuality, /Superseded institution record/);
  assert.match(files.seoQuality, /\['colleges', 'universities'\]\.includes\(type\)/);
  assert.match(files.seoGenerator, /all-available-public/);
  assert.match(files.seoGenerator, /publication-index\.json/);
  assert.match(files.seoGenerator, /requiredSections:\s*\['institution identity'\]/);
  assert.doesNotMatch(files.seoGenerator, /programme-verified-public-only/);
});

test('production artifact retains all basic identity pages', () => {
  assert.match(files.publicationFilter, /all-available-public/);
  assert.match(files.publicationFilter, /allAvailableInstitutionIdentitiesPublished:\s*true/);
  assert.match(files.publicationFilter, /incompleteIdentityPagesGenerated:\s*true/);
  assert.match(files.publicationFilter, /programmeVerifiedProfilesOnly:\s*false/);
  assert.doesNotMatch(files.publicationFilter, /filterCanonicalInstitutionPayloads|fs\.rm\(PHASE1_DIRECTORY/);
});

test('public browser data and national search no longer require a programme allowlist', () => {
  assert.match(files.institutionLoader, /all-available-public/);
  assert.match(files.institutionLoader, /!record\.supersededBy/);
  assert.doesNotMatch(files.institutionLoader, /publishedIds|publishedAisheCodes|programme-verified-public-only/);
  assert.match(files.searchWorker, /rows = allRows/);
  assert.doesNotMatch(files.searchWorker, /publicationIndexUrl|allowedCodes|rows = allRows\.filter/);
});

test('profile renderer uses publish-first copy and shows available programmes', () => {
  assert.match(files.generator, /Basic institution profile/);
  assert.match(files.generator, /Courses and programmes/);
  assert.match(files.generator, /information currently available in Scholyn/i);
  assert.match(files.generator, /Missing information/);
  assert.doesNotMatch(files.generator, /Official-source review checklist/);
});

test('protected quality and Firebase deployment build the Phase 1 artifact', () => {
  assert.match(files.quality, /npm run phase1:build/);
  assert.match(files.quality, /npm run phase1:validate/);
  assert.match(files.deployment, /npm run production:build/);
  assert.match(files.deployment, /FirebaseExtended\/action-hosting-deploy@v0/);
  assert.match(files.deployment, /SCHOLYN_PHASE1_EXPECTED_TOTAL: 71841/);
});

test('artifact validator requires every source identity to have a basic profile', () => {
  assert.match(files.sourceValidator, /Every AISHE identity must have exactly one website status/);
  assert.match(files.artifactValidator, /all-available-public/);
  assert.match(files.artifactValidator, /countedProfiles === EXPECTED_SOURCE_TOTAL/);
  assert.match(files.artifactValidator, /manualVerificationBlocksPublication/);
});
