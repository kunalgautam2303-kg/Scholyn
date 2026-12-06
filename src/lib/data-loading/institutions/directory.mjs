import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveInstitutionDataPaths } from './paths.mjs';

export async function loadInstitutionDirectory(options = {}) {
  const paths = resolveInstitutionDataPaths(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyDirectory(paths);
  if (source === 'content') return loadContentDirectory(paths);
  if (source !== 'auto') {
    throw new Error(`Unsupported institution directory source: ${source}`);
  }

  const contentDirectory = await loadContentDirectory(paths);
  if (contentDirectory.records.length) return contentDirectory;
  return loadLegacyDirectory(paths);
}

export async function getInstitutionDirectoryRecord(id, options = {}) {
  const directory = await loadInstitutionDirectory(options);
  return directory.records.find(record => record.id === id) || null;
}

export function normalizeLegacyDirectoryRecord(record, publicationRecord = null) {
  const slug = publicationRecord?.slug || slugifyInstitutionName(record?.name, record?.id);
  const indexable = record?.indexable !== false;

  return compactRecord({
    id: record?.id || '',
    name: record?.name || '',
    slug,
    type: record?.type || record?.category || '',
    city: record?.location?.city || record?.city || '',
    state: record?.location?.state || record?.state || '',
    ownership: record?.ownership || '',
    streams: Array.isArray(record?.streams) ? record.streams : [],
    shortDescription: record?.summary || '',
    officialWebsite: record?.officialWebsite || '',
    detailStatus: publicationRecord ? 'enriched' : indexable ? 'source-limited' : 'directory-only'
  });
}

export function slugifyInstitutionName(name, fallback = 'institution') {
  const slug = String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  return slug || String(fallback || 'institution').toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

async function loadContentDirectory(paths) {
  const sourceFiles = await listJsonFiles(paths.directoryRoot);
  const records = [];

  for (const filePath of sourceFiles) {
    const document = await readJson(filePath, {});
    const shardRecords = Array.isArray(document.records) ? document.records : [];
    records.push(...shardRecords);
  }

  return {
    schemaVersion: 1,
    sourceLayer: 'content/institutions/directory',
    sourceFiles: sourceFiles.map(filePath => toProjectPath(paths.root, filePath)),
    records: records.sort(sortByName)
  };
}

async function loadLegacyDirectory(paths) {
  const identityPath = path.join(paths.legacyCanonicalRoot, 'institutions.json');
  const identityDocument = await readJson(identityPath, {});
  const publicationRecords = await loadPublicationRecords(paths);
  const institutions = Array.isArray(identityDocument.institutions) ? identityDocument.institutions : [];
  const records = institutions.map(record => normalizeLegacyDirectoryRecord(
    record,
    publicationRecords.get(record?.id) || null
  ));

  return {
    schemaVersion: identityDocument.schemaVersion || 1,
    sourceLayer: 'data/institutions',
    sourceFiles: [toProjectPath(paths.root, identityPath)],
    records: records.sort(sortByName)
  };
}

async function loadPublicationRecords(paths) {
  const document = await readJson(paths.publicationIndexPath, {});
  const records = Array.isArray(document.records) ? document.records : [];
  return new Map(records.map(record => [record.id, record]));
}

async function listJsonFiles(root) {
  let entries = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return [];
  }

  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
    .map(entry => path.join(root, entry.name))
    .sort();
}

async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function compactRecord(record) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => {
      if (Array.isArray(value)) return value.length > 0;
      return value !== undefined && value !== null && value !== '';
    })
  );
}

function sortByName(first, second) {
  return String(first.name || '').localeCompare(String(second.name || ''))
    || String(first.id || '').localeCompare(String(second.id || ''));
}

function toProjectPath(root, filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}
