import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const mobileCss = await fs.readFile('assets/css/mobile-compact.css', 'utf8');
const firebase = JSON.parse(await fs.readFile('firebase.json', 'utf8'));

const normalizedMobileCss = mobileCss.replace(/\r\n/g, '\n');
const mobileBlock = normalizedMobileCss.match(/@media \(max-width: 640px\) \{([\s\S]*?)\n\}\n\n@media \(max-width: 380px\)/)?.[1] ?? '';

test('mobile layout keeps key desktop information visible', () => {
  for (const selector of [
    '.hero-panel',
    '.breadcrumb-section',
    '.career-hero-card',
    '.career-meta',
    '.uni-logo small',
    '.uni-links',
    '.uni-stats-band'
  ]) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = mobileBlock.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? '';
    assert.ok(rule, `Expected a mobile rule for ${selector}`);
    assert.doesNotMatch(rule, /display:\s*none/i, `${selector} must remain visible on mobile`);
  }
});

test('mobile summaries are not line-clamped away', () => {
  for (const selector of ['.quick-card p', '.uni-card-description']) {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rule = mobileBlock.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? '';
    assert.match(rule, /-webkit-line-clamp:\s*unset/i);
    assert.match(rule, /overflow:\s*visible/i);
  }
});

test('Firebase revalidates HTML while allowing short-lived asset caching', () => {
  const rootRule = firebase.hosting.headers.find(rule => rule.source === '/');
  const cleanRouteRule = firebase.hosting.headers.find(rule => rule.regex === '^/(?:[^./]+/)*$');
  const htmlRule = firebase.hosting.headers.find(rule => rule.source === '**/*.html');
  const manifestRule = firebase.hosting.headers.find(rule => rule.source === '/deployment-manifest.json');
  const assetRule = firebase.hosting.headers.find(rule => rule.source === 'assets/**');
  assert.ok(rootRule, 'Expected the homepage to have a distinct short-lived cache policy.');
  assert.ok(cleanRouteRule, 'Expected clean directory routes to have a distinct short-lived cache policy.');
  assert.ok(htmlRule, 'Expected HTML responses to have a distinct short-lived cache policy.');
  assert.ok(manifestRule, 'Expected deployment manifest to remain uncached.');
  assert.ok(assetRule, 'Expected a distinct asset cache policy.');

  const value = rule => rule.headers.find(header => header.key.toLowerCase() === 'cache-control')?.value;
  assert.equal(value(rootRule), 'public,max-age=600,stale-while-revalidate=86400');
  assert.equal(value(cleanRouteRule), 'public,max-age=600,stale-while-revalidate=86400');
  assert.equal(value(htmlRule), 'public,max-age=600,stale-while-revalidate=86400');
  assert.equal(value(manifestRule), 'no-store,max-age=0');
  assert.equal(value(assetRule), 'public,max-age=86400,stale-while-revalidate=604800');
});
