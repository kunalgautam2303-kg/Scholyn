#!/usr/bin/env node
import path from 'node:path';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { fileSize, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const schemaFiles = [
  'directory.schema.json',
  'profile.schema.json',
  'courses.schema.json',
  'fees.schema.json',
  'admissions.schema.json',
  'placements.schema.json',
  'rankings.schema.json',
  'scholarships.schema.json',
  'facilities.schema.json',
  'evidence.schema.json'
];
const errors = [];
const warnings = [];
const maxErrorSamples = 200;
let errorCount = 0;

const schemas = await loadSchemas();
const directoryState = await validateDirectoryContent();
const detailState = await validateDetailContent();
const report = {
  schemaVersion: 1,
  status: errorCount ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R7 institution target content schema validation',
  policy: 'Validate target institution directory shards and first-batch detail files against content/institutions/schemas without changing production generators, routes, URLs or Firebase behavior.',
  schemaState: summarizeSchemas(),
  directoryState,
  detailState,
  errorCount,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r7-institution-content.json'), report);

if (errorCount) {
  error(`R7 institution content validation failed with ${errorCount} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R7 institution content validation passed.');
info(`Directory shards: ${directoryState.fileCount}; directory records: ${directoryState.recordCount}.`);
info(`Detail files: ${detailState.fileCount}; detail directories: ${detailState.detailDirectoryCount}; schema warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r7-institution-content.json');

async function loadSchemas() {
  const loaded = new Map();
  for (const fileName of schemaFiles) {
    const filePath = fromRoot('content', 'institutions', 'schemas', fileName);
    const schema = await readJson(filePath, null);
    if (!schema) {
      pushError(`Schema is missing or invalid JSON: content/institutions/schemas/${fileName}`);
      continue;
    }
    loaded.set(fileName, schema);
  }
  return loaded;
}

function summarizeSchemas() {
  return {
    expected: schemaFiles.length,
    loaded: schemas.size,
    files: schemaFiles.map(fileName => ({
      file: `content/institutions/schemas/${fileName}`,
      loaded: schemas.has(fileName)
    }))
  };
}

async function validateDirectoryContent() {
  const schema = schemas.get('directory.schema.json');
  const files = await collectJsonFiles(PATHS.institutionDirectory);
  let recordCount = 0;
  const recordIds = new Set();
  const duplicateIds = new Set();
  const recordSlugs = new Set();
  const duplicateSlugs = new Set();
  const byteValues = [];

  for (const file of files) {
    const document = await readJson(file, null);
    const rel = relativeToRoot(file);
    byteValues.push(await fileSize(file));
    if (!document) {
      pushError(`Directory shard is invalid JSON: ${rel}`);
      continue;
    }
    validateAgainstSchema(document, schema, schema, rel);
    const records = Array.isArray(document.records) ? document.records : [];
    recordCount += records.length;
    for (const record of records) {
      if (recordIds.has(record.id)) duplicateIds.add(record.id);
      if (recordSlugs.has(record.slug)) duplicateSlugs.add(record.slug);
      recordIds.add(record.id);
      recordSlugs.add(record.slug);
    }
  }

  if (!files.length) pushError('No target institution directory JSON shards found.');
  if (duplicateIds.size) pushError(`Directory records contain duplicate ids: ${Array.from(duplicateIds).slice(0, 20).join(', ')}`);
  if (duplicateSlugs.size) pushError(`Directory records contain duplicate slugs: ${Array.from(duplicateSlugs).slice(0, 20).join(', ')}`);

  return {
    fileCount: files.length,
    files: files.map(relativeToRoot).sort().slice(0, 50),
    recordCount,
    duplicateIdCount: duplicateIds.size,
    duplicateSlugCount: duplicateSlugs.size,
    byteSummary: summarizeNumbers(byteValues)
  };
}

async function validateDetailContent() {
  const files = await collectJsonFiles(PATHS.institutionDetails);
  const filesByDirectory = new Map();
  const sectionCounts = {};
  const detailIds = new Set();
  const duplicateDetailIds = new Set();
  const evidenceReferenceState = {
    totalEvidenceIds: 0,
    missingEvidenceIdCount: 0,
    missingEvidenceIdSamples: []
  };
  const byteValues = [];

  for (const file of files) {
    const rel = relativeToRoot(file);
    const section = path.basename(file, '.json');
    const schema = schemas.get(`${section}.schema.json`);
    const document = await readJson(file, null);
    sectionCounts[section] = (sectionCounts[section] || 0) + 1;
    byteValues.push(await fileSize(file));

    if (!schema) {
      pushError(`No institution schema exists for detail section file: ${rel}`);
      continue;
    }
    if (!document) {
      pushError(`Detail section is invalid JSON: ${rel}`);
      continue;
    }

    validateAgainstSchema(document, schema, schema, rel);
    const directory = path.dirname(file);
    const group = filesByDirectory.get(directory) || [];
    group.push({ file, rel, section, document });
    filesByDirectory.set(directory, group);
  }

  for (const [directory, entries] of filesByDirectory) {
    const relDirectory = relativeToRoot(directory);
    const profile = entries.find(entry => entry.section === 'profile');
    if (!profile) {
      pushError(`Detail directory is missing profile.json: ${relDirectory}`);
      continue;
    }
    const institutionId = profile.document.institutionId;
    if (detailIds.has(institutionId)) duplicateDetailIds.add(institutionId);
    detailIds.add(institutionId);

    const evidence = entries.find(entry => entry.section === 'evidence')?.document?.evidence || [];
    const evidenceIds = new Set(evidence.map(item => item.id).filter(Boolean));
    for (const entry of entries) {
      if (entry.document.institutionId !== institutionId) {
        pushError(`Detail section institutionId does not match profile.json in ${entry.rel}`);
      }
      collectEvidenceReferenceWarnings(entry.document, evidenceIds, entry.rel, evidenceReferenceState);
    }
  }

  if (!files.length) pushError('No target institution detail JSON files found.');
  if (duplicateDetailIds.size) pushError(`Detail profiles contain duplicate institution ids: ${Array.from(duplicateDetailIds).slice(0, 20).join(', ')}`);
  if (evidenceReferenceState.missingEvidenceIdCount) {
    warnings.push(`${evidenceReferenceState.missingEvidenceIdCount} evidenceIds in target details do not have matching entries in the local evidence.json file.`);
  }

  return {
    fileCount: files.length,
    detailDirectoryCount: filesByDirectory.size,
    files: files.map(relativeToRoot).sort().slice(0, 50),
    sectionCounts: Object.fromEntries(Object.entries(sectionCounts).sort(([first], [second]) => first.localeCompare(second))),
    duplicateDetailIdCount: duplicateDetailIds.size,
    byteSummary: summarizeNumbers(byteValues),
    evidenceReferenceState
  };
}

function validateAgainstSchema(value, schema, rootSchema, label) {
  validateValue(value, schema, rootSchema, label);
}

function validateValue(value, schema, rootSchema, label) {
  if (!schema) return;
  if (schema.$ref) {
    validateValue(value, resolveRef(schema.$ref, rootSchema, label), rootSchema, label);
    return;
  }

  if (schema.type && !matchesType(value, schema.type)) {
    pushError(`${label} must be ${schema.type}`);
    return;
  }

  if (schema.enum && !schema.enum.includes(value)) {
    pushError(`${label} must be one of: ${schema.enum.join(', ')}`);
  }

  if (schema.type === 'object') validateObject(value, schema, rootSchema, label);
  if (schema.type === 'array') validateArray(value, schema, rootSchema, label);
  if (schema.type === 'string') validateString(value, schema, label);
  if (schema.type === 'integer' || schema.type === 'number') validateNumber(value, schema, label);
}

function validateObject(value, schema, rootSchema, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const properties = schema.properties || {};
  for (const requiredField of schema.required || []) {
    if (value[requiredField] === undefined) pushError(`${label} is missing required field: ${requiredField}`);
  }
  if (schema.additionalProperties === false) {
    for (const key of Object.keys(value)) {
      if (!properties[key]) pushError(`${label} has unexpected field: ${key}`);
    }
  }
  for (const [key, propertySchema] of Object.entries(properties)) {
    if (value[key] !== undefined) validateValue(value[key], propertySchema, rootSchema, `${label}.${key}`);
  }
}

function validateArray(value, schema, rootSchema, label) {
  if (!Array.isArray(value)) return;
  if (Number.isInteger(schema.minItems) && value.length < schema.minItems) {
    pushError(`${label} must contain at least ${schema.minItems} item(s)`);
  }
  if (Number.isInteger(schema.maxItems) && value.length > schema.maxItems) {
    pushError(`${label} must contain at most ${schema.maxItems} item(s)`);
  }
  if (schema.uniqueItems) {
    const seen = new Set();
    for (const item of value) {
      const key = canonicalJson(item);
      if (seen.has(key)) {
        pushError(`${label} must contain unique items`);
        break;
      }
      seen.add(key);
    }
  }
  value.forEach((item, index) => validateValue(item, schema.items, rootSchema, `${label}[${index}]`));
}

function validateString(value, schema, label) {
  if (typeof value !== 'string') return;
  if (Number.isInteger(schema.minLength) && value.length < schema.minLength) {
    pushError(`${label} must have at least ${schema.minLength} character(s)`);
  }
  if (schema.pattern && !(new RegExp(schema.pattern).test(value))) {
    pushError(`${label} does not match required pattern ${schema.pattern}`);
  }
  if (schema.format === 'uri' && !isUri(value)) {
    pushError(`${label} must be a valid URI`);
  }
  if (schema.format === 'date' && !isDate(value)) {
    pushError(`${label} must be a valid YYYY-MM-DD date`);
  }
}

function validateNumber(value, schema, label) {
  if (typeof value !== 'number') return;
  if (Number.isFinite(schema.minimum) && value < schema.minimum) {
    pushError(`${label} must be at least ${schema.minimum}`);
  }
}

function matchesType(value, type) {
  if (type === 'object') return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  if (type === 'array') return Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'string') return typeof value === 'string';
  return true;
}

function resolveRef(ref, rootSchema, label) {
  if (!ref.startsWith('#/')) {
    pushError(`${label} uses unsupported schema ref: ${ref}`);
    return {};
  }
  const segments = ref.slice(2).split('/').map(segment => segment.replace(/~1/g, '/').replace(/~0/g, '~'));
  let current = rootSchema;
  for (const segment of segments) current = current?.[segment];
  if (!current) pushError(`${label} uses unresolved schema ref: ${ref}`);
  return current || {};
}

function collectEvidenceReferenceWarnings(value, evidenceIds, rel, state) {
  if (Array.isArray(value)) {
    for (const item of value) collectEvidenceReferenceWarnings(item, evidenceIds, rel, state);
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'evidenceIds' && Array.isArray(entry)) {
      for (const evidenceId of entry) {
        state.totalEvidenceIds += 1;
        if (evidenceIds.has(evidenceId)) continue;
        state.missingEvidenceIdCount += 1;
        if (state.missingEvidenceIdSamples.length < 50) {
          state.missingEvidenceIdSamples.push({ file: rel, evidenceId });
        }
      }
    } else {
      collectEvidenceReferenceWarnings(entry, evidenceIds, rel, state);
    }
  }
}

async function collectJsonFiles(root) {
  const files = await walkFiles(root, {
    relativePath: relativeToRoot,
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.json'
  });
  return files.sort();
}

function pushError(message) {
  errorCount += 1;
  if (errors.length < maxErrorSamples) errors.push(message);
}

function isUri(value) {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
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
