import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SEO_CONFIG } from '../../../scripts/scholyn-seo/config.mjs';
import { buildPublicationReports } from '../../../scripts/scholyn-seo/publication-quality.mjs';

const library = JSON.parse(fs.readFileSync('data/questions.json', 'utf8'));
const questions = library.questions || [];

test('Question Library reaches the exact 250-guide production target', () => {
  assert.equal(SEO_CONFIG.productionTargets.questions, 250);
  assert.equal(library.productionTarget, 250);
  assert.equal(questions.length, 250);
  assert.equal(library.approvedQuestionCount, 250);
  assert.equal(library.generatedQuestionCount, 249);
  assert.equal(new Set(questions.map((item) => item.id)).size, 250);
  assert.equal(new Set(questions.map((item) => item.title)).size, 250);
});

test('all 250 Questions pass base and semantic publication quality', () => {
  const reports = buildPublicationReports('questions', questions, SEO_CONFIG.collections.questions);
  assert.equal(reports.length, 250);
  assert.deepEqual(reports.filter((report) => !report.publishable).map((report) => ({ slug: report.slug, errors: report.errors })), []);
});

test('generated Questions are evidence-backed, deep and connected to real Question titles', () => {
  const titleSet = new Set(questions.map((item) => item.title));
  const generated = questions.filter((item) => item.generatedBy === 'question-library-250');
  assert.equal(generated.length, 249);

  for (const item of generated) {
    const directWords = String(item.directAnswer || '').trim().split(/\s+/).filter(Boolean).length;
    assert.ok(directWords >= 40 && directWords <= 80, item.id + ': direct answer length');
    assert.ok((item.steps || []).length >= 7, item.id + ': steps');
    assert.ok((item.exceptions || []).length >= 4, item.id + ': exceptions');
    assert.ok((item.indiaContext || []).length >= 4, item.id + ': India context');
    assert.ok((item.examples || []).length >= 4, item.id + ': examples');
    assert.ok((item.mistakes || []).length >= 6, item.id + ': mistakes');
    assert.ok((item.relatedLinks || []).length >= 3, item.id + ': related links');
    assert.equal((item.relatedQuestions || []).length, 4, item.id + ': related questions');
    assert.ok((item.relatedQuestions || []).every((title) => titleSet.has(title)), item.id + ': related titles exist');
    assert.ok((item.sources || []).length >= 1, item.id + ': sources');
    assert.ok((item.sources || []).every((source) => source.isOfficial === true && /^https?:\/\//.test(source.url)), item.id + ': official source route');
    assert.equal(item.lastVerifiedAt, '2026-09-04');
    assert.equal(item.nextReviewAt, '2027-03-03');
  }
});

test('Question build and strict validation are owned by the canonical pipeline', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.equal(pkg.scripts['content:question-build'], 'node scripts/build-question-library-250.mjs');
  assert.equal(pkg.scripts['content:question-strict'], 'node scripts/validate-question-library.mjs');
  assert.match(pkg.scripts.generate, /content:question-build/);
  assert.match(pkg.scripts.validate, /content:question-strict/);
  assert.match(pkg.scripts.test, /content:question-build/);
});
