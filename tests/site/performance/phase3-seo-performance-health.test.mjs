import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');

test('Phase 3 removes empty sitemap categories and enforces one canonical sitemap owner', async () => {
  const source = await read('scripts/scholyn-seo/generate-sitemaps.mjs');
  const courseSitemap = await read('sitemap-courses.xml');
  assert.match(source, /dedupeCanonicalPages/);
  assert.match(source, /Canonical URL belongs to more than one sitemap entity/);
  assert.match(source, /do not advertise empty or misleading sitemap categories/i);
  assert.match(source, /if \(!typePages\.length\)/);
  assert.match(source, /removeIfExists/);
  assert.match(source, /sitemap-careers|careers/);
  const courseLocs = [...courseSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(courseLocs.length, 201, 'Course sitemap must contain 200 approved Course V2 pages plus the Course Library hub.');
  assert.equal(courseLocs.filter(url => url === 'https://scholyn.in/courses/').length, 1);
  assert.equal(courseLocs.filter(url => url === 'https://scholyn.in/courses/barch/').length, 1);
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
    'public,max-age=0,must-revalidate',
    'public,max-age=300,stale-while-revalidate=3600',
    'public,max-age=3600,stale-while-revalidate=86400',
    'public,max-age=31536000,immutable',
    'no-store,max-age=0'
  ]) assert.match(flat, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const cleanRouteRule = headers.find(rule => rule.regex === '^/(?:[^./]+/)*$');
  assert.ok(cleanRouteRule, 'Directory-index routes must have an explicit Firebase cache rule because header matching uses the initial request URL.');
  assert.equal(
    cleanRouteRule.headers.find(header => header.key === 'Cache-Control')?.value,
    'public,max-age=0,must-revalidate'
  );
});

test('production release verifies Course Library before and after Firebase deployment', async () => {
  const workflow = await read('.github/workflows/firebase-production.yml');
  for (const token of [
    '_site/courses/index.html',
    '_site/courses/barch/index.html',
    '_site/sitemap-courses.xml',
    'https://scholyn.in/courses/',
    'https://scholyn.in/courses/barch/',
    'sitemap-courses.xml',
    'Bachelor of Architecture (B.Arch)'
  ]) assert.match(workflow, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('post-deploy Phase 3 workflow checks exact release headers and Course Library on the public edge', async () => {
  const workflow = await read('.github/workflows/post-deploy-smoke.yml');
  assert.match(workflow, /workflow_run/);
  assert.match(workflow, /Deploy Scholyn to Firebase Hosting/);
  assert.match(workflow, /EXPECTED_SHA/);
  assert.match(workflow, /deployment-manifest\.json/);
  assert.match(workflow, /courses\/barch/);
  assert.match(workflow, /sitemap-courses\.xml/);
  assert.match(workflow, /Bachelor of Architecture \(B\.Arch\)/);
  assert.match(workflow, /x-content-type-options/i);
  assert.match(workflow, /referrer-policy/i);
  assert.match(workflow, /permissions-policy/i);
  assert.match(workflow, /strict-transport-security/i);
  assert.match(workflow, /cache-control/i);
});

test('Phase 3 report remains local QA evidence while bulky generated artifacts stay ignored', async () => {
  const ignore = await read('.gitignore');
  assert.match(ignore, /^\.seo\/$/m);
  assert.match(ignore, /^coverage\/$/m);
  assert.match(ignore, /^artifacts\/$/m);
  assert.match(ignore, /^reports\/generated\/$/m);
});
