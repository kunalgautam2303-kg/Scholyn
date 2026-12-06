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
  const htmlRule = firebase.hosting.headers.find(rule => rule.source === '**/*.html');
  const assetRule = firebase.hosting.headers.find(rule => rule.source === 'assets/**');
  assert.ok(rootRule, 'Expected the homepage to revalidate on every request.');
  assert.ok(htmlRule, 'Expected HTML responses to revalidate on every request.');
  assert.ok(assetRule, 'Expected a distinct asset cache policy.');

  const value = rule => rule.headers.find(header => header.key.toLowerCase() === 'cache-control')?.value;
  assert.equal(value(rootRule), 'public,max-age=0,must-revalidate');
  assert.equal(value(htmlRule), 'public,max-age=0,must-revalidate');
  assert.equal(value(assetRule), 'public,max-age=3600,stale-while-revalidate=86400');
});
