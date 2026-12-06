import path from 'node:path';
import {
  asArray,
  findJsonByBasename,
  listJsonFilesRecursive,
  readJsonFile,
  resolveProjectRoot,
  safeSlug,
  toProjectPath
} from '../domain-json.mjs';

export async function loadStudyAbroadCountries(options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyCountries(root);
  if (source === 'content') return loadContentCountries(root);
  if (source !== 'auto') throw new Error(`Unsupported Study Abroad source: ${source}`);

  const content = await loadContentCountries(root);
  if (content.countries.length) return content;
  return loadLegacyCountries(root);
}

export async function loadStudyAbroadCountry(countryId, options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyCountry(root, countryId);
  if (source === 'content') return loadContentCountry(root, countryId);
  if (source !== 'auto') throw new Error(`Unsupported Study Abroad source: ${source}`);

  const content = await loadContentCountry(root, countryId);
  if (content) return content;
  return loadLegacyCountry(root, countryId);
}

export async function loadStudyAbroadInstitutions(options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyInstitutions(root);
  if (source === 'content') return loadContentInstitutions(root);
  if (source !== 'auto') throw new Error(`Unsupported Study Abroad source: ${source}`);

  const content = await loadContentInstitutions(root);
  if (content.institutions.length) return content;
  return loadLegacyInstitutions(root);
}

async function loadContentCountries(root) {
  const files = await listJsonFilesRecursive(path.join(root, 'content', 'study-abroad', 'countries'));
  const countries = [];
  for (const filePath of files) {
    const document = await readJsonFile(filePath, {});
    if (document.country) countries.push(document.country);
  }
  return {
    schemaVersion: 1,
    sourceLayer: 'content/study-abroad',
    sourceFiles: files.map(filePath => toProjectPath(root, filePath)),
    countries
  };
}

async function loadLegacyCountries(root) {
  const filePath = path.join(root, 'data', 'study-abroad.json');
  const document = await readJsonFile(filePath, {});
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFiles: [toProjectPath(root, filePath)],
    countries: asArray(document.countries)
  };
}

async function loadContentCountry(root, countryId) {
  const filePath = await findJsonByBasename(
    path.join(root, 'content', 'study-abroad', 'countries'),
    `${safeSlug(countryId)}.json`
  );
  const document = filePath ? await readJsonFile(filePath, null) : null;
  return document?.country ? {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'content/study-abroad',
    sourceFile: toProjectPath(root, filePath),
    country: document.country,
    document
  } : null;
}

async function loadLegacyCountry(root, countryId) {
  const library = await readJsonFile(path.join(root, 'data', 'study-abroad.json'), {});
  const country = asArray(library.countries).find(item => item.id === countryId || item.slug === countryId || safeSlug(item.name) === safeSlug(countryId)) || null;
  return country ? {
    schemaVersion: library.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFile: 'data/study-abroad.json',
    country,
    document: { country }
  } : null;
}

async function loadContentInstitutions(root) {
  const files = await listJsonFilesRecursive(path.join(root, 'content', 'study-abroad', 'institutions'));
  const institutions = [];
  for (const filePath of files) {
    const document = await readJsonFile(filePath, {});
    if (document.institution) institutions.push(document.institution);
  }
  return {
    schemaVersion: 1,
    sourceLayer: 'content/study-abroad',
    sourceFiles: files.map(filePath => toProjectPath(root, filePath)),
    institutions
  };
}

async function loadLegacyInstitutions(root) {
  const filePath = path.join(root, 'data', 'study-abroad.json');
  const document = await readJsonFile(filePath, {});
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFiles: [toProjectPath(root, filePath)],
    institutions: asArray(document.universities)
  };
}
