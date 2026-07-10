#!/usr/bin/env node
import fs from 'node:fs/promises';

const publicCatalogue = JSON.parse(await fs.readFile('data/courses.json', 'utf8'));
const candidateCatalogue = JSON.parse(await fs.readFile('data/course-candidates.json', 'utf8'));
const summary = JSON.parse(await fs.readFile('data/course-candidate-summary.json', 'utf8'));
const publicCourses = Array.isArray(publicCatalogue) ? publicCatalogue : publicCatalogue.courses || [];
const candidates = candidateCatalogue.candidates || [];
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

if (summary.status !== 'operations-summary-only') errors.push('Course candidate summary status is invalid.');
if (summary.counts?.candidates !== candidates.length) errors.push('Summary candidate count does not match candidate catalogue.');
const tierTotal = ['P0', 'P1', 'P2', 'P3'].reduce((sum, tier) => sum + Number(summary.counts?.[`priority${tier}`] || 0), 0);
if (tierTotal !== candidates.length) errors.push('Summary priority tier counts do not cover every candidate.');
if (summary.publicationBoundary?.candidateEntityPages !== 0) errors.push('Candidate entity page count must remain zero.');
if (summary.publicationBoundary?.candidateSitemapEntries !== 0) errors.push('Candidate sitemap count must remain zero.');
if (publicCourses.some(course => keys.has(String(course.normalizedKey || '').trim()))) errors.push('A public course duplicates an internal candidate normalizedKey.');

const publicCourseDataText = JSON.stringify(publicCourses);
if (/course-candidates\.json/.test(publicCourseDataText)) errors.push('Public course records must not reference the internal candidate file.');

console.log(`Course catalogue validation: ${publicCourses.length} approved public courses; ${candidates.length} internal candidates.`);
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
