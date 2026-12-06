#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { isGovernmentPublicInstitution } from './public-education-policy.mjs';
import { writeJsonWithRetry } from './write-file-retry.mjs';

const coursesPath = 'data/courses.json';
const institutionsPath = 'data/generated/institutions/universities.json';
const outputPath = 'data/generated/courses/government-institution-index.json';

const [coursePayload, institutionPayload, previousOutput] = await Promise.all([
  readJson(coursesPath),
  readJson(institutionsPath),
  readJsonIfExists(outputPath, null)
]);

const courses = Array.isArray(coursePayload) ? coursePayload : coursePayload.courses || [];
const institutions = (Array.isArray(institutionPayload) ? institutionPayload : institutionPayload.universities || [])
  .filter(record => record && record.indexable !== false && isGovernmentPublicInstitution(record));

const courseLookup = new Map();
const courseRows = new Map();

for (const course of courses) {
  const row = {
    courseId: course.id,
    slug: course.slug || course.id,
    name: course.name || course.title || course.id,
    institutions: new Map()
  };
  courseRows.set(course.id, row);

  for (const label of [course.name, course.title, course.normalizedKey, ...(course.aliases || [])]) {
    const key = normalize(label);
    if (!key) continue;
    const bucket = courseLookup.get(key) || new Set();
    bucket.add(course.id);
    courseLookup.set(key, bucket);
  }
}

let rejectedInstitutionCount = 0;
let rejectedProgrammeCount = 0;
let exactProgrammeEvidenceCount = 0;

for (const institution of institutions) {
  if (!eligibleGovernmentInstitution(institution)) {
    rejectedInstitutionCount += 1;
    continue;
  }

  const programmes = collectProgrammes(institution);
  for (const programme of programmes) {
    const label = programmeName(programme);
    const key = normalize(label);
    if (!key) {
      rejectedProgrammeCount += 1;
      continue;
    }

    const matchedCourseIds = courseLookup.get(key);
    if (!matchedCourseIds?.size) continue;

    const sourceUrl = selectProgrammeSource(programme, institution);
    if (!sourceUrl) {
      rejectedProgrammeCount += 1;
      continue;
    }

    exactProgrammeEvidenceCount += 1;
    for (const courseId of matchedCourseIds) {
      const row = courseRows.get(courseId);
      const existing = row.institutions.get(institution.id);
      const candidate = materializeInstitution(institution, programme, sourceUrl);
      if (!existing || evidenceRank(candidate) > evidenceRank(existing)) {
        row.institutions.set(institution.id, candidate);
      }
    }
  }
}

const rows = [...courseRows.values()]
  .map(row => ({
    courseId: row.courseId,
    slug: row.slug,
    name: row.name,
    institutionCount: row.institutions.size,
    institutions: [...row.institutions.values()].sort(sortInstitution)
  }))
  .sort((a, b) => String(a.name).localeCompare(String(b.name), 'en'));

const matchedCourseCount = rows.filter(row => row.institutionCount > 0).length;
const institutionLinkCount = rows.reduce((sum, row) => sum + row.institutionCount, 0);
const generatedAt = resolveStableGeneratedAt(previousOutput, {
  courses: rows,
  matchedCourseCount,
  institutionLinkCount
}, deriveGeneratedAt(institutions));

const output = {
  meta: {
    schemaVersion: 1,
    status: matchedCourseCount === courses.length ? 'verified-government-course-mapping-complete' : 'verified-government-course-mapping-partial',
    generatedAt,
    generatedBy: 'scripts/build-government-course-institution-index.mjs',
    sourceCourses: coursesPath,
    sourceInstitutions: institutionsPath,
    publicationScope: 'government-public-only',
    approvedCourseCount: courses.length,
    matchedCourseCount,
    unmatchedCourseCount: courses.length - matchedCourseCount,
    governmentPublicInstitutionCount: institutions.length,
    institutionLinkCount,
    exactProgrammeEvidenceCount,
    rejectedInstitutionCount,
    rejectedProgrammeCount,
    rules: {
      privateInstitutionsAllowed: false,
      inferredProgrammeOfferingAllowed: false,
      exactProgrammeLabelOrApprovedAliasRequired: true,
      verifiedGovernmentPublicProfileRequired: true,
      currentOfficialSourceRequired: true,
      publicTeachingCampusImplied: false,
      sourceLimitedBoundaryCountsAsFactualCompletion: false
    },
    note: 'Exact course-name or approved-alias associations in canonical government/public institution records. A public university may list an affiliated college programme; these associations do not by themselves verify a government/public teaching campus, current seat availability or other profile facts. Missing matches remain missing.'
  },
  courses: rows
};

