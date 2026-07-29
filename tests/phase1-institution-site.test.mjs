import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const files = {
  packageJson: JSON.parse(await fs.readFile('package.json', 'utf8')),
  policy: JSON.parse(await fs.readFile('data/phase1-institution-catalog-policy.json', 'utf8')),
  generator: await fs.readFile('scripts/build-phase1-institution-site.mjs', 'utf8'),
  sourceValidator: await fs.readFile('scripts/validate-phase1-institution-source.mjs', 'utf8'),
  artifactValidator: await fs.readFile('scripts/validate-phase1-institution-site.mjs', 'utf8'),
  searchUi: await fs.readFile('assets/js/aishe-registry-search.js', 'utf8'),
  directoryRuntime: await fs.readFile('assets/js/university-directory-runtime.js', 'utf8'),
  directoryIndex: await fs.readFile('universities/index.html', 'utf8'),
  directoryDetail: await fs.readFile('universities/details.html', 'utf8'),
  deployment: await fs.readFile('.github/workflows/deploy-phase1-pages.yml', 'utf8'),
  quality: await fs.readFile('.github/workflows/site-quality.yml', 'utf8')
};

test('Phase 1 policy preserves curated data above AISHE registry data', () => {
  assert.equal(files.policy.snapshotIdentityCount, 71841);
  assert.equal(files.policy.identityRules.curatedIdentityNeverOverwritten, true);
  assert.equal(files.policy.identityRules.emptyRegistryValuesNeverEraseCuratedValues, true);
  assert.equal(files.policy.identityRules.duplicateCanonicalPagesDisallowed, true);
  assert.equal(files.policy.publicationRules.aisheListedWebsiteIsCandidateOnly, true);
  assert.equal(files.policy.publicationRules.blockedOrInvalidWebsiteValuesAreNeverLinked, true);
  assert.equal(files.policy.deployment.generatedFilesCommittedToGit, false);
  assert.equal(files.policy.deployment.requiredEntityPageCount, 71841);
});

test('package scripts expose source, production and artifact validation', () => {
  const scripts = files.packageJson.scripts;
  assert.match(scripts['data:phase1:validate'], /validate-phase1-institution-source/);
  assert.match(scripts['phase1:build'], /build-phase1-institution-site/);
  assert.match(scripts['phase1:validate'], /validate-phase1-institution-site/);
  assert.match(scripts['production:build'], /phase1:build/);
  assert.match(scripts.build, /data:phase1:validate/);
  assert.match(scripts['data:aishe:queue'], /data:aishe:national-enrichment/);
  assert.match(scripts['data:aishe:national-enrichment'], /validate-national-institution-enrichment-index/);
});

test('Phase 1 scripts pass Node syntax validation', () => {
  for (const file of [
    'scripts/build-phase1-institution-site.mjs',
    'scripts/validate-phase1-institution-source.mjs',
    'scripts/validate-phase1-institution-site.mjs',
    'scripts/build-national-institution-enrichment-index.mjs',
    'scripts/validate-national-institution-enrichment-index.mjs'
  ]) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, `${file} syntax error:\n${result.stderr}`);
  }
});

test('generator enforces clean identity URLs, sorting, sitemap sharding and safe website handling', () => {
  assert.match(files.generator, /\/institutions\/\$\{categoryMeta\.segment\}\/\$\{code\.toLowerCase\(\)\}\//);
  assert.match(files.generator, /normalized institution name/i);
  assert.match(files.generator, /SITEMAP_LIMIT/);
  assert.match(files.generator, /\.filter\(item => item\.indexable\)/);
  assert.match(files.generator, /generatedIndexableEntityPages/);
  assert.match(files.generator, /renderDirectoryDocument\(\{ title, description, canonicalPath, body \}\)/);
  assert.match(files.generator, /candidate-single-host/);
  assert.match(files.generator, /blockedOrInvalidWebsitesLinked: false/);
  assert.match(files.generator, /unsupportedProgrammesAdmissionsFeesApprovalsRankingsPlacementsOutcomesPublished: false/);
  assert.doesNotMatch(files.generator, /placement percentage|average salary|guaranteed admission/i);
});

test('AISHE search links visible registry identities to clean profiles and suppresses exact curated duplicate cards', () => {
  assert.match(files.searchUi, /View registry profile/);
  assert.match(files.searchUi, /registryProfilePath/);
  assert.match(files.searchUi, /curatedKeys\.has\(identityKey\(item\.name, item\.state\)\)/);
  assert.match(files.searchUi, /suppressed to avoid duplicate cards/);
  assert.match(files.searchUi, /AISHE Registry-only identity/);
  assert.doesNotMatch(files.searchUi, /details\.html\?id=/);
});

test('College Library preserves the familiar UI while enforcing official-source claim boundaries', () => {
  assert.match(files.directoryIndex, /Find universities, colleges, courses and official admission links/);
  assert.match(files.directoryIndex, /Evidence-first results/);
  assert.match(files.directoryIndex, /institution-library\.css/);
  assert.match(files.directoryIndex, /university-directory-runtime\.js/);
  assert.match(files.directoryRuntime, /official-source-enriched/);
  assert.match(files.directoryRuntime, /officialWebsiteVerificationStatus === "verified"/);
  assert.match(files.directoryRuntime, /Official-source review pending/);
  assert.match(files.directoryRuntime, /shiksha\.com/);
  assert.match(files.directoryRuntime, /careers360\.com/);
  assert.match(files.directoryRuntime, /collegedunia\.com/);
  assert.match(files.directoryDetail, /Official Sources/);
  assert.match(files.directoryDetail, /Accreditation, Approvals & Rankings/);
  assert.match(files.directoryDetail, /Placement Information/);
  assert.match(files.directoryDetail, /Verification Coverage/);
});

test('protected quality and production deployment build the complete artifact', () => {
  assert.match(files.quality, /npm run phase1:build/);
  assert.match(files.quality, /npm run phase1:validate/);
  assert.match(files.deployment, /npm run production:build/);
  assert.match(files.deployment, /actions\/upload-pages-artifact@v3/);
  assert.match(files.deployment, /actions\/deploy-pages@v4/);
  assert.match(files.deployment, /SCHOLYN_PHASE1_EXPECTED_TOTAL: 71841/);
});

test('validators require all identities, pages and website statuses', () => {
  assert.match(files.sourceValidator, /website status/i);
  assert.match(files.sourceValidator, /Every AISHE identity must have exactly one website status/);
  assert.match(files.artifactValidator, /generatedEntityPages/);
  assert.match(files.artifactValidator, /assertFilesExist/);
  assert.match(files.artifactValidator, /Entity sitemaps must contain only indexable self-canonical identity pages/);
  assert.match(files.artifactValidator, /Generated directory hub must be self-canonical/);
  assert.match(files.artifactValidator, /Noindex identity alias must remain outside sitemaps/);
  assert.match(files.artifactValidator, /Nationwide enrichment ledger must cover every AISHE identity/);
  assert.match(files.artifactValidator, /preserve the existing UI design/);
});
