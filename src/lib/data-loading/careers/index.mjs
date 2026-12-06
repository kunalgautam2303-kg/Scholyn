import path from 'node:path';
import {
  asArray,
  findJsonByBasename,
  readJsonFile,
  resolveProjectRoot,
  safeSlug,
  toProjectPath
} from '../domain-json.mjs';

export async function loadCareerDomains(options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyCareerDomains(root);
  if (source === 'content') return loadContentCareerDomains(root);
  if (source !== 'auto') throw new Error(`Unsupported career source: ${source}`);

  const content = await loadContentCareerDomains(root);
  if (content.domains.length) return content;
  return loadLegacyCareerDomains(root);
}

export async function loadCareerDomain(domainId, options = {}) {
  const root = resolveProjectRoot(options);
  const source = options.source || options.sourceLayer || 'auto';
  if (source === 'legacy') return loadLegacyCareerDomain(root, domainId);
  if (source === 'content') return loadContentCareerDomain(root, domainId);
  if (source !== 'auto') throw new Error(`Unsupported career source: ${source}`);

  const content = await loadContentCareerDomain(root, domainId);
  if (content) return content;
  return loadLegacyCareerDomain(root, domainId);
}

async function loadContentCareerDomains(root) {
  const filePath = path.join(root, 'content', 'careers', 'directory', 'domains.json');
  const document = await readJsonFile(filePath, {});
  const domains = asArray(document.domains);
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'content/careers',
    sourceFiles: domains.length ? [toProjectPath(root, filePath)] : [],
    domains
  };
}

async function loadLegacyCareerDomains(root) {
  const filePath = path.join(root, 'data', 'careers.json');
  const document = await readJsonFile(filePath, {});
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFiles: [toProjectPath(root, filePath)],
    domains: asArray(document.domains)
  };
}

async function loadContentCareerDomain(root, domainId) {
  const filePath = await findJsonByBasename(
    path.join(root, 'content', 'careers'),
    `${safeSlug(domainId)}.json`
  );
  if (!filePath || filePath.includes(`${path.sep}directory${path.sep}`)) return null;
  const document = await readJsonFile(filePath, null);
  if (!document) return null;
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'content/careers',
    sourceFile: toProjectPath(root, filePath),
    domain: document.domain || document.migration?.domain || '',
    records: asArray(document.records),
    legacyDocument: document.legacyDocument || null,
    document
  };
}

async function loadLegacyCareerDomain(root, domainId) {
  const directory = await loadLegacyCareerDomains(root);
  const domain = directory.domains.find(item => item.id === domainId || safeSlug(item.name) === safeSlug(domainId));
  if (!domain?.file) return null;
  const filePath = path.join(root, 'data', domain.file);
  const document = await readJsonFile(filePath, null);
  if (!document) return null;
  return {
    schemaVersion: document.schemaVersion || 1,
    sourceLayer: 'data',
    sourceFile: toProjectPath(root, filePath),
    domain,
    records: asArray(document.careers || document.records || document.items || document.data),
    legacyDocument: document,
    document
  };
}
