import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { readJsonIfExists, slugify } from './utils.mjs';
import { getEntitySlug, getEntityTitle } from './content-quality.mjs';
import { loadCanonicalInstitutionData } from '../load-canonical-institutions.mjs';

export async function loadCollections() {
  const output = {};
  const availableFiles = await listJsonFiles(SEO_CONFIG.dataDir);

  for (const [type, collectionConfig] of Object.entries(SEO_CONFIG.collections)) {
    let records = [];

    if (type === 'universities') {
      const canonical = await loadCanonicalInstitutionData();
      records.push(...tag(canonical.publicInstitutions, 'data/institutions'));
    }

    for (const fileName of collectionConfig.files || []) {
      const json = await readJsonIfExists(path.join(SEO_CONFIG.dataDir, fileName), null);
      if (json) records.push(...flattenRecords(json, type, fileName));
    }

    if (type === 'careers') {
      for (const fileName of await careerSourceFiles(availableFiles)) {
        const json = await readJsonIfExists(path.join(SEO_CONFIG.dataDir, fileName), null);
        if (json) records.push(...flattenRecords(json, type, fileName));
      }
    }

    output[type] = dedupeRecords(records.map((record) => normalizeRecord(record, type)).filter(Boolean), type);
  }

  return output;
}

async function careerSourceFiles(availableFiles) {
  const explicit = [];
  const index = await readJsonIfExists(path.join(SEO_CONFIG.dataDir, 'careers.json'), null);
  for (const domain of index?.domains || []) {
    if (domain.file) explicit.push(domain.file);
    const detailFile = String(domain.file || '').replace(/\.json$/i, '-details.json');
    if (detailFile) explicit.push(detailFile);
  }

  const discovered = availableFiles.filter((file) => {
    if (!file.endsWith('.json')) return false;
    if (SEO_CONFIG.collections.careers.files.includes(file)) return false;
    if (/seo-content-standard|college|universit|institution|exam|question|course|compare|guide/i.test(file)) return false;
    return /detail|engineering|design|medical|law|management|commerce|psychology|media|architecture|fashion|data|science|finance|aviation|defense|education|hotel|language|geography|economics|entrepreneurship|culinary|allied|animation|arts|civil|it|logistics|agriculture|environment/i.test(file);
  });

  return [...new Set([...explicit, ...discovered])].filter((file) => availableFiles.includes(file));
}

