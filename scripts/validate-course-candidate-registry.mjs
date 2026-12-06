#!/usr/bin/env node
import fs from 'node:fs/promises';
import { readCandidateStore } from './course-candidate-store.mjs';

const publicCatalogue = JSON.parse(await fs.readFile('data/courses.json', 'utf8'));
const candidateCatalogue = await readCandidateStore('data/course-candidates.json');
const summary = JSON.parse(await fs.readFile('data/course-candidate-summary.json', 'utf8'));
const discoveryIndex = JSON.parse(await fs.readFile('data/generated/courses/discovery-index.json', 'utf8'));
const publicCourses = Array.isArray(publicCatalogue) ? publicCatalogue : publicCatalogue.courses || [];
const candidates = candidateCatalogue.candidates || [];
const discoveryCourses = discoveryIndex.courses || [];
const errors = [];
const ids = new Set();
const keys = new Set();
const allowedSpecificity = new Set(['named-course', 'degree-family', 'combined-degree-family']);
const allowedTiers = new Set(['P0', 'P1', 'P2', 'P3']);

for (const course of publicCourses) {
  const label = course.id || course.name || '(unknown public course)';
  if (!course.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(course.id)) errors.push(`${label}: invalid public course id.`);
  if (course.indexable !== true) errors.push(`${label}: approved public course must be indexable=true.`);
  if (course.reviewStatus !== 'approved') errors.push(`${label}: public course reviewStatus must be approved.`);
  for (const field of ['name', 'overview', 'eligibility', 'duration', 'admissionProcess', 'lastVerifiedAt', 'nextReviewAt']) {
    if (!hasValue(course[field])) errors.push(`${label}: missing required public field ${field}.`);
  }
  if (!hasValue(course.primarySources) && !hasValue(course.officialLinks)) errors.push(`${label}: missing primarySources/officialLinks.`);
}

