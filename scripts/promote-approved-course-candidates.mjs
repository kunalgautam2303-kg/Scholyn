#!/usr/bin/env node
import fs from 'node:fs';
import { readCandidateStore, writeCandidateStore } from './course-candidate-store.mjs';
import { writeJsonSyncWithRetry } from './write-file-retry.mjs';

const coursesFile = 'data/courses.json';
const candidatesFile = 'data/course-candidates.json';
const summaryFile = 'data/course-candidate-summary.json';

const catalogue = JSON.parse(fs.readFileSync(coursesFile, 'utf8'));
const payload = await readCandidateStore(candidatesFile);
const summary = JSON.parse(fs.readFileSync(summaryFile, 'utf8'));

const publicCourses = Array.isArray(catalogue.courses) ? catalogue.courses : [];
const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];

const publicKeyToId = new Map();
for (const course of publicCourses) {
  for (const value of [course.name, course.normalizedKey, ...(course.aliases || [])]) {
    const key = normalize(value);
    if (key) publicKeyToId.set(key, course.id);
  }
}

const promoted = [];
const remaining = [];
for (const candidate of candidates) {
  const keys = [candidate.normalizedKey, candidate.name, candidate.id].map(normalize).filter(Boolean);
  const courseId = keys.map((key) => publicKeyToId.get(key)).find(Boolean);
  if (courseId) promoted.push({ candidateId: candidate.id, candidateName: candidate.name, courseId });
  else remaining.push(candidate);
}

payload.candidates = remaining;
payload.meta = {
  ...(payload.meta || {}),
  candidateCount: remaining.length,
  approvedPublicCourseCount: publicCourses.length,
  promotedCandidateCount: promoted.length,
  promotionRule: 'Exact normalized course name/alias matches are removed from the internal candidate queue after an approved public profile exists.'
};
payload.promotions = promoted.sort((a,b) => a.courseId.localeCompare(b.courseId) || a.candidateId.localeCompare(b.candidateId));

const priority = { P0: 0, P1: 0, P2: 0, P3: 0 };
let named = 0;
let degree = 0;
let combined = 0;
for (const candidate of remaining) {
  if (priority[candidate.priorityTier] !== undefined) priority[candidate.priorityTier] += 1;
  if (candidate.specificity === 'named-course') named += 1;
  if (candidate.specificity === 'degree-family') degree += 1;
  if (candidate.specificity === 'combined-degree-family') combined += 1;
}

const remainingIds = new Set(remaining.map((candidate) => candidate.id));
summary.topPriority = (summary.topPriority || []).filter((candidate) => remainingIds.has(candidate.id));
summary.counts = {
  ...(summary.counts || {}),
  candidates: remaining.length,
  priorityP0: priority.P0,
  priorityP1: priority.P1,
  priorityP2: priority.P2,
  priorityP3: priority.P3,
  namedCourseCandidates: named,
  degreeFamilyCandidates: degree,
  combinedDegreeFamilyCandidates: combined,
  approvedPublicCourses: publicCourses.length,
  promotedCandidateAliases: promoted.length
};
summary.publicationBoundary = {
  ...(summary.publicationBoundary || {}),
  approvedPublicCourses: publicCourses.length,
  promotedCandidateAliases: promoted.length,
  rule: 'Approved public course profiles are removed from the internal candidate queue by exact normalized name/alias match. Remaining candidates stay non-indexable.'
};
summary.promotedToPublic = payload.promotions.slice(0, 100);

await writeCandidateStore(payload, { file: candidatesFile });
writeJsonSyncWithRetry(summaryFile, summary);
console.log(`Course promotion complete: ${publicCourses.length} approved public courses; ${promoted.length} candidate alias(es) promoted; ${remaining.length} internal candidates remain.`);

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
