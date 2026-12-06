#!/usr/bin/env node
import fs from 'node:fs/promises';

const manifestPath = 'data/registry/aishe/search-manifest.json';
const indexPath = 'data/registry/aishe/search-index.json';
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
const indexText = await fs.readFile(indexPath, 'utf8');
const index = JSON.parse(indexText);
const errors = [];
const warnings = [];
const schema = manifest.searchIndex?.schema || [];
const field = Object.fromEntries(schema.map((name, position) => [name, position]));
const requiredFields = ['aisheCode', 'name', 'state', 'district', 'categoryKey', 'institutionType', 'website', 'shard'];
const counts = { universities: 0, colleges: 0, standalone: 0 };
const codes = new Set();
const unsafeWebsites = [];
const invalidRows = [];

if (manifest.mode !== 'compact-registry-search') errors.push('Manifest mode must be compact-registry-search.');
if (manifest.source?.url !== 'https://dashboard.aishe.gov.in/hedirectory/') errors.push('AISHE official directory URL is missing or changed.');
if (!/Live AISHE-registered directory entries/.test(manifest.source?.semantics || '')) errors.push('Registry-only semantics are missing.');
if (manifest.publicationControls?.registryOnly !== true) errors.push('AISHE records must remain registry-only.');
if (manifest.publicationControls?.generateEntityPages !== true) errors.push('Every AISHE identity must receive a basic public profile.');
if (manifest.publicationControls?.includeInSitemaps !== true) errors.push('AISHE identity profiles must be included in institution sitemaps.');
if (manifest.performanceControls?.searchExecution !== 'Web Worker') errors.push('AISHE search must remain off the main browser thread.');
if (manifest.performanceControls?.blankQueryReturnsRecords !== false) errors.push('Blank AISHE queries must not return the full registry.');
if (Number(manifest.performanceControls?.maximumReturnedResults) > 100) errors.push('AISHE result cap must not exceed 100.');

for (const name of requiredFields) {
  if (!schema.includes(name)) errors.push(`Search index schema is missing ${name}.`);
}

if (!Array.isArray(index)) errors.push('AISHE search index must be an array.');
if (index.length !== manifest.searchIndex?.records) errors.push(`Search index count ${index.length} does not match manifest ${manifest.searchIndex?.records}.`);
if (index.length !== manifest.counts?.total) errors.push(`Search index count ${index.length} does not match total ${manifest.counts?.total}.`);

for (let position = 0; position < index.length; position += 1) {
  const row = index[position];
  if (!Array.isArray(row) || row.length < schema.length) {
    invalidRows.push(position + 1);
    continue;
  }

  const code = String(row[field.aisheCode] || '').trim().toUpperCase();
  const name = String(row[field.name] || '').trim();
  const category = String(row[field.categoryKey] || '').trim();
  const website = String(row[field.website] || '').trim();

  if (!/^[UCS]-\d+$/.test(code)) errors.push(`Invalid AISHE code at row ${position + 1}: ${code || '(missing)'}.`);
  if (codes.has(code)) errors.push(`Duplicate AISHE code: ${code}.`);
  codes.add(code);
  if (!name) errors.push(`Missing institution name for ${code || `row ${position + 1}`}.`);
  if (!Object.hasOwn(counts, category)) errors.push(`Invalid category ${category || '(missing)'} for ${code}.`);
  else counts[category] += 1;
  if (website && !/^https?:\/\//i.test(website)) unsafeWebsites.push(`${code}: ${website}`);
}

if (invalidRows.length) errors.push(`Invalid compact index rows: ${invalidRows.slice(0, 20).join(', ')}${invalidRows.length > 20 ? '…' : ''}.`);
if (unsafeWebsites.length) errors.push(`Unsafe website URLs: ${unsafeWebsites.slice(0, 20).join('; ')}${unsafeWebsites.length > 20 ? '…' : ''}.`);
for (const category of Object.keys(counts)) {
  if (counts[category] !== manifest.counts?.[category]) errors.push(`${category} count ${counts[category]} does not match manifest ${manifest.counts?.[category]}.`);
}
if (manifest.counts?.degreeLinked !== counts.universities + counts.colleges) errors.push('degreeLinked count is inconsistent.');
if (!Array.isArray(manifest.discrepancies) || manifest.discrepancies.length === 0) errors.push('Endpoint/snapshot discrepancies must be retained.');
if (Number(manifest.liveCountSummary?.colleges) === Number(manifest.counts?.colleges)) warnings.push('AISHE list/count discrepancy is no longer present; review whether the snapshot should be refreshed.');

const retrievedAt = Date.parse(manifest.source?.retrievedAt || '');
if (!Number.isFinite(retrievedAt)) errors.push('AISHE retrievedAt must be a valid date.');
else {
  const ageDays = Math.floor((Date.now() - retrievedAt) / 86400000);
  if (ageDays < -1) errors.push('AISHE retrievedAt is in the future.');
  if (ageDays > 365) warnings.push(`AISHE compact snapshot is ${ageDays} days old and should be refreshed.`);
}

const bytes = Buffer.byteLength(indexText);
if (bytes > 30 * 1024 * 1024) errors.push(`AISHE compact index is ${(bytes / 1024 / 1024).toFixed(1)} MB; maximum is 30 MB.`);

console.log(`AISHE compact registry: ${index.length.toLocaleString('en-IN')} unique entries; ${(bytes / 1024 / 1024).toFixed(1)} MB.`);
console.log(`Universities: ${counts.universities.toLocaleString('en-IN')}; colleges: ${counts.colleges.toLocaleString('en-IN')}; standalone: ${counts.standalone.toLocaleString('en-IN')}.`);
for (const warning of warnings) console.warn(`Warning: ${warning}`);

if (errors.length) {
  console.error('AISHE compact registry validation failed:');
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  process.exit(1);
}

console.log('AISHE compact registry validation passed.');