for (const candidate of candidates) {
  const label = candidate.id || candidate.name || '(unknown candidate)';
  if (!candidate.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate.id)) errors.push(`${label}: invalid candidate id.`);
  if (ids.has(candidate.id)) errors.push(`${label}: duplicate candidate id.`);
  ids.add(candidate.id);
  if (!candidate.normalizedKey) errors.push(`${label}: missing normalizedKey.`);
  if (keys.has(candidate.normalizedKey)) errors.push(`${label}: duplicate normalizedKey ${candidate.normalizedKey}.`);
  keys.add(candidate.normalizedKey);
  if (!candidate.name) errors.push(`${label}: missing name.`);
  if (!allowedSpecificity.has(candidate.specificity)) errors.push(`${label}: invalid specificity ${candidate.specificity}.`);
  if (!allowedTiers.has(candidate.priorityTier)) errors.push(`${label}: invalid priority tier ${candidate.priorityTier}.`);
  if (candidate.reviewStatus !== 'draft') errors.push(`${label}: candidate reviewStatus must be draft.`);
  if (candidate.indexable !== false) errors.push(`${label}: candidate must remain indexable=false.`);
  if (candidate.eligibleForPublication !== false) errors.push(`${label}: candidate must remain ineligible for publication.`);
  if (!Number.isInteger(candidate.institutionCount) || candidate.institutionCount < 1) errors.push(`${label}: institutionCount must be at least 1.`);
  if (!Number.isInteger(candidate.evidenceCount) || candidate.evidenceCount < candidate.institutionCount) errors.push(`${label}: evidenceCount is invalid.`);
  if (!Array.isArray(candidate.institutions) || candidate.institutions.length < 1) errors.push(`${label}: missing institution evidence.`);
  if (!Array.isArray(candidate.requiredVerificationFields) || candidate.requiredVerificationFields.length < 10) errors.push(`${label}: verification checklist is incomplete.`);
  if (candidate.institutions?.some(item => !item.name || !item.id)) errors.push(`${label}: institution evidence requires id and name.`);
  if (candidate.sourceUrls?.some(url => !/^https?:\/\//.test(url))) errors.push(`${label}: unsafe source URL.`);
  for (const key of ['annualFee', 'fees', 'salary', 'cutoff', 'ranking', 'placementRate', 'approvedIntake', 'seatCount']) {
    if (Object.hasOwn(candidate, key)) errors.push(`${label}: volatile field ${key} must not exist in candidate records.`);
  }
}

if (candidateCatalogue.meta?.candidateCount !== candidates.length) errors.push('Candidate metadata count does not match candidate catalogue.');
if (candidateCatalogue.meta?.approvedPublicCourseCount !== publicCourses.length) errors.push('Candidate metadata approvedPublicCourseCount does not match public catalogue.');
if (candidateCatalogue.meta?.promotedCandidateCount !== (candidateCatalogue.promotions || []).length) errors.push('Candidate metadata promotedCandidateCount does not match promotions.');
if (summary.counts?.approvedPublicCourses !== publicCourses.length) errors.push(`Summary approvedPublicCourses must match approved public courses (expected ${publicCourses.length}, found ${summary.counts?.approvedPublicCourses ?? 'missing'}).`);
if (summary.publicationBoundary?.approvedPublicCourses !== publicCourses.length) errors.push('Summary publicationBoundary approvedPublicCourses must match the approved catalogue.');
if (summary.counts?.promotedCandidateAliases !== (candidateCatalogue.promotions || []).length) errors.push('Summary promotedCandidateAliases must match candidate promotions length.');
if (summary.status !== 'operations-summary-only') errors.push('Course candidate summary status is invalid.');
if (summary.counts?.candidates !== candidates.length) errors.push('Summary candidate count does not match candidate catalogue.');
const tierTotal = ['P0', 'P1', 'P2', 'P3'].reduce((sum, tier) => sum + Number(summary.counts?.[`priority${tier}`] || 0), 0);
if (tierTotal !== candidates.length) errors.push('Summary priority tier counts do not cover every candidate.');
if (summary.publicationBoundary?.candidateEntityPages !== 0) errors.push('Candidate entity page count must remain zero.');
if (summary.publicationBoundary?.candidateSitemapEntries !== 0) errors.push('Candidate sitemap count must remain zero.');
if (publicCourses.some(course => keys.has(String(course.normalizedKey || '').trim()))) errors.push('A public course duplicates an internal candidate normalizedKey.');

const publicCourseDataText = JSON.stringify(publicCourses);
if (/course-candidates\.json/.test(publicCourseDataText)) errors.push('Public course records must not reference the internal candidate file.');

if (discoveryIndex.meta?.status !== 'discovery-only') errors.push('Public course discovery status must be discovery-only.');
if (discoveryIndex.meta?.reviewedGuideCount !== publicCourses.length) errors.push('Public course discovery reviewedGuideCount must match the approved catalogue.');
if (!Array.isArray(discoveryCourses) || discoveryCourses.length < 1) errors.push('Public course discovery must contain evidence-backed entries.');
const approvedKeys = new Set(publicCourses.flatMap(course => [course.name, course.normalizedKey, ...(course.aliases || [])]).map(normalizeKey).filter(Boolean));
for (const item of discoveryCourses) {
  const label = item.id || item.name || '(unknown discovery item)';
  if (!item.name || !item.id) errors.push(`${label}: discovery entry requires id and name.`);
  if (!Number.isInteger(item.institutionCount) || item.institutionCount < 1) errors.push(`${label}: discovery institutionCount is invalid.`);
  if (!Number.isInteger(item.verifiedWebsiteCount) || item.verifiedWebsiteCount < 1) errors.push(`${label}: discovery entry requires verified institution website evidence.`);
  if (approvedKeys.has(normalizeKey(item.name))) errors.push(`${label}: reviewed course must not be duplicated in discovery-only entries.`);
  for (const prohibited of ['sourceUrls', 'institutions', 'indexable', 'eligibleForPublication', 'requiredVerificationFields']) {
    if (Object.hasOwn(item, prohibited)) errors.push(`${label}: internal field ${prohibited} leaked into public course discovery.`);
  }
}

console.log(`Course catalogue validation: ${publicCourses.length} approved public courses; ${discoveryCourses.length} discovery-only course names; ${candidates.length} internal candidates.`);
if (errors.length) {
  console.error('Course candidate registry validation failed:');
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  process.exit(1);
}
console.log('Course candidate registry validation passed.');

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return String(value || '').trim().length > 0;
}


function normalizeKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
