import assert from 'node:assert/strict';
import test from 'node:test';

import { isGovernmentPublicExam } from '../scripts/public-education-policy.mjs';

const AUDIT_ONLY_PUBLIC_EXAMS = [
  'auditions',
  'b-voc-admissions',
  'cybersecurity-certifications',
  'sports-trials',
  'university-entrance-exams',
  'university-entrance-tests'
];

test('government/public Exam policy survives semantic audit field reduction', () => {
  for (const slug of AUDIT_ONLY_PUBLIC_EXAMS) {
    assert.equal(
      isGovernmentPublicExam({ slug, title: slug }),
      true,
      `${slug} must remain public when semantic audit records retain only slug/title`
    );
  }
});

test('private exam identifiers are not made public by the audit compatibility list', () => {
  for (const slug of ['bitsat', 'viteee', 'srmjeee', 'manipal-met', 'private-design-tests']) {
    assert.equal(isGovernmentPublicExam({ slug, title: slug }), false);
  }
});