async function listJsonFiles(dir) {
  try {
    return (await fs.readdir(dir)).filter((file) => file.endsWith('.json'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function flattenRecords(json, type, sourceFile = '') {
  if (!json) return [];
  if (Array.isArray(json)) return tag(json, sourceFile);
  if (type === 'careers' && sourceFile === 'careers.json' && Array.isArray(json.domains)) return [];

  const keyedLists = (SEO_CONFIG.collections[type]?.listKeys || ['items', 'records', 'data'])
    .filter((key) => Array.isArray(json[key]))
    .flatMap((key) => json[key]);
  if (keyedLists.length) return tag(keyedLists, sourceFile, json);

  const values = Object.values(json);
  if (values.length && values.every((value) => Array.isArray(value) || isPlainObject(value))) {
    return tag(values.flatMap((value, index) => {
      if (Array.isArray(value)) return value;
      if (isPlainObject(value)) return [{ ...value, _sourceKey: Object.keys(json)[index] }];
      return [];
    }), sourceFile, json);
  }

  return tag([json], sourceFile);
}

function tag(records, sourceFile, parent = {}) {
  return records.map((record) => {
    if (!isPlainObject(record)) return record;
    return {
      ...record,
      domain: record.domain || parent.domain,
      domainDescription: parent.description,
      _sourceFile: sourceFile
    };
  });
}

function normalizeRecord(entity, type) {
  if (!isPlainObject(entity)) return null;
  const title = getEntityTitle(entity);
  const slug = slugify(getEntitySlug(entity) || title || entity?._sourceKey);
  if (!slug || !title) return null;

  const normalized = {
    ...entity,
    title: entity.title || title,
    slug,
    overview: entity.overview || entity.summary || entity.description || entity.domainDescription,
    pathway: entity.pathway || entity.educationPath || entity.admissionProcess,
    degrees: entity.degrees || entity.education || entity.educationOptions,
    subjects: entity.subjects || entity.coreSubjects || entity.stream || entity.eligibility,
    employers: entity.employers || entity.recruiters,
    alternatives: entity.alternatives || entity.relatedCareers || entity.pros,
    sourceUrl: entity.sourceUrl || entity.officialWebsite || entity.website,
    sourceName: entity.sourceName || entity.source || entity.sourceLabel,
    sourceType: entity.sourceType || entity.sourceCategory,
    lastReviewedAt: entity.lastReviewedAt || entity.lastReviewed || entity.lastVerifiedAt || entity.updatedAt,
    nextReviewAt: entity.nextReviewAt
  };

  if (type === 'careers') {
    normalized.workEnvironment ||= entity.workEnvironment || entity.careerOpportunities;
    normalized.specializations ||= entity.specializations || entity.careerOpportunities;
    normalized.faqs ||= entity.faqs || defaultCareerFaqs(normalized.title);
  }

  if (['colleges', 'universities'].includes(type)) {
    normalized.coursesOffered ||= entity.programs || entity.programmes || entity.courses;
    normalized.location ||= [entity.city, entity.state, entity.country].filter(Boolean).join(', ');
    normalized.admissions ||= entity.admissionProfile?.selectionProcess || entity.admissionProcess;
    normalized.examsAccepted ||= entity.entranceExams;
    normalized.scholarships ||= entity.scholarships;
    normalized.placements ||= entity.placement;
    normalized.officialLinks = mergeOfficialLinks(normalized.officialLinks, [
      entity.officialWebsite && { name: entity.officialWebsiteLabel || 'Official website', url: entity.officialWebsite, sourceType: 'official-page' },
      entity.admissionsWebsite && { name: entity.admissionsWebsiteLabel || 'Official admissions website', url: entity.admissionsWebsite, sourceType: 'official-page' },
      entity.regulatorSourceUrl && { name: entity.regulatorSourceLabel || entity.sourceLabel || 'Regulator source', url: entity.regulatorSourceUrl, sourceType: 'regulator' },
      ...normalizeObjects(entity.regulatorSources)
    ].filter(Boolean));
  }

  return normalized;
}

function normalizeObjects(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function mergeOfficialLinks(existing, additions) {
  const links = [...normalizeObjects(existing), ...additions];
  const byUrl = new Map();
  for (const link of links) {
    const url = typeof link === 'string' ? link : link?.url;
    if (!url || byUrl.has(url)) continue;
    byUrl.set(url, link);
  }
  return [...byUrl.values()];
}

function defaultCareerFaqs(title) {
  if (!title) return [];
  return [
    { question: `What is ${title}?`, answer: `${title} is a career pathway students can explore through eligibility, subjects, skills, courses, exams and future scope.` },
    { question: `Which students should consider ${title}?`, answer: 'Students should compare their subjects, interests, skill fit, entrance exam options and long-term work environment before selecting this pathway.' }
  ];
}

function dedupeRecords(records, type) {
  const bySlug = new Map();
  for (const record of records) {
    if (!record?.slug) continue;
    const existing = bySlug.get(record.slug);
    bySlug.set(record.slug, existing ? deepMerge(existing, record) : record);
  }

  const slugUnique = [...bySlug.values()];
  if (!['colleges', 'universities'].includes(type)) return slugUnique;

  const byTitle = new Map();
  for (const record of slugUnique) {
    const key = normalizeTitle(record.title);
    if (!key) continue;
    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, record);
      continue;
    }

    const merged = deepMerge(existing, record);
    merged.slug = existing.slug;
    merged.id = existing.id;
    byTitle.set(key, merged);
  }
  return [...byTitle.values()];
}

function normalizeTitle(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deepMerge(a, b) {
  const merged = { ...a, ...b };
  for (const [key, value] of Object.entries(a || {})) {
    if (Array.isArray(value) && Array.isArray(b?.[key])) merged[key] = mergeUnique(value, b[key]);
    if (isPlainObject(value) && isPlainObject(b?.[key])) merged[key] = deepMerge(value, b[key]);
    if ((b?.[key] === undefined || b?.[key] === null || b?.[key] === '') && value !== undefined) merged[key] = value;
  }
  return merged;
}

function mergeUnique(first, second) {
  const seen = new Set();
  return [...first, ...second].filter((value) => {
    const key = typeof value === 'object' ? JSON.stringify(value) : `${typeof value}:${value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function isPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}
