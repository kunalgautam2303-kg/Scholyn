import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { buildReviewedCourseExpansion } from '../scripts/course-coverage-200.mjs';
import { readCourseEvidenceReviews } from '../scripts/course-review-evidence.mjs';

const evidenceReviews = new Map(readCourseEvidenceReviews().filter(review => review.status === 'programme-reviewed').map(review => [review.courseId, review]));

const coreFiles = fs.readdirSync(new URL('../content/courses/', import.meta.url))
  .filter((name) => name.endsWith('.json'));

test('Course coverage retains exactly 229 public guides with explicit evidence boundaries', () => {
  const expansion = buildReviewedCourseExpansion();
  assert.equal(coreFiles.length, 10);
  assert.equal(expansion.length, 219);
  assert.equal(coreFiles.length + expansion.length, 229);

  const ids = new Set();
  const normalized = new Set();

  for (const course of expansion) {
    assert.equal(course.schemaVersion, 2);
    assert.equal(course.reviewStatus, 'approved');
    assert.equal(course.indexable, true);
    assert.equal(course.profileComplete, true);
    assert.match(course.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(ids.has(course.id), false, 'duplicate id: ' + course.id);
    ids.add(course.id);

    assert.equal(normalized.has(course.normalizedKey), false, 'duplicate normalized key: ' + course.normalizedKey);
    normalized.add(course.normalizedKey);

    for (const field of ['overview', 'eligibility', 'duration', 'futureScope', 'regulation']) {
      assert.ok(String(course[field] || '').trim().length >= 35, course.id + ': thin ' + field);
    }
    for (const field of ['subjects', 'admissionProcess', 'entranceExams', 'collegesOffering', 'careerOptions']) {
      assert.ok(Array.isArray(course[field]) && course[field].length >= 1, course.id + ': missing ' + field);
    }

    assert.equal(course.faqs.length, 12, course.id + ': FAQ count');
    assert.equal(new Set(course.faqs.map((faq) => faq.question.toLowerCase())).size, 12, course.id + ': FAQ questions');
    assert.equal(new Set(course.faqs.map((faq) => faq.answer.toLowerCase())).size, 12, course.id + ': FAQ answers');
    for (const faq of course.faqs) {
      assert.ok(faq.question.endsWith('?'), course.id + ': malformed FAQ question');
      assert.ok(faq.answer.length >= 45, course.id + ': thin FAQ answer');
    }

    const evidenceReview = evidenceReviews.get(course.id);
    const expectedSources = evidenceReview ? evidenceReview.sourcesChecked.map(source => source.url) : null;
    assert.equal(course.sources.length, expectedSources?.length || 2, course.id + ': source count');
    assert.equal(course.primarySources.length, expectedSources?.length || 2, course.id + ': primary source count');
    if (expectedSources) {
      assert.deepEqual(course.sources.map(source => source.url), expectedSources, course.id + ': declared evidence sources');
      assert.deepEqual(course.primarySources, expectedSources, course.id + ': primary evidence sources');
    }
    for (const source of course.sources) {
      assert.match(source.url, /^https?:\/\//);
      assert.ok(['regulator', 'official', 'official-page', 'official-pdf', 'exam-authority'].includes(source.sourceType));
      assert.ok(Array.isArray(source.claims) && source.claims.length >= 1);
    }

    const programmeReviewed = course.courseSpecificity === 'programme-reviewed';
    assert.equal(course.lastVerifiedAt, evidenceReview?.reviewedAt || (programmeReviewed ? '2026-10-21' : '2026-09-04'));
    assert.equal(course.nextReviewAt, evidenceReview?.nextReviewAt || (programmeReviewed ? '2027-01-21' : '2026-12-03'));
    if (programmeReviewed) {
      assert.match(course.evidenceScope, /not universal national/i);
      const programmeSource = evidenceReview?.sourcesChecked.find(source => source.id === evidenceReview.institution.programmeSourceId);
      assert.ok(programmeSource ? course.primarySources.includes(programmeSource.url) : course.sources.some(source => source.url.includes('nift.ac.in/academics/') || source.url.includes('/academics/programmes/')));
      assert.ok(course.subjects.length >= 4, course.id + ': insufficient reviewed subjects');
      assert.ok(!course.overview.includes('is a source-backed Indian course guide anchored to'), course.id + ': still generic overview');
    }

    for (const prohibited of ['salary', 'salaryContext', 'fees', 'fee', 'annualFee', 'totalFee', 'applicationDates', 'examDate', 'cutoff', 'cutoffs', 'seatCount', 'intake']) {
      assert.equal(Object.hasOwn(course, prohibited), false, course.id + ': volatile field ' + prohibited);
    }
  }
});
