import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const readJson = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const readText = relative => fs.readFileSync(path.join(root, relative), 'utf8');

const relationships = readJson('data/decision-relationships.json');

function assertInternalLink(href, context) {
  assert.equal(typeof href, 'string', `${context}: href must be a string`);
  assert.match(href, /^\/(careers|courses|universities)\//, `${context}: expected Scholyn internal route`);
}

test('decision relationship index is explicit and non-probabilistic', () => {
  assert.equal(relationships.schemaVersion, 1);
  assert.match(relationships.policy, /explicit/i);
  assert.match(relationships.policy, /no semantic|no.*probabilistic/i);
  assert.ok(relationships.summary.exams > 0, 'expected exam entities');
  assert.ok(relationships.summary.careers > 0, 'expected career entities');
  assert.ok(relationships.summary.courses > 0, 'expected course entities');
});

test('career relationship links point only to canonical internal entities', () => {
  for (const [key, career] of Object.entries(relationships.careers)) {
    assertInternalLink(career.href, `${key}: career`);
    for (const exam of career.exams || []) {
      assertInternalLink(exam.href, `${key}: exam ${exam.id}`);
      assert.match(exam.basis || '', /explicit|related-career/i, `${key}: exam relation must record basis`);
    }
    for (const course of career.courses || []) {
      assertInternalLink(course.href, `${key}: course ${course.id}`);
      assert.match(course.basis || '', /explicit/i, `${key}: course relation must record explicit basis`);
    }
  }
});

test('exam relationships preserve unresolved outcomes instead of guessing', () => {
  for (const [id, exam] of Object.entries(relationships.exams)) {
    assertInternalLink(exam.href, `${id}: exam`);
    assert.ok(Array.isArray(exam.unresolvedCourseOrPostNames), `${id}: unresolved outcomes array`);
    for (const career of exam.careers || []) {
      assertInternalLink(career.href, `${id}: career ${career.id}`);
      assert.match(career.basis || '', /exact/i, `${id}: career match must be exact`);
    }
    for (const course of exam.courses || []) {
      assertInternalLink(course.href, `${id}: course ${course.id}`);
      assert.match(course.basis || '', /explicit/i, `${id}: course match must be explicit`);
    }
    for (const institution of exam.institutions || []) {
      assertInternalLink(institution.href, `${id}: institution ${institution.name}`);
    }
  }
});

test('career and exam detail templates load the relationship renderer', () => {
  const careerHtml = readText('careers/details.html');
  const examHtml = readText('careers/exam.html');
  const renderer = readText('assets/js/decision-crosslinks.js');

  assert.match(careerHtml, /decision-crosslinks\.js/);
  assert.match(examHtml, /decision-crosslinks\.js/);
  assert.match(renderer, /decision-relationships\.json/);
  assert.match(renderer, /Connected Exams, Courses & Universities/);
  assert.match(renderer, /Connected Careers, Courses & Institutions/);
});
