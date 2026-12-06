#!/usr/bin/env node
import fs from 'node:fs/promises';
import { readCandidateStoreIfExists, writeCandidateStore } from './course-candidate-store.mjs';

const universitiesPath = 'data/generated/institutions/universities.json';
const candidatesPath = 'data/course-candidates.json';
const summaryPath = 'data/course-candidate-summary.json';
const universityPayload = JSON.parse(await fs.readFile(universitiesPath, 'utf8'));
const [previousCandidates, previousSummary] = await Promise.all([
  readCandidateStoreIfExists(candidatesPath, null),
  readJsonIfExists(summaryPath, null)
]);
const institutions = Array.isArray(universityPayload) ? universityPayload : universityPayload.universities || [];
const candidateMap = new Map();
const rejected = [];

const GENERIC_LABELS = new Set([
  'architecture',
  'planning',
  'design',
  'medicine',
  'health sciences',
  'engineering',
  'management',
  'law',
  'nursing',
  'allied health',
  'paramedical',
  'undergraduate programmes',
  'postgraduate programmes',
  'doctoral programmes',
  'official admission process'
]);

for (const institution of institutions) {
  const rawProgrammes = collectProgrammeValues(institution);
  for (const raw of rawProgrammes) {
    const parsed = normalizeProgramme(raw);
    if (!parsed.accepted) {
      rejected.push({
        institutionId: institution.id,
        institutionName: institution.name,
        rawLabel: parsed.rawLabel,
        reason: parsed.reason
      });
      continue;
    }

    const key = parsed.normalizedKey;
    const existing = candidateMap.get(key) || {
      id: slugify(parsed.displayName),
      name: parsed.displayName,
      normalizedKey: key,
      specificity: parsed.specificity,
      aliases: new Set(),
      institutions: new Map(),
      sourceUrls: new Set(),
      verifiedWebsiteCount: 0,
      evidenceCount: 0
    };

    if (parsed.displayName !== existing.name) existing.aliases.add(parsed.displayName);
    for (const alias of parsed.aliases) if (alias !== existing.name) existing.aliases.add(alias);

    const sourceUrl = selectSourceUrl(institution);
    const evidenceKey = institution.id || `${institution.name}|${institution.state || ''}`;
    if (!existing.institutions.has(evidenceKey)) {
      existing.institutions.set(evidenceKey, {
        id: institution.id || '',
        name: institution.name || '',
        state: institution.state || '',
        city: institution.city || '',
        type: institution.type || institution.category || '',
        sourceUrl,
        reviewStatus: institution.reviewStatus || '',
        lastVerifiedAt: institution.lastVerifiedAt || institution.lastReviewedAt || institution.lastReviewed || ''
      });
      if (isVerifiedInstitutionWebsite(institution)) existing.verifiedWebsiteCount += 1;
    }
    if (sourceUrl) existing.sourceUrls.add(sourceUrl);
    existing.evidenceCount += 1;
    existing.specificity = mostSpecific(existing.specificity, parsed.specificity);
    candidateMap.set(key, existing);
  }
}

const candidates = [...candidateMap.values()]
  .map(materializeCandidate)
  .sort((first, second) => second.priorityScore - first.priorityScore || first.name.localeCompare(second.name));
const sourceGeneratedAt = deriveGeneratedAt(institutions);
const output = {
  meta: {
    status: 'internal-review-candidates',
    schemaVersion: 1,
    generatedAt: '',
    generatedBy: 'scripts/build-course-candidate-registry.mjs',
    source: universitiesPath,
    sourceInstitutionCount: institutions.length,
    candidateCount: candidates.length,
    publicationPolicy: 'Course candidates never create public pages. A course must be moved into data/courses.json only after eligibility, duration, curriculum, admissions, fees, outcomes, FAQs and current primary sources are complete.',
    extractionPolicy: 'Candidates are derived only from explicit programme/course fields in curated institution records. Generic streams, institution types and unsupported labels are rejected.'
  },
  candidates
};
output.meta.generatedAt = resolveStableGeneratedAt(previousCandidates, output, ['meta', 'generatedAt'], sourceGeneratedAt);
const summary = buildSummary(candidates, rejected, institutions, output.meta.generatedAt);
summary.generatedAt = resolveStableGeneratedAt(previousSummary, summary, 'generatedAt', output.meta.generatedAt);

