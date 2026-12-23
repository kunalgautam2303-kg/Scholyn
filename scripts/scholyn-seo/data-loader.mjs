import fs from 'node:fs/promises';
import path from 'node:path';
import { SEO_CONFIG } from './config.mjs';
import { readJsonIfExists, slugify } from './utils.mjs';
import { getEntitySlug, getEntityTitle } from './content-quality.mjs';
import { loadCanonicalInstitutionData } from '../load-canonical-institutions.mjs';
export const CAREER_CANONICAL_DOMAIN = new Map([
  ['risk-analyst', 'finance-banking'],
  ['graphic-designer', 'design'],
  ['vfx-artist', 'design'],
  ['artificial-intelligence-engineer', 'engineering'],
  ['machine-learning-engineer', 'engineering'],
  ['business-analyst', 'management'],
  ['agricultural-engineer', 'engineering'],
  ['environmental-scientist', 'life-science-environment'],
  ['investment-banker', 'finance-banking'],
  ['supply-chain-manager', 'distribution-logistics'],
  ['event-manager', 'hotel-management'],
  ['marketing-manager', 'marketing-advertising'],
  ['brand-manager', 'marketing-advertising'],
  ['digital-marketing-manager', 'marketing-advertising'],
  ['data-analyst', 'data-science-artificial-intelligence']
]);

const CAREER_REVIEWED_DOMAIN_PRIORITY = new Set(['design', 'engineering']);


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
  // The current Career Library index is the only source of publication
  // ownership. Legacy broad detail packs are deliberately excluded so they
  // cannot re-introduce cross-domain/generic facts through SEO deep-merge.
  const details = [];
  const index = await readJsonIfExists(path.join(SEO_CONFIG.dataDir, 'careers.json'), null);
  for (const domain of index?.domains || []) {
    const detailFile = String(domain.file || '').replace(/\.json$/i, '-details.json');
    if (detailFile) details.push(detailFile);
  }
  return [...new Set(details)].filter((file) => availableFiles.includes(file));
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
    overview: entity.overview || entity.summary?.overview || entity.summary || entity.description || entity.domainDescription,
    pathway: entity.pathway || entity.educationPath || entity.schoolPathway?.afterClass12Routes || entity.admissionProcess,
    degrees: entity.degrees || entity.education?.recommendedRoutes || entity.education || entity.educationOptions,
    subjects: entity.subjects || entity.schoolPathway?.class11And12Subjects || entity.coreSubjects || entity.stream || entity.eligibility,
    employers: entity.employers || entity.employment?.employerTypes || entity.recruiters || entity.employerTypes,
    alternatives: entity.alternatives || entity.comparisons?.similarCareers || entity.relatedCareers || entity.pros,
    sourceUrl: entity.sourceUrl || entity.officialWebsite || entity.website,
    sourceName: entity.sourceName || entity.source || entity.sourceLabel,
    sourceType: entity.sourceType || entity.sourceCategory,
    lastReviewedAt: entity.lastReviewedAt || entity.lastReviewed || entity.lastVerifiedAt || entity.updatedAt,
    nextReviewAt: entity.nextReviewAt
  };

  if (['careers', 'exams'].includes(type)) {
    // Canonical V2 records keep precise evidence vocabulary. The existing SEO
    // publication validator predates that vocabulary, so normalize only the
    // transient SEO copy instead of weakening the canonical evidence model.
    if (String(normalized.reviewStatus || '').toLowerCase() === 'official-source-enriched') {
      normalized.reviewStatus = 'verified';
    }
    normalized.sources = normalizeV2SourcesForSeo(entity.sources);
  }

  if (type === 'careers') {
    normalized.workEnvironment ||= entity.work?.workEnvironment || entity.workEnvironment || entity.careerOpportunities;
    normalized.specializations ||= entity.progression?.specialistTracks || entity.specializations || entity.careerOpportunities;
    normalized.futureScope ||= entity.future?.demand || entity.futureScope;
    normalized.aiImpact ||= entity.future?.aiImpact || entity.aiImpact;
    normalized.faqs ||= entity.faqs || [];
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

function normalizeV2SourcesForSeo(value) {
  return normalizeObjects(value).map((source) => {
    if (!isPlainObject(source)) return source;
    const originalType = String(source.sourceType || source.type || '').toLowerCase();
    let sourceType = originalType;
    if (originalType === 'official-exam-authority') sourceType = 'exam-authority';
    else if (originalType === 'regulator') sourceType = 'regulator';
    else if ([
      'government', 'professional-body', 'official-institute', 'official-university',
      'occupational-authority', 'official-counselling-authority',
      'official-notification', 'official-information-bulletin'
    ].includes(originalType)) sourceType = 'official';
    return { ...source, sourceType, authorityType: source.authorityType || originalType };
  });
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

function dedupeRecords(records, type) {
  const institutionType = ['colleges', 'universities'].includes(type);
  const bySlug = new Map();
  for (const record of records) {
    if (!record?.slug) continue;
    const existing = bySlug.get(record.slug);
    if (!existing) {
      bySlug.set(record.slug, record);
      continue;
    }
    if (type === 'careers') {
      const existingDomain = careerDomainId(existing);
      const recordDomain = careerDomainId(record);
      bySlug.set(record.slug, existingDomain && existingDomain === recordDomain
        ? deepMerge(existing, record)
        : chooseCanonicalCareerRecord(existing, record));
      continue;
    }
    bySlug.set(record.slug, deepMerge(existing, record));
  }

  const slugUnique = [...bySlug.values()];
  if (!institutionType) return slugUnique;

  const byIdentity = new Map();
  for (const record of slugUnique) {
    const id = String(record.id || '').trim();
    const titleKey = normalizeTitle(record.title);
    const key = id ? `id:${id}` : `title:${titleKey}`;
    if (!id && !titleKey) continue;

    const existing = byIdentity.get(key);
    if (!existing) {
      byIdentity.set(key, record);
      continue;
    }

    const merged = deepMerge(existing, record);
    merged.slug = existing.slug;
    if (existing.id) merged.id = existing.id;
    byIdentity.set(key, merged);
  }
  return [...byIdentity.values()];
}

function chooseCanonicalCareerRecord(first, second) {
  const slug = String(first?.slug || second?.slug || '').trim();
  const preferredDomain = CAREER_CANONICAL_DOMAIN.get(slug);
  const firstDomain = careerDomainId(first);
  const secondDomain = careerDomainId(second);

  if (preferredDomain) {
    if (firstDomain === preferredDomain && secondDomain !== preferredDomain) return first;
    if (secondDomain === preferredDomain && firstDomain !== preferredDomain) return second;
  }

  const firstReviewed = CAREER_REVIEWED_DOMAIN_PRIORITY.has(firstDomain);
  const secondReviewed = CAREER_REVIEWED_DOMAIN_PRIORITY.has(secondDomain);
  if (firstReviewed !== secondReviewed) return firstReviewed ? first : second;

  const firstScore = careerRecordScore(first);
  const secondScore = careerRecordScore(second);
  return secondScore > firstScore ? second : first;
}

function careerRecordScore(record) {
  let score = 0;
  if (record?.schemaVersion === 2) score += 4;
  if (record?.profileComplete === true) score += 4;
  if (Array.isArray(record?.sources)) score += Math.min(record.sources.length, 4);
  if (record?.lastVerifiedAt) score += 1;
  if (record?.summary?.overview) score += 1;
  return score;
}

function careerDomainId(record) {
  if (record?.domain && typeof record.domain === 'object') return String(record.domain.id || '').trim();
  return String(record?.domainId || '').trim();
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
