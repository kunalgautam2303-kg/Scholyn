import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('Phase 3 removes empty sitemap categories and enforces one canonical sitemap owner', async () => {
  const wrapper = await read('scripts/scholyn-seo/generate-sitemaps.mjs');
  const core = await read('scripts/scholyn-seo/generate-sitemaps-core.mjs');
  const courseSitemap = await read('sitemap-courses.xml');

  assert.match(wrapper, /build-study-area-directory\.mjs/);
  assert.match(wrapper, /validate-study-area-directory\.mjs/);
  assert.match(wrapper, /generate-sitemaps-core\.mjs/);
  assert.match(core, /dedupeCanonicalPages/);
  assert.match(core, /Canonical URL belongs to more than one sitemap entity/);
  assert.match(core, /if \(!typePages\.length\)/);
  assert.match(core, /removeIfExists/);
  assert.match(core, /sitemap-careers|careers/);
  assert.match(core, /studyAreaPages/);

  const courseLocs = [...courseSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  const held = (await read('docs/course-review-queue.csv')).trim().split(/\r?\n/).slice(1).map(row=>row.split(',')[0]);
  assert.equal(courseLocs.length + held.length, 230, 'Every course must be either listed or queued for freshness review.');
  for (const id of held) assert.ok(!courseLocs.includes('https://scholyn.in/courses/'+id+'/'));
  assert.equal(courseLocs.filter(url => url === 'https://scholyn.in/courses/').length, 1);
  assert.equal(courseLocs.filter(url => url === 'https://scholyn.in/courses/barch/').length, held.includes('barch') ? 0 : 1);
});

test('Phase 3 health gate validates sitemap, canonical, structured data, performance, repository and freshness', async () => {
  const source = await read('scripts/validate-phase3-seo-health.mjs');
  for (const token of [
    'auditSitemaps',
    'auditCanonicalAndStructuredData',
    'auditPerformance',
    'auditRepositoryHealth',
    'auditFreshness',
    'MAX_SINGLE_LOCAL_JS_BYTES',
    'MAX_CORE_PAGE_LOCAL_JS_BYTES',
    'git',
    'ls-files',
    'phase3-health.json',
    'courses/index.html',
    'courses/barch/index.html',
    'Course sitemap must contain the Course Library hub plus every approved Course page'
  ]) assert.match(source, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.ok(source.includes('application\\/ld\\+json'), 'Expected JSON-LD script parsing in the Phase 3 validator.');
  assert.match(source, /exactly one managed sitemap/i);
  assert.match(source, /Canonical mismatch/);
  assert.match(source, /Invalid JSON-LD/);
});

test('Phase 3 health gate is part of canonical validation and remains separate from generation', async () => {
  const pkg = JSON.parse(await read('package.json'));

  assert.equal(
    pkg.scripts['seo:phase3-health'],
    'node scripts/validate-phase3-seo-health.mjs'
  );

  assert.doesNotMatch(
    pkg.scripts.generate,
    /seo:phase3-health/,
    'Phase 3 health validation must remain separate from canonical generation.'
  );

  assert.match(
    pkg.scripts['seo:validate'],
    /seo:phase3-health/
  );
});

test('Firebase hosting uses differentiated cache classes and security headers', async () => {
  const firebase = JSON.parse(await read('firebase.json'));
  const headers = firebase.hosting.headers;
  const flat = JSON.stringify(headers);
  for (const token of [
    'X-Content-Type-Options',
    'nosniff',
    'Referrer-Policy',
    'strict-origin-when-cross-origin',
    'X-Frame-Options',
    'SAMEORIGIN',
    'Permissions-Policy',
    'Strict-Transport-Security',
    'public,max-age=600,stale-while-revalidate=86400',
    'public,max-age=86400,stale-while-revalidate=604800',
    'public,max-age=31536000,immutable',
    'no-store,max-age=0'
  ]) assert.match(flat, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const cleanRouteRule = headers.find(rule => rule.regex === '^/(?:[^./]+/)*$');
  assert.ok(cleanRouteRule, 'Directory-index routes must have an explicit Firebase cache rule because header matching uses the initial request URL.');
  assert.equal(
    cleanRouteRule.headers.find(header => header.key === 'Cache-Control')?.value,
    'public,max-age=600,stale-while-revalidate=86400'
  );
});

test('production release verifies Course Library before and after Firebase deployment', async () => {
  const workflow = await read('scripts/deploy-production-local.mjs');
  for (const token of [
    '_site/courses/index.html',
    '_site/courses/engineering/index.html',
    '_site/courses/bca/index.html',
    'https://scholyn.in',
    '/courses/',
    '/courses/engineering/',
    '/courses/bca/',
    'Start with your question.'
  ]) assert.match(workflow, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('post-deploy Phase 3 workflow checks exact release headers and Course Library on the public edge', async () => {
  const [localDeploy, wrapper, firebase] = await Promise.all([
    read('scripts/deploy-production-local.mjs'),
    read('scripts/deploy-production-windows.ps1'),
    read('firebase.json')
  ]);
  assert.match(wrapper, /SCHOLYN_DEPLOY_EXPECTED_SHA/);
  assert.match(wrapper, /scholyn-deploy-last\.log/);
  assert.match(localDeploy, /deployment-manifest\.json/);
  assert.match(localDeploy, /verifyLive/);
  assert.match(localDeploy, /'deploy', '--only', 'hosting'/);
  assert.doesNotMatch(localDeploy, /'deploy'[^\n]*firestore/);
  assert.match(localDeploy, /FIREBASE_VERSION\s*=\s*'14\.15\.2'/);
  assert.match(localDeploy, /firebase-tools@\$\{FIREBASE_VERSION\}/);
  assert.match(localDeploy, /\/courses\/engineering\//);
  assert.match(firebase, /X-Content-Type-Options/i);
  assert.match(firebase, /Referrer-Policy/i);
  assert.match(firebase, /Permissions-Policy/i);
  assert.match(firebase, /Strict-Transport-Security/i);
  assert.match(firebase, /Cache-Control/i);
});

test('Phase 3 report remains local QA evidence while bulky generated artifacts stay ignored', async () => {
  const ignore = await read('.gitignore');
  assert.match(ignore, /^\.seo\/$/m);
  assert.match(ignore, /^coverage\/$/m);
  assert.match(ignore, /^artifacts\/$/m);
  assert.match(ignore, /^reports\/generated\/$/m);
});
