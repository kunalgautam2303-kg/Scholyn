import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { SEO_CONFIG } from '../../../scripts/scholyn-seo/config.mjs';
import { qualityReport } from '../../../scripts/scholyn-seo/content-quality.mjs';
import { loadCollections } from '../../../scripts/scholyn-seo/data-loader.mjs';
import { applyInternalLinkGraph, buildInternalLinkGraph } from '../../../scripts/scholyn-seo/internal-links.mjs';
import { renderEntityPage } from '../../../scripts/scholyn-seo/renderers.mjs';
import { absoluteUrl, lastmod, publicPathFor } from '../../../scripts/scholyn-seo/utils.mjs';

test('clean entity URLs never use query strings', () => {
  const value = publicPathFor('/questions', 'What should I check?');
  assert.equal(value, '/questions/what-should-i-check/');
  assert.equal(value.includes('?'), false);
});

test('asset URLs do not receive a trailing slash', () => {
  assert.equal(absoluteUrl('https://scholyn.in', '/assets/images/logo.png'), 'https://scholyn.in/assets/images/logo.png');
  assert.equal(absoluteUrl('https://scholyn.in', '/questions/example/'), 'https://scholyn.in/questions/example/');
});

test('SEO lastmod uses verified dates and never fabricates today for unknown records', () => {
  assert.equal(lastmod({ lastVerifiedAt: '2026-07-10T08:30:00.000Z' }), '2026-07-10');
  assert.equal(lastmod({ lastReviewedAt: '2026-07-09' }), '2026-07-09');
  assert.equal(lastmod({}), '');
  assert.equal(lastmod({ updatedAt: 'not-a-date' }), '');
});

test('thin unreviewed records are blocked instead of downgraded to warnings', () => {
  const report = qualityReport('careers', {
    id: 'thin-example',
    name: 'Thin Example',
    overview: 'Too short.'
  }, SEO_CONFIG.collections.careers);
  assert.equal(report.publishable, false);
  assert.ok(report.errors.some((error) => error.includes('Content is thin')));
  assert.ok(report.errors.some((error) => error.includes('reviewStatus')));
  assert.ok(report.errors.some((error) => error.includes('official source')));
});

test('approved question satisfies the direct-answer and freshness gate', async () => {
  const collections = await loadCollections();
  const question = collections.questions.find((item) => item.slug === 'what-to-check-before-college-admission');
  assert.ok(question);
  const report = qualityReport('questions', question, SEO_CONFIG.collections.questions);
  assert.equal(report.publishable, true, report.errors.join('; '));
});

test('internal link graph only contains publishable records supplied to it', async () => {
  const collections = await loadCollections();
  const approvedQuestion = collections.questions.filter((item) => item.slug === 'what-to-check-before-college-admission');
  const publishable = { ...Object.fromEntries(Object.keys(SEO_CONFIG.collections).map((type) => [type, []])), questions: approvedQuestion };
  const linked = applyInternalLinkGraph(publishable, buildInternalLinkGraph(publishable));
  assert.equal(linked.questions.length, 1);
  assert.deepEqual(linked.questions[0]._relatedLinks, []);
});

test('question pages use qualifying editorial schema and visible review dates', async () => {
  const collections = await loadCollections();
  const question = collections.questions.find((item) => item.slug === 'what-to-check-before-college-admission');
  const published = { ...Object.fromEntries(Object.keys(SEO_CONFIG.collections).map((type) => [type, []])), questions: [question] };
  const html = renderEntityPage('questions', question, published);
  assert.match(html, /"BreadcrumbList"/);
  assert.match(html, /"WebSite"/);
  assert.match(html, /"Article"/);
  assert.match(html, /Last reviewed:/);
  assert.match(html, /data-discovery-cta="account-creation"/);
  assert.match(html, /utm_campaign=account-creation/);
  assert.match(html, /<link rel="canonical" href="https:\/\/scholyn\.in\/questions\/what-to-check-before-college-admission\/">/);
});

test('Firestore rules require custom admin claims and immutable self-service roles', async () => {
  const rules = await fs.readFile('firestore.rules', 'utf8');
  assert.match(rules, /request\.auth\.token\.admin == true/);
  assert.match(rules, /request\.resource\.data\.role == resource\.data\.role/);
  assert.doesNotMatch(rules, /match \/dashboardStores[\s\S]*allow read, write: if signedIn\(\)/);
});

test('OpenAI search and training crawler policies are independent', async () => {
  const robots = await fs.readFile('robots.txt', 'utf8');
  assert.match(robots, /User-agent: OAI-SearchBot[\s\S]*?Allow: \//);
  assert.match(robots, /User-agent: GPTBot\s+Disallow: \//);
});

test('production authorization does not trust a browser-only session fallback', async () => {
  const gate = await fs.readFile('assets/js/auth-gate.js', 'utf8');
  const guard = await fs.readFile('assets/js/auth-guard.js', 'utf8');
  assert.match(gate, /if \(!isLocalDevelopment\(\)\) return null/);
  assert.match(guard, /if \(!\["localhost", "127\.0\.0\.1", "::1"\]\.includes\(window\.location\.hostname\)\) return null/);
});
