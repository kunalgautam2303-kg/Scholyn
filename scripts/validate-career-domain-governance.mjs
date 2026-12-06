#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const careers = JSON.parse(fs.readFileSync(path.join(dataDir, 'careers.json'), 'utf8'));
const governance = JSON.parse(fs.readFileSync(path.join(dataDir, 'career-domain-governance.json'), 'utf8'));
const active = new Set((careers.domains || []).map((domain) => String(domain.id || '').trim()).filter(Boolean));
const specialDetailFiles = new Set(['career-details.json', 'exam-details.json']);
const detailDatasets = fs.readdirSync(dataDir)
  .filter((name) => name.endsWith('-details.json') && !specialDetailFiles.has(name))
  .map((name) => name.replace(/-details\.json$/, ''))
  .sort();

const errors = [];
const classified = new Set();
const aliasDatasets = new Set();
const plannedDatasets = new Set();
const promotedDatasets = new Set();

for (const item of governance.legacyAliases || []) {
  const dataset = String(item.dataset || '').trim();
  if (!dataset) {
    errors.push('Legacy alias entry is missing dataset.');
    continue;
  }
  if (classified.has(dataset)) errors.push(`Duplicate governance classification: ${dataset}`);
  classified.add(dataset);
  aliasDatasets.add(dataset);
  if (active.has(dataset)) errors.push(`Legacy alias must not also be an active canonical domain: ${dataset}`);
  const targets = Array.isArray(item.canonicalDomains) ? item.canonicalDomains.filter(Boolean) : [];
  if (!targets.length) errors.push(`Legacy alias ${dataset} has no canonicalDomains.`);
  for (const target of targets) if (!active.has(target)) errors.push(`Legacy alias ${dataset} points to non-active canonical domain ${target}.`);
}

for (const item of governance.plannedDomains || []) {
  const dataset = String(item.dataset || '').trim();
  if (!dataset) {
    errors.push('Planned-domain entry is missing dataset.');
    continue;
  }
  if (classified.has(dataset)) errors.push(`Duplicate governance classification: ${dataset}`);
  classified.add(dataset);
  plannedDatasets.add(dataset);
  if (active.has(dataset)) errors.push(`Planned domain is already active but still classified as withheld: ${dataset}`);
  if (item.publicationStatus !== 'withheld-pending-editorial-review') {
    errors.push(`Planned domain ${dataset} must remain withheld-pending-editorial-review until promotion.`);
  }
}

for (const item of governance.promotedDomains || []) {
  const dataset = String(item.dataset || '').trim();
  if (!dataset) {
    errors.push('Promoted-domain entry is missing dataset.');
    continue;
  }
  if (classified.has(dataset)) errors.push(`Duplicate governance classification: ${dataset}`);
  classified.add(dataset);
  promotedDatasets.add(dataset);
  if (!active.has(dataset)) errors.push(`Promoted domain must be active in careers.json: ${dataset}`);
  if (item.publicationStatus !== 'active-source-backed-v2') {
    errors.push(`Promoted domain ${dataset} must use active-source-backed-v2 publicationStatus.`);
  }
}

for (const dataset of detailDatasets) {
  if (!active.has(dataset) && !classified.has(dataset)) {
    errors.push(`Unclassified career detail dataset: ${dataset}-details.json`);
  }
}

for (const dataset of classified) {
  if (!detailDatasets.includes(dataset)) errors.push(`Governance entry has no matching detail dataset: ${dataset}-details.json`);
}

for (const domain of active) {
  const listPath = path.join(dataDir, `${domain}.json`);
  const detailsPath = path.join(dataDir, `${domain}-details.json`);
  if (!fs.existsSync(listPath)) errors.push(`Active domain is missing list file: ${domain}.json`);
  if (!fs.existsSync(detailsPath)) errors.push(`Active domain is missing detail file: ${domain}-details.json`);
}

if (errors.length) {
  console.error(`Career domain governance validation failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Career domain governance passed: ${active.size} active canonical domains, ${aliasDatasets.size} legacy aliases, ${promotedDatasets.size} promoted domains, ${plannedDatasets.size} withheld planned domains, ${detailDatasets.length} classified detail datasets.`);
