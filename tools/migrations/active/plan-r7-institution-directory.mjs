#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { walkFiles } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { loadInstitutionDirectory } from '../../../src/lib/data-loading/institutions/index.mjs';

const root = path.resolve(process.env.SCHOLYN_R7_ROOT || fromRoot());
const shardSize = Number.parseInt(process.env.SCHOLYN_R7_DIRECTORY_SHARD_SIZE || '500', 10);
const writeMode = process.argv.includes('--write');
const preferredMaxBytes = 750 * 1024;
const hardMaxBytes = 1024 * 1024;
const reportPath = fromMigrationRoot('.artifacts', 'validation', 'r7-institution-directory-plan.json');
const writeReportPath = fromMigrationRoot('.artifacts', 'validation', 'r7-institution-directory-write.json');
const errors = [];
const warnings = [];

if (!Number.isInteger(shardSize) || shardSize < 300 || shardSize > 500) {
  errors.push(`R7 directory shard size must be between 300 and 500 records; received ${shardSize}.`);
}

const existingTargetJsonFiles = await collectExistingTargetJsonFiles();
const targetShardState = await inspectTargetShardState(existingTargetJsonFiles);
if (existingTargetJsonFiles.length) {
  warnings.push(`Target content directory already contains ${existingTargetJsonFiles.length} JSON shard(s).`);
}
if (targetShardState.errors.length) errors.push(...targetShardState.errors);
if (writeMode && existingTargetJsonFiles.length) {
  errors.push('R7 --write refused to run because content/institutions/directory already contains JSON files.');
}

const targetSource = existingTargetJsonFiles.length ? 'content' : 'legacy';
const directory = await loadInstitutionDirectory({ root, source: targetSource });
const legacyDirectory = await loadInstitutionDirectory({ root, source: 'legacy' });
const publicationIndex = await readJson(fromMigrationRoot('data', 'generated', 'institutions', 'publication-index.json'), {});
const publicationRecords = Array.isArray(publicationIndex.records) ? publicationIndex.records : [];
const publicationById = new Map(publicationRecords.map(record => [record.id, record]));
const activePlan = planDirectoryRecords(directory.records, publicationById);
const legacyPlan = planDirectoryRecords(legacyDirectory.records, publicationById);
const rawRecords = activePlan.rawRecords;
const rawDuplicateSlugDetails = activePlan.rawDuplicateSlugDetails;
const rawDuplicateSlugs = activePlan.rawDuplicateSlugs;
const slugPlan = activePlan.slugPlan;
const records = activePlan.records;
const parityState = comparePlannedRecords(records, legacyPlan.records, Boolean(existingTargetJsonFiles.length));
const duplicateIds = collectDuplicates(records.map(record => record.id));
const duplicateSlugs = collectDuplicates(records.map(record => record.slug));
const requiredFieldErrors = validateRequiredFields(records);
errors.push(...requiredFieldErrors);

if (existingTargetJsonFiles.length && !records.length) {
  errors.push('Target content directory JSON files did not load any institution records.');
}
if (targetShardState.fileCount && targetShardState.recordCount !== records.length) {
  errors.push(`Target content shard record count ${targetShardState.recordCount} does not match loaded content record count ${records.length}.`);
}
if (duplicateIds.length) errors.push(`Institution directory has duplicate ids: ${duplicateIds.slice(0, 20).join(', ')}`);
if (duplicateSlugs.length) errors.push(`Planned institution directory still has duplicate slugs: ${duplicateSlugs.slice(0, 20).join(', ')}`);
if (slugPlan.protectedPublicationSlugMismatches.length) {
  errors.push(`${slugPlan.protectedPublicationSlugMismatches.length} published institution slug(s) would change in the R7 directory plan.`);
}
if (parityState.required && !parityState.matches) {
  errors.push('Target content institution directory does not match the legacy canonical directory plan.');
}
if (rawDuplicateSlugs.length) {
  warnings.push(`${rawDuplicateSlugs.length} raw duplicate slug group(s) were disambiguated in the dry-run plan.`);
}

const plannedShards = [];
for (let index = 0; index < records.length; index += shardSize) {
  const shardRecords = records.slice(index, index + shardSize);
  const fileName = `part-${String(plannedShards.length + 1).padStart(3, '0')}.json`;
  const document = {
    schemaVersion: 1,
    records: shardRecords
  };
  const content = `${JSON.stringify(document, null, 2)}\n`;
  const bytes = Buffer.byteLength(content, 'utf8');
  plannedShards.push({
    document,
    metadata: {
      file: `content/institutions/directory/${fileName}`,
      records: shardRecords.length,
      bytes,
      sha256: createHash('sha256').update(content).digest('hex'),
      firstId: shardRecords[0]?.id || '',
      lastId: shardRecords.at(-1)?.id || ''
    }
  });
}
const shards = plannedShards.map(shard => shard.metadata);