await fs.mkdir(path.dirname(outputPath), { recursive: true });
await writeJsonWithRetry(outputPath, output);

console.log(`Government/public Course institution index generated: ${matchedCourseCount}/${courses.length} courses have exact verified institution matches; ${institutionLinkCount} course-institution links published.`);

function eligibleGovernmentInstitution(record) {
  if (!isGovernmentPublicInstitution(record)) return false;
  if (record.indexable === false) return false;
  if (String(record.reviewStatus || '').trim() !== 'official-source-enriched') return false;
  if (String(record.officialWebsiteVerificationStatus || '').trim() === 'pending') return false;
  if (!safeUrl(record.officialWebsite || record.sourceUrl || record.admissionsWebsite)) return false;
  return /^\d{4}-\d{2}-\d{2}/.test(String(record.lastVerifiedAt || record.lastReviewed || '').trim());
}

function collectProgrammes(institution) {
  const values = [
    institution.programs,
    institution.programmes,
    institution.courses,
    institution.coursesOffered,
    institution.academicPrograms,
    institution.academicProgrammes
  ];
  return values.flatMap(value => Array.isArray(value) ? value : value ? [value] : []);
}

function programmeName(programme) {
  if (typeof programme === 'string') return programme;
  if (!programme || typeof programme !== 'object') return '';
  return programme.name || programme.title || programme.course || programme.program || programme.programme || programme.label || '';
}

function selectProgrammeSource(programme, institution) {
  if (programme && typeof programme === 'object') {
    for (const value of [
      programme.officialSourceUrl,
      programme.officialSource,
      programme.sourceUrl,
      programme.url,
      programme.programmeUrl,
      programme.courseUrl,
      programme.admissionsUrl
    ]) {
      const safe = safeUrl(value);
      if (safe) return safe;
    }
  }

  for (const value of [institution.admissionsWebsite, institution.officialWebsite, institution.sourceUrl]) {
    const safe = safeUrl(value);
    if (safe) return safe;
  }
  return '';
}

function materializeInstitution(institution, programme, sourceUrl) {
  const verifiedFields = ['programme'];
  if (safeUrl(institution.officialWebsite)) verifiedFields.push('officialWebsite');
  if (safeUrl(institution.admissionsWebsite)) verifiedFields.push('admissions');
  if (institution.admissionProcess) verifiedFields.push('admissionProcess');
  if (institution.feeSource && safeUrl(typeof institution.feeSource === 'string' ? institution.feeSource : institution.feeSource?.url || institution.feeSource?.sourceUrl)) verifiedFields.push('fees');
  if (institution.scholarships) verifiedFields.push('scholarships');
  if (institution.facilities) verifiedFields.push('facilities');
  if (institution.placement) verifiedFields.push('placements');
  if (institution.contact) verifiedFields.push('contact');
  if (institution.accreditation) verifiedFields.push('accreditation');
  if (institution.ranking || institution.rankings) verifiedFields.push('rankings');

  const programmeHasDirectSource = Boolean(programme && typeof programme === 'object' && [
    programme.officialSourceUrl,
    programme.officialSource,
    programme.sourceUrl,
    programme.url,
    programme.programmeUrl,
    programme.courseUrl,
    programme.admissionsUrl
  ].some(value => safeUrl(value)));

  return {
    verificationScope: 'programme-name-in-public-profile',
    id: institution.id,
    name: institution.name || '',
    type: institution.type || institution.category || '',
    management: institution.management || '',
    city: institution.city || '',
    state: institution.state || '',
    aisheCode: institution.aisheCode || '',
    programme: programmeName(programme),
    officialProgrammeSource: sourceUrl,
    evidenceLevel: programmeHasDirectSource ? 'exact-programme-official-source' : 'verified-government-profile-programme-record',
    officialWebsite: safeUrl(institution.officialWebsite),
    admissionsWebsite: safeUrl(institution.admissionsWebsite),
    lastVerifiedAt: institution.lastVerifiedAt || institution.lastReviewed || '',
    reviewStatus: institution.reviewStatus || '',
    governmentPublicVerified: true,
    verifiedFields: [...new Set(verifiedFields)].sort(),
    detailUrl: `/institutions/details.html?id=${encodeURIComponent(institution.id || '')}`
  };
}

