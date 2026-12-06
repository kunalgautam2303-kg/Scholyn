#!/usr/bin/env node
import fs from 'node:fs/promises';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { loadCollections } from './scholyn-seo/data-loader.mjs';
import { qualityReport } from './scholyn-seo/content-quality.mjs';
import { comparisonContentIntegrityErrors } from './scholyn-seo/comparison-content-integrity.mjs';

const TARGET = Number(SEO_CONFIG.productionTargets.compare || 50);
const raw = JSON.parse(await fs.readFile('data/comparisons.json', 'utf8'));
const records = raw.comparisons || [];
const errors = [];

if (records.length !== TARGET) errors.push(`Expected exactly ${TARGET} comparisons; found ${records.length}`);

const slugs = new Set();
const pairs = new Set();
const counts = { career: 0, course: 0, exam: 0 };

for (const item of records) {
  if (slugs.has(item.slug)) errors.push(`Duplicate comparison slug: ${item.slug}`);
  slugs.add(item.slug);

  const left = item.pair?.left;
  const right = item.pair?.right;
  const pairKey = [left?.slug, right?.slug].filter(Boolean).sort().join('::');
  if (pairKey && pairs.has(pairKey)) errors.push(`Duplicate unordered comparison pair: ${pairKey}`);
  if (pairKey) pairs.add(pairKey);

  if (!(item.comparisonType in counts)) errors.push(`${item.slug}: invalid comparisonType ${item.comparisonType}`);
  else counts[item.comparisonType] += 1;

  const report = qualityReport('compare', item, SEO_CONFIG.collections.compare);
  for (const error of report.errors || []) errors.push(`${item.slug}: ${error}`);
  for (const error of comparisonContentIntegrityErrors(item)) errors.push(`${item.slug}: ${error}`);

  if (item.indexable !== true) errors.push(`${item.slug}: comparison must be indexable`);
  if (String(item.reviewStatus).toLowerCase() !== 'approved') errors.push(`${item.slug}: comparison must be approved`);
  if (!Array.isArray(item.faqs) || item.faqs.length < 6) errors.push(`${item.slug}: requires at least 6 FAQs`);
  if (!Array.isArray(item.comparisonTable) || item.comparisonTable.length < 8) errors.push(`${item.slug}: requires at least 8 comparison dimensions`);
  if (!item.sourceCoverage || !Object.values(item.sourceCoverage).every(value => Array.isArray(value) && value.length)) {
    errors.push(`${item.slug}: both options need explicit source coverage`);
  }
}

if (counts.career !== 20 || counts.course !== 15 || counts.exam !== 15) {
  errors.push(`Comparison distribution must be 20 career / 15 course / 15 exam; found ${JSON.stringify(counts)}`);
}

const collections = await loadCollections();
const compareRecords = collections.compare || [];
if (compareRecords.length !== TARGET) errors.push(`SEO loader must resolve exactly ${TARGET} comparisons; found ${compareRecords.length}`);

for (const item of compareRecords) {
  const left = item.pair?.left;
  const right = item.pair?.right;
  for (const side of [left, right]) {
    const sourceCollection = collections[side?.type] || [];
    if (!sourceCollection.some(record => record.slug === side?.slug)) {
      errors.push(`${item.slug}: source entity does not resolve: ${side?.type}:${side?.slug}`);
    }
  }
}

if (errors.length) {
  console.error(`Comparison Library validation failed with ${errors.length} error(s).`);
  errors.slice(0, 100).forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Comparison Library validation passed: ${records.length}/${TARGET} approved profiles (${counts.career} career, ${counts.course} course, ${counts.exam} exam).`);
