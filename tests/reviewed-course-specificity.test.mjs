import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewedCourseExpansion } from '../scripts/course-coverage-200.mjs';
import { readCourseEvidenceReviews } from '../scripts/course-review-evidence.mjs';

const courses = buildReviewedCourseExpansion();
const ids = [
  'b-des-fashion-design',
  'b-des-textile-design',
  'b-des-accessory-design'
];
const reviewed = courses.filter(course => ids.includes(course.id));
const addedReviews = readCourseEvidenceReviews().filter(review => review.status === 'programme-reviewed');

test('programme-reviewed status is limited to original NIFT reviews and explicit evidence records', () => {
  assert.equal(courses.length, 219);
  assert.deepEqual(reviewed.map(course => course.id).sort(), ids.slice().sort());
  assert.deepEqual(courses.filter(course => course.courseSpecificity === 'programme-reviewed').map(course => course.id).sort(), [...ids,...addedReviews.map(review => review.courseId)].sort());
  assert.equal(courses.filter(course => course.overview.includes('is a source-backed Indian course guide anchored to')).length, 216-addedReviews.length);
});

test('reviewed guides carry distinct practical study areas and official evidence boundaries', () => {
  for (const course of reviewed) {
    assert.ok(course.overview.includes('NIFT'), course.id);
    assert.ok(course.evidenceScope.includes('not universal national'), course.id);
    assert.equal(course.sources.length, 2, course.id);
    assert.ok(course.sources.every(source => source.url.startsWith('https://') && source.url.includes('nift.ac.in')), course.id);
    assert.equal(course.sources[0].sourceType, 'official-page');
    assert.equal(course.sources[1].sourceType, 'official-pdf');
    assert.equal(course.lastVerifiedAt, '2026-10-21');
    assert.equal(course.faqs.length, 12);
    assert.ok(course.faqs.every(item => item.answer.length >= 45), course.id);
    assert.ok(course.eligibility.includes('NIFT'), course.id);
    assert.match(course.eligibility, /other|unrelated/i, course.id);
  }
  assert.ok(courses.find(course => course.id === ids[0]).subjects.some(subject => /draping/i.test(subject)));
  assert.ok(courses.find(course => course.id === ids[1]).subjects.some(subject => /weaving/i.test(subject)));
  assert.ok(courses.find(course => course.id === ids[2]).subjects.some(subject => /user research/i.test(subject)));
});

test('framework profiles are not silently promoted to programme-specific status', () => {
  for (const course of courses.filter(item => !ids.includes(item.id) && !addedReviews.some(review => review.courseId === item.id))) {
    assert.equal(course.courseSpecificity, undefined, course.id);
    assert.equal(course.lastVerifiedAt, '2026-09-04', course.id);
  }
});

test('reviewed NIFT profiles use the relocated official 2026 prospectus', () => {
  const prospectus = 'https://nift.ac.in/sites/default/files/2026-08/Admission-Prospectus-2026.pdf';
  for (const course of reviewed) {
    const admissionSource = course.sources.find(source => source.sourceType === 'official-pdf');
    assert.equal(admissionSource.url, prospectus, course.id);
    assert.ok(course.primarySources.includes(prospectus), course.id);
    assert.ok(course.sources.every(source => !source.url.includes('/inline-files/Admission-Prospectus-2026.pdf')), course.id);
  }
});
