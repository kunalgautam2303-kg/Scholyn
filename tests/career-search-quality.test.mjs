import assert from 'node:assert/strict';
import test from 'node:test';

import { loadCollections } from '../scripts/scholyn-seo/data-loader.mjs';
import { renderEntityPage } from '../scripts/scholyn-seo/renderers.mjs';
import {
  validateCareerFaqs,
  validateCareerSearchSnippet
} from '../scripts/scholyn-seo/career-content-integrity.mjs';

// Final-head CI anchor: generated Career output is already synchronized.
const normalize = (value) => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

test('career publication owns each slug once and keeps canonical cross-domain records', async () => {
  const collections = await loadCollections();
  const careers = collections.careers || [];
  assert.ok(careers.length >= 250, 'expected a substantial public Career Library');

  const slugs = careers.map((career) => career.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'public Career slugs must be unique');

  const expectedDomains = new Map([
    ['artificial-intelligence-engineer', 'engineering'],
    ['machine-learning-engineer', 'engineering'],
    ['graphic-designer', 'design'],
    ['risk-analyst', 'finance-banking'],
    ['data-analyst', 'data-science-artificial-intelligence'],
    ['business-analyst', 'management']
  ]);

  for (const [slug, expectedDomain] of expectedDomains) {
    const career = careers.find((item) => item.slug === slug);
    assert.ok(career, `missing canonical career ${slug}`);
    assert.equal(career.domain?.id, expectedDomain, `${slug} should publish from ${expectedDomain}`);
  }
});

test('published Career V2 FAQs are unique and search snippets are clean', async () => {
  const collections = await loadCollections();
  for (const career of collections.careers || []) {
    assert.deepEqual(
      validateCareerFaqs(career.faqs || []),
      [],
      `${career.slug} should not contain duplicated or templated FAQs`
    );
    assert.deepEqual(
      validateCareerSearchSnippet(career, career.title),
      [],
      `${career.slug} should have a concise non-repetitive search snippet`
    );

    const questionKeys = new Set();
    const answerKeys = new Set();
    for (const faq of career.faqs || []) {
      const question = normalize(faq?.question);
      const answer = normalize(faq?.answer);
      if (!question || !answer) continue;
      assert.ok(!questionKeys.has(question), `${career.slug} duplicates FAQ question: ${faq.question}`);
      assert.ok(!answerKeys.has(answer), `${career.slug} duplicates an FAQ answer`);
      questionKeys.add(question);
      answerKeys.add(answer);
    }
  }
});

test('career renderer publishes student-decision sections and search-intent metadata', async () => {
  const collections = await loadCollections();
  const career = (collections.careers || []).find((item) => item.slug === 'artificial-intelligence-engineer');
  assert.ok(career, 'Artificial Intelligence Engineer career must be available');

  const html = renderEntityPage('careers', career, collections);

  assert.match(html, /<title>Artificial Intelligence Engineer Career in India \| Scholyn<\/title>/);
  assert.match(html, /<meta name="description" content="Explore Artificial Intelligence Engineer in India:/);
  assert.match(html, /<h2>After Class 10 and 12<\/h2>/);
  assert.match(html, /<h2>What the work is actually like<\/h2>/);
  assert.match(html, /<h2>Skills to build<\/h2>/);
  assert.match(html, /<h2>Career progression<\/h2>/);
  assert.match(html, /<h2>Career reality check<\/h2>/);
  assert.match(html, /<h2>Future outlook and AI<\/h2>/);
  assert.match(html, /<h2>Student questions about this career<\/h2>/);

  assert.doesNotMatch(html, /— progression through/i);
  assert.doesNotMatch(html, /— .* work focused on/i);
  assert.doesNotMatch(html, /Artificial Intelligence Engineer: Artificial Intelligence Engineer/i);
});

test('career integrity rejects duplicate FAQs and repetitive search snippets', () => {
  const faqErrors = validateCareerFaqs([
    { question: 'What does a Data Scientist do?', answer: 'A data scientist analyses data, tests models and explains evidence to decision-makers.' },
    { question: 'What does a Data Scientist do?', answer: 'A different answer is still attached to the same repeated student question.' },
    { question: 'Which skills matter most?', answer: 'A data scientist analyses data, tests models and explains evidence to decision-makers.' }
  ]);

  assert.ok(faqErrors.some((error) => error.includes('duplicates another question')));
  assert.ok(faqErrors.some((error) => error.includes('duplicates another answer')));

  const metaErrors = validateCareerSearchSnippet({
    metaDescription: 'Data Scientist Data Scientist career guide with repeated wording and generic information about the Data Scientist career.'
  }, 'Data Scientist');

  assert.ok(metaErrors.some((error) => error.includes('repeats the career title')));
});