await writeCandidateStore(output, { file: candidatesPath });
await writeTextWithRetry(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
console.log(`Course candidate registry generated: ${candidates.length} candidates from ${institutions.length} curated institutions; ${rejected.length} generic or unsupported labels rejected.`);
console.log(`Priority tiers: P0 ${summary.counts.priorityP0}, P1 ${summary.counts.priorityP1}, P2 ${summary.counts.priorityP2}, P3 ${summary.counts.priorityP3}.`);

async function writeTextWithRetry(filePath, content) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fs.writeFile(tempPath, content, 'utf8');
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fs.rm(tempPath, { force: true }).catch(() => {});
      await new Promise(resolve => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function readJsonIfExists(filePath, fallback) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

function collectProgrammeValues(institution) {
  const values = [
    institution.programs,
    institution.programmes,
    institution.courses,
    institution.coursesOffered,
    institution.academicPrograms,
    institution.academicProgrammes
  ];
  return values.flatMap(flattenProgrammeValue).filter(Boolean);
}

function flattenProgrammeValue(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(flattenProgrammeValue);
  if (typeof value === 'string') return [value];
  if (typeof value === 'object') {
    const label = value.name || value.title || value.course || value.program || value.programme || value.label;
    return label ? [String(label)] : [];
  }
  return [];
}

function normalizeProgramme(value) {
  const rawLabel = String(value || '').replace(/\s+/g, ' ').trim();
  if (!rawLabel) return reject(rawLabel, 'empty-label');
  if (rawLabel.length > 180) return reject(rawLabel, 'label-too-long');

  const cleaned = rawLabel
    .replace(/^[•·▪◦\-*]+\s*/, '')
    .replace(/\s*\([^)]*where applicable[^)]*\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const normalized = normalizeKey(cleaned);

  if (!normalized) return reject(rawLabel, 'empty-after-normalization');
  if (GENERIC_LABELS.has(normalized)) return reject(rawLabel, 'generic-stream-or-programme-family');
  if (/^(undergraduate|postgraduate|doctoral|certificate|diploma|allied health|paramedical|medical|nursing|engineering|management|law|design|architecture) programmes?$/.test(normalized)) {
    return reject(rawLabel, 'generic-programme-family');
  }

  const marker = detectCourseMarker(cleaned);
  if (!marker) return reject(rawLabel, 'no-recognised-course-or-degree-marker');

  const displayName = canonicalDisplay(cleaned, marker);
  const specificity = determineSpecificity(displayName, marker);
  return {
    accepted: true,
    rawLabel,
    displayName,
    normalizedKey: normalizeKey(displayName),
    specificity,
    aliases: unique([rawLabel, cleaned].filter(Boolean))
  };
}

function detectCourseMarker(value) {
  const patterns = [
    /\bMBBS\b/i,
    /\bBDS\b/i,
    /\bBAMS\b/i,
    /\bBHMS\b/i,
    /\bBUMS\b/i,
    /\bBNYS\b/i,
    /\bBPT\b/i,
    /\bMPT\b/i,
    /\bB\.?(?:Sc|S)\.?\b/i,
    /\bM\.?(?:Sc|S)\.?\b/i,
    /\bB\.?(?:Tech|E)\.?\b/i,
    /\bM\.?(?:Tech|E)\.?\b/i,
    /\bB\.?(?:Arch)\.?\b/i,
    /\bM\.?(?:Arch)\.?\b/i,
    /\bB\.?(?:Plan)\.?\b/i,
    /\bM\.?(?:Plan)\.?\b/i,
    /\bBBA\b/i,
    /\bMBA\b/i,
    /\bBCA\b/i,
    /\bMCA\b/i,
    /\bB\.?(?:Com)\.?\b/i,
    /\bM\.?(?:Com)\.?\b/i,
    /\bBA\b/i,
    /\bMA\b/i,
    /\bBFA\b/i,
    /\bMFA\b/i,
    /\bBDes\b/i,
    /\bMDes\b/i,
    /\bLLB\b/i,
    /\bLLM\b/i,
    /\bMD\b/i,
    /\bMS\b/i,
    /\bMDS\b/i,
    /\bDM\b/i,
    /\bMCh\b/i,
    /\bMPH\b/i,
    /\bMHA\b/i,
    /\bPh\.?D\.?\b/i,
    /\bBachelor(?:'s)?\b/i,
    /\bMaster(?:'s)?\b/i,
    /\bDoctor of\b/i,
    /\bPostgraduate Diploma\b/i,
    /\bDiploma\b/i,
    /\bCertificate Course\b/i,
    /\bFellowship\b/i
  ];
  return patterns.find(pattern => pattern.test(value)) || null;
}

function canonicalDisplay(value) {
  return String(value)
    .replace(/\bB\.?\s*Tech\.?\b/gi, 'BTech')
    .replace(/\bM\.?\s*Tech\.?\b/gi, 'MTech')
    .replace(/\bB\.?\s*Arch\.?\b/gi, 'BArch')
    .replace(/\bM\.?\s*Arch\.?\b/gi, 'MArch')
    .replace(/\bB\.?\s*Plan\.?\b/gi, 'BPlan')
    .replace(/\bM\.?\s*Plan\.?\b/gi, 'MPlan')
    .replace(/\bB\.?\s*Sc\.?\b/gi, 'BSc')
    .replace(/\bM\.?\s*Sc\.?\b/gi, 'MSc')
    .replace(/\bB\.?\s*Com\.?\b/gi, 'BCom')
    .replace(/\bM\.?\s*Com\.?\b/gi, 'MCom')
    .replace(/\bPh\.?\s*D\.?\b/gi, 'PhD')
    .replace(/\s+/g, ' ')
    .replace(/\s+programmes?$/i, '')
    .replace(/\s+courses?$/i, '')
    .trim();
}

function determineSpecificity(displayName) {
  const words = normalizeKey(displayName).split(' ').filter(Boolean);
  if (/\b(and|or)\b/i.test(displayName) && countDegreeMarkers(displayName) > 1) return 'combined-degree-family';
  if (words.length <= 2) return 'degree-family';
  return 'named-course';
}

function countDegreeMarkers(value) {
  return (String(value).match(/\b(?:MBBS|BDS|BAMS|BHMS|BUMS|BNYS|BPT|MPT|BSc|MSc|BTech|MTech|BArch|MArch|BPlan|MPlan|BBA|MBA|BCA|MCA|BCom|MCom|BA|MA|BFA|MFA|BDes|MDes|LLB|LLM|MD|MS|MDS|DM|MCh|MPH|MHA|PhD)\b/gi) || []).length;
}

function materializeCandidate(candidate) {
  const institutions = [...candidate.institutions.values()]
    .sort((first, second) => first.name.localeCompare(second.name))
    .slice(0, 100);
  const institutionCount = candidate.institutions.size;
  const sourceUrls = [...candidate.sourceUrls].sort().slice(0, 25);
  const priorityScore = scoreCandidate({
    institutionCount,
    evidenceCount: candidate.evidenceCount,
    verifiedWebsiteCount: candidate.verifiedWebsiteCount,
    specificity: candidate.specificity,
    sourceUrlCount: sourceUrls.length
  });
  return {
    id: candidate.id,
    name: candidate.name,
    aliases: [...candidate.aliases].sort(),
    normalizedKey: candidate.normalizedKey,
    specificity: candidate.specificity,
    institutionCount,
    evidenceCount: candidate.evidenceCount,
    verifiedWebsiteCount: candidate.verifiedWebsiteCount,
    sourceUrlCount: sourceUrls.length,
    sourceUrls,
    institutions,
    priorityScore,
    priorityTier: priorityTier(priorityScore),
    reviewStatus: 'draft',
    indexable: false,
    eligibleForPublication: false,
    requiredVerificationFields: [
      'courseOverview',
      'eligibility',
      'duration',
      'curriculumOrSubjects',
      'admissionProcess',
      'entranceExams',
      'officialFeeSource',
      'institutionsOffering',
      'careerOutcomes',
      'salaryContext',
      'futureScope',
      'faqs',
      'primarySources',
      'lastVerifiedAt',
      'nextReviewAt'
    ]
  };
}

function scoreCandidate(input) {
  let score = 0;
  score += Math.min(60, input.institutionCount * 5);
  score += Math.min(25, input.verifiedWebsiteCount * 5);
  score += Math.min(15, input.sourceUrlCount * 3);
  score += input.specificity === 'named-course' ? 20 : input.specificity === 'degree-family' ? 10 : 4;
  score += Math.min(10, Math.floor(input.evidenceCount / 2));
  return score;
}

function priorityTier(score) {
  if (score >= 100) return 'P0';
  if (score >= 70) return 'P1';
  if (score >= 40) return 'P2';
  return 'P3';
}

function buildSummary(candidates, rejected, institutions, generatedAt) {
  const specificityCounts = countBy(candidates, candidate => candidate.specificity);
  const tierCounts = countBy(candidates, candidate => candidate.priorityTier);
  return {
    status: 'operations-summary-only',
    generatedAt,
    generatedBy: 'scripts/build-course-candidate-registry.mjs',
    sourceInstitutionCount: institutions.length,
    counts: {
      candidates: candidates.length,
      rejectedLabels: rejected.length,
      priorityP0: tierCounts.P0 || 0,
      priorityP1: tierCounts.P1 || 0,
      priorityP2: tierCounts.P2 || 0,
      priorityP3: tierCounts.P3 || 0,
      namedCourseCandidates: specificityCounts['named-course'] || 0,
      degreeFamilyCandidates: specificityCounts['degree-family'] || 0,
      combinedDegreeFamilyCandidates: specificityCounts['combined-degree-family'] || 0
    },
    publicationBoundary: {
      publicCatalogue: 'data/courses.json',
      candidateCatalogue: 'data/course-candidates.json',
      candidateEntityPages: 0,
      candidateSitemapEntries: 0,
      rule: 'Candidate records remain non-indexable and are never loaded by the public Course Library.'
    },
    topPriority: candidates.slice(0, 50).map(candidate => ({
      id: candidate.id,
      name: candidate.name,
      specificity: candidate.specificity,
      institutionCount: candidate.institutionCount,
      evidenceCount: candidate.evidenceCount,
      verifiedWebsiteCount: candidate.verifiedWebsiteCount,
      priorityTier: candidate.priorityTier,
      priorityScore: candidate.priorityScore
    })),
    rejectedPreview: rejected.slice(0, 50)
  };
}

function selectSourceUrl(institution) {
  const direct = [institution.officialWebsite, institution.sourceUrl, institution.admissionsWebsite]
    .find(value => safeUrl(value));
  if (direct) return direct;
  const link = (institution.officialLinks || []).find(item => safeUrl(typeof item === 'string' ? item : item?.url));
  return typeof link === 'string' ? link : link?.url || '';
}

function isVerifiedInstitutionWebsite(institution) {
  return Boolean(safeUrl(institution.officialWebsite)) && institution.officialWebsiteVerificationStatus !== 'pending';
}

function safeUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function deriveGeneratedAt(institutions) {
  const values = institutions.map(item => item.lastVerifiedAt || item.lastReviewedAt || item.lastReviewed)
    .map(value => Date.parse(value || ''))
    .filter(Number.isFinite);
  return values.length ? new Date(Math.max(...values)).toISOString() : '1970-01-01T00:00:00.000Z';
}

function resolveStableGeneratedAt(previousOutput, nextOutput, timestampPath, now = new Date().toISOString()) {
  const path = Array.isArray(timestampPath) ? timestampPath : [timestampPath];
  const previousTimestamp = getNestedValue(previousOutput, path);

  if (!previousOutput || !previousTimestamp) return now;

  const previousComparable = cloneJson(previousOutput);
  const nextComparable = cloneJson(nextOutput);
  deleteNestedValue(previousComparable, path);
  deleteNestedValue(nextComparable, path);

  return stableJsonStringify(previousComparable) === stableJsonStringify(nextComparable)
    ? previousTimestamp
    : now;
}

function stableJsonStringify(value) {
  return JSON.stringify(sortJsonValue(value));
}

function sortJsonValue(value) {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (!value || typeof value !== 'object') return value;

  return Object.keys(value)
    .sort()
    .reduce((result, key) => {
      result[key] = sortJsonValue(value[key]);
      return result;
    }, {});
}

function getNestedValue(value, path) {
  return path.reduce((current, key) => current?.[key], value);
}

function deleteNestedValue(value, path) {
  if (!value || !path.length) return;
  const parent = path.slice(0, -1).reduce((current, key) => current?.[key], value);
  if (parent && typeof parent === 'object') delete parent[path.at(-1)];
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function countBy(values, makeKey) {
  const output = {};
  for (const value of values) {
    const key = makeKey(value);
    output[key] = (output[key] || 0) + 1;
  }
  return output;
}

function mostSpecific(first, second) {
  const rank = { 'combined-degree-family': 1, 'degree-family': 2, 'named-course': 3 };
  return rank[second] > rank[first] ? second : first;
}

function reject(rawLabel, reason) {
  return { accepted: false, rawLabel, reason };
}

function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value) {
  return normalizeKey(value).replace(/\s+/g, '-');
}

function unique(values) {
  return [...new Set(values)];
}

