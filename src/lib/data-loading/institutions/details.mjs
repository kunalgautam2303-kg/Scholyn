import fs from 'node:fs/promises';
import path from 'node:path';
import { loadInstitutionDirectory, slugifyInstitutionName } from './directory.mjs';
import { resolveInstitutionDataPaths } from './paths.mjs';

const TARGET_SECTION_FILES = [
  'profile.json',
  'courses.json',
  'fees.json',
  'admissions.json',
  'placements.json',
  'rankings.json',
  'scholarships.json',
  'facilities.json',
  'evidence.json'
];

const LEGACY_SECTION_FILES = {
  admissions: 'admissions.json',
  fees: 'fees.json',
  placements: 'placements.json',
  accreditation: 'accreditation.json',
  rankings: 'rankings.json',
  facilities: 'facilities.json',
  contacts: 'contacts.json',
  scholarships: 'scholarships.json',
  hostels: 'hostels.json',
  socialLinks: 'social-links.json'
};

export async function loadInstitution(id, options = {}) {
  const [directory, details] = await Promise.all([
    loadInstitutionDirectory(options),
    loadInstitutionDetails(id, options)
  ]);
  const directoryRecord = directory.records.find(record => record.id === id) || null;
  if (!directoryRecord && !details) return null;

  return {
    schemaVersion: 1,
    id,
    directoryRecord,
    details,
    sourceLayers: Array.from(new Set([
      directory.sourceLayer,
      details?.sourceLayer
    ].filter(Boolean)))
  };
}

export async function loadInstitutionDetails(id, options = {}) {
  const paths = resolveInstitutionDataPaths(options);
  const targetDetails = await loadTargetDetails(id, paths);
  if (targetDetails) return targetDetails;
  return loadLegacyDetails(id, paths);
}

export async function loadInstitutionProfile(id, options = {}) {
  const details = await loadInstitutionDetails(id, options);
  return details?.sections?.profile || null;
}

export async function loadInstitutionCourses(id, options = {}) {
  const details = await loadInstitutionDetails(id, options);
  return details?.sections?.courses || null;
}

export async function loadInstitutionFees(id, options = {}) {
  const details = await loadInstitutionDetails(id, options);
  return details?.sections?.fees || null;
}

async function loadTargetDetails(id, paths) {
  const profileFiles = await findFiles(paths.detailRoot, 'profile.json');
  for (const profilePath of profileFiles) {
    const profile = await readJson(profilePath, null);
    if (profile?.institutionId !== id) continue;

    const detailDir = path.dirname(profilePath);
    const sections = { profile };
    const sourceFiles = [profilePath];

    for (const fileName of TARGET_SECTION_FILES.filter(file => file !== 'profile.json')) {
      const filePath = path.join(detailDir, fileName);
      const document = await readJson(filePath, null);
      if (!document) continue;
      sections[sectionName(fileName)] = document;
      sourceFiles.push(filePath);
    }

    return {
      schemaVersion: 1,
      institutionId: id,
      sourceLayer: 'content/institutions/details',
      sourceFiles: sourceFiles.map(filePath => toProjectPath(paths.root, filePath)),
      sections
    };
  }

  return null;
}

async function loadLegacyDetails(id, paths) {
  const identityPath = path.join(paths.legacyCanonicalRoot, 'institutions.json');
  const programsPath = path.join(paths.legacyCanonicalRoot, 'programs.json');
  const verificationPath = path.join(paths.legacyCanonicalRoot, 'verification.json');
  const identityDocument = await readJson(identityPath, {});
  const identity = (identityDocument.institutions || []).find(record => record?.id === id);
  if (!identity) return null;

  const [programDocument, verificationDocument] = await Promise.all([
    readJson(programsPath, {}),
    readJson(verificationPath, {})
  ]);
  const sections = {
    profile: normalizeLegacyProfile(identity),
    courses: normalizeLegacyCourses(id, programDocument),
    evidence: normalizeLegacyEvidence(id, verificationDocument)
  };
  const sourceFiles = [identityPath, programsPath, verificationPath];

  for (const [section, fileName] of Object.entries(LEGACY_SECTION_FILES)) {
    const filePath = path.join(paths.legacyCanonicalRoot, fileName);
    const document = await readJson(filePath, null);
    if (!document) continue;
    const records = recordsForInstitution(document, id);
    if (!records.length) continue;
    sections[section] = {
      schemaVersion: document.schemaVersion || 1,
      institutionId: id,
      records
    };
    sourceFiles.push(filePath);
  }

  return {
    schemaVersion: identityDocument.schemaVersion || 1,
    institutionId: id,
    sourceLayer: 'data/institutions',
    sourceFiles: sourceFiles.map(filePath => toProjectPath(paths.root, filePath)),
    sections
  };
}

function normalizeLegacyProfile(record) {
  return {
    schemaVersion: 1,
    institutionId: record.id,
    name: record.name,
    slug: slugifyInstitutionName(record.name, record.id),
    type: record.type,
    state: record.location?.state || record.state || '',
    city: record.location?.city || record.city || '',
    officialWebsite: record.officialWebsite || '',
    summary: record.summary || '',
    evidenceIds: []
  };
}

function normalizeLegacyCourses(id, document) {
  return {
    schemaVersion: document.schemaVersion || 1,
    institutionId: id,
    programs: (document.programs || []).filter(record => record?.institutionId === id),
    streams: (document.streamMappings || []).find(record => record?.institutionId === id)?.streams || []
  };
}

function normalizeLegacyEvidence(id, document) {
  return {
    schemaVersion: document.schemaVersion || 1,
    institutionId: id,
    records: (document.verifications || []).filter(record => record?.institutionId === id)
  };
}

function recordsForInstitution(document, id) {
  for (const value of Object.values(document)) {
    if (!Array.isArray(value)) continue;
    const records = value.filter(record => record?.institutionId === id);
    if (records.length) return records;
  }
  return [];
}

async function findFiles(root, fileName, output = []) {
  let entries = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return output;
  }

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) {
      await findFiles(fullPath, fileName, output);
    } else if (entry.isFile() && entry.name === fileName) {
      output.push(fullPath);
    }
  }

  return output.sort();
}

async function readJson(filePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function sectionName(fileName) {
  return fileName.replace(/\.json$/, '');
}

function toProjectPath(root, filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}
