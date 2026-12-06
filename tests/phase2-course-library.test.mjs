import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { SEO_CONFIG } from '../scripts/scholyn-seo/config.mjs';
import { readCandidateStore } from '../scripts/course-candidate-store.mjs';

const catalogue = JSON.parse(fs.readFileSync('data/courses.json', 'utf8'));
const candidates = await readCandidateStore('data/course-candidates.json');

function normalize(value) {
  return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

test('Phase 2 publishes 229 regulator-backed Course V2 profiles', () => {
  const courses = catalogue.courses || [];
  assert.equal(courses.length, 229);
  assert.ok(courses.every((course) => course.schemaVersion === 2));
  assert.ok(courses.every((course) => course.reviewStatus === 'approved' && course.profileComplete === true && course.indexable === true));
  assert.ok(courses.every((course) => Array.isArray(course.sources) && course.sources.length >= 2));
  assert.ok(courses.every((course) => Array.isArray(course.faqs) && course.faqs.length >= 12));
});

test('Course V2 does not require fabricated national salary, fees, cutoffs or seats', () => {
  for (const course of catalogue.courses || []) {
    for (const field of ['salary','salaryContext','fees','fee','annualFee','totalFee','cutoff','cutoffs','seatCount','intake','applicationDates','examDate']) {
      assert.equal(course[field], undefined, `${course.id} must keep volatile ${field} outside the stable national profile`);
    }
  }
  const required = SEO_CONFIG.collections.courses.requiredSections;
  assert.equal(SEO_CONFIG.collections.courses.minWordCount, 0);
  assert.equal(required.includes('salary'), false);
  assert.equal(required.includes('fees'), false);
  assert.ok(required.includes('regulation'));
  assert.ok(required.includes('sources'));
});

test('approved public courses are removed from the internal candidate queue', () => {
  const candidateKeys = new Set((candidates.candidates || []).map((item) => normalize(item.normalizedKey || item.name)));
  for (const course of catalogue.courses || []) {
    for (const value of [course.name, course.normalizedKey, ...(course.aliases || [])]) {
      assert.equal(candidateKeys.has(normalize(value)), false, `${course.id} still has an internal candidate alias`);
    }
  }
  assert.equal(candidates.meta?.approvedPublicCourseCount, 229);
  assert.ok(Number(candidates.meta?.promotedCandidateCount || 0) > 0);
});

test('Phase 2 Course Library keeps public and internal publication boundaries explicit', () => {
  assert.equal(catalogue.meta?.status, 'approved-public-catalogue');
  assert.equal(catalogue.meta?.schemaVersion, 2);
  assert.ok((candidates.candidates || []).every((candidate) => candidate.indexable === false && candidate.eligibleForPublication === false));
  assert.ok((candidates.promotions || []).every((item) => item.courseId && item.candidateId));
});