const oversizedWarningShards = shards.filter(shard => shard.bytes > preferredMaxBytes);
const oversizedErrorShards = shards.filter(shard => shard.bytes > hardMaxBytes);
if (oversizedWarningShards.length) {
  warnings.push(`${oversizedWarningShards.length} planned shard(s) exceed the preferred 750 KB limit.`);
}
if (oversizedErrorShards.length) {
  errors.push(`${oversizedErrorShards.length} planned shard(s) exceed the hard 1 MB editable JSON limit.`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R7 institution directory dry-run plan',
  mode: writeMode ? 'write' : 'dry-run',
  writeRequested: writeMode,
  writeCompleted: false,
  writeGuard: 'Default mode is dry-run. Write mode is explicit and refuses to run when content/institutions/directory already contains JSON files.',
  policy: 'This guard plans content/institutions/directory shards from the current institution loader without changing production page generation.',
  root: relativeToDefaultRoot(root),
  sourceLayer: directory.sourceLayer,
  sourceFiles: directory.sourceFiles,
  legacySourceLayer: legacyDirectory.sourceLayer,
  legacySourceFiles: legacyDirectory.sourceFiles,
  targetDirectory: 'content/institutions/directory',
  existingTargetJsonFiles,
  targetShardState,
  recordCount: records.length,
  legacyRecordCount: legacyPlan.records.length,
  parityState,
  shardSize,
  shardCount: shards.length,
  shardByteSummary: summarizeShardBytes(shards),
  preferredMaxBytes,
  hardMaxBytes,
  duplicateIdCount: duplicateIds.length,
  rawDuplicateSlugCount: rawDuplicateSlugs.length,
  rawDuplicateSlugRecordCount: rawDuplicateSlugDetails.reduce((sum, item) => sum + item.count, 0),
  rawDuplicateSlugSample: rawDuplicateSlugDetails.slice(0, 50),
  plannedDuplicateSlugCount: duplicateSlugs.length,
  plannedDuplicateSlugSample: duplicateSlugs.slice(0, 50),
  slugDisambiguationCount: slugPlan.changedRecords.length,
  slugDisambiguationSample: slugPlan.changedRecords.slice(0, 50),
  protectedPublicationSlugCount: publicationRecords.length,
  protectedPublicationSlugMismatchCount: slugPlan.protectedPublicationSlugMismatches.length,
  protectedPublicationSlugMismatches: slugPlan.protectedPublicationSlugMismatches.slice(0, 50),
  oversizedWarningShards: oversizedWarningShards.slice(0, 50),
  oversizedErrorShards,
  shards,
  sampleShards: [
    ...shards.slice(0, 3),
    ...shards.slice(Math.max(3, shards.length - 3))
  ],
  errors,
  warnings
};

await writeJson(reportPath, report);

if (errors.length) {
  error(`R7 institution directory ${writeMode ? 'write' : 'dry-run'} failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

if (writeMode) {
  const writtenFiles = await writePlannedShards(plannedShards);
  report.writeCompleted = true;
  report.writtenFileCount = writtenFiles.length;
  report.writtenFiles = writtenFiles;
  await writeJson(reportPath, report);
  await writeJson(writeReportPath, report);
}

info(`R7 institution directory ${writeMode ? 'write' : 'dry-run'} plan passed.`);
info(`Records: ${records.length}; planned shards: ${shards.length}; shard size: ${shardSize}.`);
info(`Max shard bytes: ${report.shardByteSummary.max}; raw duplicate slug groups disambiguated: ${rawDuplicateSlugs.length}; planned duplicates: ${duplicateSlugs.length}.`);
if (writeMode) info(`Wrote ${report.writtenFileCount} shard file(s) under content/institutions/directory/.`);
info('Report: .artifacts/validation/r7-institution-directory-plan.json');

function planDirectoryRecords(sourceRecords, publicationById) {
  const rawRecords = sourceRecords.map(normalizeDirectoryRecord);
  const rawDuplicateSlugDetails = collectDuplicateDetails(rawRecords.map(record => record.slug));
  const rawDuplicateSlugs = rawDuplicateSlugDetails.map(item => item.value);
  const slugPlan = disambiguateDirectorySlugs(rawRecords, publicationById);

  return {
    rawRecords,
    rawDuplicateSlugDetails,
    rawDuplicateSlugs,
    slugPlan,
    records: slugPlan.records
  };
}

function normalizeDirectoryRecord(record) {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    type: record.type,
    ...(record.city ? { city: record.city } : {}),
    state: record.state,
    ...(record.ownership ? { ownership: record.ownership } : {}),
    ...(record.streams?.length ? { streams: record.streams } : {}),
    ...(record.shortDescription ? { shortDescription: record.shortDescription } : {}),
    ...(record.officialWebsite ? { officialWebsite: record.officialWebsite } : {}),
    detailStatus: record.detailStatus
  };
}

function comparePlannedRecords(activeRecords, legacyRecords, required) {
  const activeById = new Map(activeRecords.map(record => [record.id, record]));
  const legacyById = new Map(legacyRecords.map(record => [record.id, record]));
  const missingFromActive = [];
  const extraInActive = [];
  const mismatchedRecords = [];

  for (const legacyRecord of legacyRecords) {
    const activeRecord = activeById.get(legacyRecord.id);
    if (!activeRecord) {
      missingFromActive.push(legacyRecord.id);
      continue;
    }
    if (canonicalJson(activeRecord) !== canonicalJson(legacyRecord)) {
      mismatchedRecords.push({
        id: legacyRecord.id,
        activeSlug: activeRecord.slug,
        legacySlug: legacyRecord.slug
      });
    }
  }

  for (const activeRecord of activeRecords) {
    if (!legacyById.has(activeRecord.id)) extraInActive.push(activeRecord.id);
  }

  const matches = !missingFromActive.length && !extraInActive.length && !mismatchedRecords.length;

  return {
    required,
    matches,
    activeRecordCount: activeRecords.length,
    legacyRecordCount: legacyRecords.length,
    activeHash: hashRecords(activeRecords),
    legacyHash: hashRecords(legacyRecords),
    missingFromActiveCount: missingFromActive.length,
    extraInActiveCount: extraInActive.length,
    mismatchedRecordCount: mismatchedRecords.length,
    missingFromActiveSample: missingFromActive.slice(0, 50),
    extraInActiveSample: extraInActive.slice(0, 50),
    mismatchedRecordSample: mismatchedRecords.slice(0, 50)
  };
}

function disambiguateDirectorySlugs(records, publicationById) {
  const groups = new Map();
  for (const record of records) {
    const group = groups.get(record.slug) || [];
    group.push(record);
    groups.set(record.slug, group);
  }

  const usedSlugs = new Set();
  const changedRecords = [];
  const protectedPublicationSlugMismatches = [];
  const output = [];

  for (const group of groups.values()) {
    const orderedGroup = [...group].sort(sortBySlugPriority(publicationById));
    for (const record of orderedGroup) {
      const publicationRecord = publicationById.get(record.id);
      const protectedSlug = publicationRecord?.slug || '';
      const nextRecord = { ...record };

      if (protectedSlug) {
        nextRecord.slug = protectedSlug;
      } else if (usedSlugs.has(nextRecord.slug)) {
        nextRecord.slug = uniqueSlug(nextRecord.slug, record.id, usedSlugs);
      }

      if (record.slug !== nextRecord.slug) {
        changedRecords.push({
          id: record.id,
          name: record.name,
          previousSlug: record.slug,
          plannedSlug: nextRecord.slug
        });
      }
      if (protectedSlug && protectedSlug !== nextRecord.slug) {
        protectedPublicationSlugMismatches.push({
          id: record.id,
          publicationSlug: protectedSlug,
          plannedSlug: nextRecord.slug
        });
      }

      usedSlugs.add(nextRecord.slug);
      output.push(nextRecord);
    }
  }

  output.sort(sortByName);
  changedRecords.sort((first, second) => first.previousSlug.localeCompare(second.previousSlug) || first.id.localeCompare(second.id));

  return {
    records: output,
    changedRecords,
    protectedPublicationSlugMismatches
  };
}

function validateRequiredFields(records) {
  const messages = [];
  for (const [index, record] of records.entries()) {
    for (const field of ['id', 'name', 'slug', 'type', 'state', 'detailStatus']) {
      if (record[field]) continue;
      messages.push(`Record ${index + 1} is missing required directory field: ${field}`);
      if (messages.length >= 50) return messages;
    }
  }
  return messages;
}

function collectDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (!value) continue;
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return Array.from(duplicates).sort();
}

function collectDuplicateDetails(values) {
  const counts = new Map();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([value, count]) => ({ value, count }))
    .sort((first, second) => first.value.localeCompare(second.value));
}

function uniqueSlug(baseSlug, id, usedSlugs) {
  const suffix = slugSuffix(id);
  let candidate = `${baseSlug}-${suffix}`;
  let counter = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${baseSlug}-${suffix}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function slugSuffix(value) {
  return String(value || 'record')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    || 'record';
}

function summarizeShardBytes(shards) {
  const bytes = shards.map(shard => shard.bytes).sort((first, second) => first - second);
  return {
    min: bytes[0] || 0,
    median: bytes[Math.floor(bytes.length / 2)] || 0,
    max: bytes.at(-1) || 0,
    average: Math.round(bytes.reduce((sum, value) => sum + value, 0) / Math.max(1, bytes.length))
  };
}

async function collectExistingTargetJsonFiles() {
  const files = await walkFiles(fromMigrationRoot('content', 'institutions', 'directory'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => filePath.endsWith('.json')
  });
  return files.map(relativeToMigrationRoot).sort();
}

async function inspectTargetShardState(files) {
  const errors = [];
  const warnings = [];
  const shards = [];
  let recordCount = 0;

  for (const [index, file] of files.entries()) {
    const expectedFile = `content/institutions/directory/part-${String(index + 1).padStart(3, '0')}.json`;
    if (file !== expectedFile) {
      errors.push(`Target directory shard is not contiguous or sorted at position ${index + 1}: expected ${expectedFile}, found ${file}.`);
    }

    const filePath = fromMigrationRoot(file);
    const document = await readJson(filePath, null);
    const bytes = await fileSize(filePath);
    const records = Array.isArray(document?.records) ? document.records : [];
    const shard = {
      file,
      present: Boolean(document),
      schemaVersion: document?.schemaVersion || null,
      records: records.length,
      bytes,
      firstId: records[0]?.id || '',
      lastId: records.at(-1)?.id || ''
    };
    shards.push(shard);
    recordCount += records.length;

    if (!document) {
      errors.push(`Target directory shard is missing or invalid JSON: ${file}`);
      continue;
    }
    if (document.schemaVersion !== 1) {
      errors.push(`Target directory shard must use schemaVersion 1: ${file}`);
    }
    if (!Array.isArray(document.records)) {
      errors.push(`Target directory shard records must be an array: ${file}`);
    }
    if (!records.length) {
      errors.push(`Target directory shard must not be empty: ${file}`);
    }
    if (records.length > 500) {
      errors.push(`Target directory shard exceeds 500 records: ${file}`);
    }
    if (bytes > preferredMaxBytes) {
      warnings.push(`Target directory shard exceeds preferred 750 KB limit: ${file}`);
    }
    if (bytes > hardMaxBytes) {
      errors.push(`Target directory shard exceeds hard 1 MB limit: ${file}`);
    }
  }

  return {
    fileCount: files.length,
    recordCount,
    expectedFileCount: files.length ? Number(path.basename(files.at(-1), '.json').replace('part-', '')) : 0,
    recordSummary: summarizeNumbers(shards.map(shard => shard.records)),
    byteSummary: summarizeNumbers(shards.map(shard => shard.bytes)),
    sampleShards: [
      ...shards.slice(0, 3),
      ...shards.slice(Math.max(3, shards.length - 3))
    ],
    errors,
    warnings
  };
}

function hashRecords(records) {
  return createHash('sha256').update(canonicalJson(records)).digest('hex');
}

function canonicalJson(value) {
  return JSON.stringify(sortJson(value));
}

function sortJson(value) {
  if (Array.isArray(value)) return value.map(sortJson);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([key, entry]) => [key, sortJson(entry)])
  );
}

function summarizeNumbers(values) {
  const sorted = values.filter(value => Number.isFinite(value)).sort((first, second) => first - second);
  return {
    min: sorted[0] || 0,
    median: sorted[Math.floor(sorted.length / 2)] || 0,
    max: sorted.at(-1) || 0,
    average: Math.round(sorted.reduce((sum, value) => sum + value, 0) / Math.max(1, sorted.length))
  };
}

async function fileSize(filePath) {
  try {
    return (await fs.stat(filePath)).size;
  } catch {
    return 0;
  }
}

async function writePlannedShards(plannedShards) {
  const writtenFiles = [];
  for (const shard of plannedShards) {
    const filePath = fromMigrationRoot(shard.metadata.file);
    await writeJson(filePath, shard.document);
    writtenFiles.push(shard.metadata.file);
  }
  return writtenFiles;
}

function fromMigrationRoot(...segments) {
  return path.join(root, ...segments);
}

function relativeToMigrationRoot(filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}

function relativeToDefaultRoot(filePath) {
  return path.relative(fromRoot(), filePath).replace(/\\/g, '/') || '.';
}

function sortBySlugPriority(publicationById) {
  return (first, second) => {
    const firstPublished = publicationById.has(first.id) ? 0 : 1;
    const secondPublished = publicationById.has(second.id) ? 0 : 1;
    return firstPublished - secondPublished || sortByName(first, second);
  };
}

function sortByName(first, second) {
  return String(first.name || '').localeCompare(String(second.name || ''))
    || String(first.id || '').localeCompare(String(second.id || ''));
}
