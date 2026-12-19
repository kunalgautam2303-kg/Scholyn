import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';

const policyPath = new URL('../data/national-institution-enrichment-policy.json', import.meta.url);
const detailsPath = new URL('../universities/details.html', import.meta.url);
const cleanupCssPath = new URL('../assets/css/university-profile-cleanup.css', import.meta.url);

test('institution enrichment is gated universities, then colleges, then standalone institutes', async () => {
  const policy = JSON.parse(await fs.readFile(policyPath, 'utf8'));
  const plan = policy.executionPlan;

  assert.equal(plan.mode, 'category-completion-gated');
  assert.equal(plan.currentCategory, 'standalone');
  assert.deepEqual(plan.categoryOrder, ['universities', 'colleges', 'standalone']);
  assert.deepEqual(plan.categoryCounts, {
    universities: 1420,
    colleges: 53615,
    standalone: 16806
  });
  assert.equal(plan.batchSize, 50);
  assert.equal(plan.categoryBatchCounts.universities, 29);
  assert.match(plan.completionGate, /every university identity before starting college enrichment/i);
  assert.match(plan.completionGate, /every college identity before starting standalone-institution enrichment/i);
  assert.equal(policy.completionCriteria.categoryCompletionOrderEnforced, true);
});

test('university detail page removes the separate evidence warning card', async () => {
  const [details, css] = await Promise.all([
    fs.readFile(detailsPath, 'utf8'),
    fs.readFile(cleanupCssPath, 'utf8')
  ]);

  assert.match(details, /location.replace.*location.search/);
  assert.doesNotMatch(details, /uni-detail-card/);
  assert.match(css, /\.uni-detail-hero \.uni-detail-card\s*\{[^}]*display:\s*none\s*!important;/s);
  assert.match(css, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