function evidenceRank(record) {
  return record.evidenceLevel === 'exact-programme-official-source' ? 2 : 1;
}

function sortInstitution(a, b) {
  return String(a.name || '').localeCompare(String(b.name || ''), 'en')
    || String(a.state || '').localeCompare(String(b.state || ''), 'en')
    || String(a.id || '').localeCompare(String(b.id || ''), 'en');
}

function normalize(value) {
  let text = String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const deterministicEquivalences = [
    [/bachelor of medicine and bachelor of surgery/g, ' mbbs '],
    [/bachelor of ayurvedic medicine and surgery/g, ' bams '],
    [/bachelor of homoeopathic medicine and surgery/g, ' bhms '],
    [/bachelor of homeopathic medicine and surgery/g, ' bhms '],
    [/bachelor of unani medicine and surgery/g, ' bums '],
    [/bachelor of naturopathy and yogic sciences/g, ' bnys '],
    [/bachelor of dental surgery/g, ' bds '],
    [/bachelor of veterinary science(?: and animal husbandry)?/g, ' bvsc '],
    [/bachelor of physiotherapy/g, ' bpt '],
    [/master of physiotherapy/g, ' mpt '],
    [/bachelor of technology/g, ' btech '],
    [/master of technology/g, ' mtech '],
    [/bachelor of engineering/g, ' be '],
    [/master of engineering/g, ' me '],
    [/bachelor of science/g, ' bsc '],
    [/master of science/g, ' msc '],
    [/bachelor of arts/g, ' ba '],
    [/master of arts/g, ' ma '],
    [/bachelor of commerce/g, ' bcom '],
    [/master of commerce/g, ' mcom '],
    [/bachelor of business administration/g, ' bba '],
    [/master of business administration/g, ' mba '],
    [/bachelor of computer applications/g, ' bca '],
    [/master of computer applications/g, ' mca '],
    [/bachelor of design/g, ' bdes '],
    [/master of design/g, ' mdes '],
    [/bachelor of architecture/g, ' barch '],
    [/master of architecture/g, ' march '],
    [/bachelor of planning/g, ' bplan '],
    [/master of planning/g, ' mplan '],
    [/bachelor of laws?/g, ' llb '],
    [/master of laws?/g, ' llm '],
    [/doctor of medicine/g, ' md '],
    [/master of surgery/g, ' ms '],
    [/master of dental surgery/g, ' mds '],
    [/doctor of philosophy/g, ' phd '],
    [/\bb\s*tech\b/g, ' btech '],
    [/\bm\s*tech\b/g, ' mtech '],
    [/\bb\s*sc\b/g, ' bsc '],
    [/\bm\s*sc\b/g, ' msc '],
    [/\bb\s*com\b/g, ' bcom '],
    [/\bm\s*com\b/g, ' mcom '],
    [/\bb\s*des\b/g, ' bdes '],
    [/\bm\s*des\b/g, ' mdes '],
    [/\bb\s*arch\b/g, ' barch '],
    [/\bm\s*arch\b/g, ' march '],
    [/\bb\s*plan\b/g, ' bplan '],
    [/\bm\s*plan\b/g, ' mplan '],
    [/\bph\s*d\b/g, ' phd '],
    [/\bcomputer science engineering\b/g, ' computer science and engineering '],
    [/\bcse\b/g, ' computer science and engineering '],
    [/\bece\b/g, ' electronics and communication engineering '],
    [/\beee\b/g, ' electrical and electronics engineering ']
  ];

  for (const [pattern, replacement] of deterministicEquivalences) {
    text = text.replace(pattern, replacement);
  }

  return text
    .replace(/\bprogramme\b|\bprogram\b|\bcourse\b|\bdegree\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
  const dates = institutions
    .map(record => Date.parse(record.lastVerifiedAt || record.lastReviewed || ''))
    .filter(Number.isFinite);
  return dates.length ? new Date(Math.max(...dates)).toISOString() : new Date(0).toISOString();
}

function resolveStableGeneratedAt(previous, comparable, fallback) {
  if (!previous?.meta?.generatedAt) return fallback;
  const oldComparable = {
    courses: previous.courses || [],
    matchedCourseCount: previous.meta?.matchedCourseCount || 0,
    institutionLinkCount: previous.meta?.institutionLinkCount || 0
  };
  return JSON.stringify(oldComparable) === JSON.stringify(comparable)
    ? previous.meta.generatedAt
    : fallback;
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function readJsonIfExists(file, fallback) {
  try {
    return await readJson(file);
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}
