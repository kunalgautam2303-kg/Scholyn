import assert from 'node:assert/strict';
import test from 'node:test';

import {
  careerContentIntegrityErrors,
  missingDistinctiveTitleConcepts,
  validateCareerFaqs
} from '../../../scripts/scholyn-seo/career-content-integrity.mjs';

test('accepts career content that substantively covers the role title', () => {
  const errors = careerContentIntegrityErrors({
    title: 'Data Scientist',
    overview: 'A data scientist uses statistics, programming and machine learning to analyse data and communicate evidence-based findings.',
    skills: ['Python', 'Statistics', 'Data modelling', 'Machine learning'],
    pathway: 'Study mathematics, statistics, computer science or a related degree, then build applied data projects.',
    futureScope: 'Data science roles continue to evolve across healthcare, finance, public policy and technology.',
    faqs: [
      {
        question: 'What does a data scientist do?',
        answer: 'A data scientist prepares data, builds analytical models, tests assumptions and explains findings to decision-makers.'
      }
    ]
  });

  assert.deepEqual(errors, []);
});

test('rejects a generic engineering template for a specialist career', () => {
  const errors = careerContentIntegrityErrors({
    title: 'Data Science Engineer',
    overview: 'Data Science Engineer is a professional engineering career focused on innovation, technology, design, development and problem solving.',
    skills: ['Problem Solving', 'Mathematics', 'Programming'],
    pathway: 'Class 12 PCM to B.Tech or B.E. to internship to job.',
    faqs: [
      {
        question: 'What is a Data Science Engineer?',
        answer: 'A specialist who should work with data systems and analytical models.'
      }
    ]
  });

  assert.ok(errors.some((error) => error.includes('generic template')));
});

test('requires multi-concept career titles to be supported by the core content', () => {
  const missing = missingDistinctiveTitleConcepts(
    'Governance Risk Compliance Analyst',
    'Networking Linux ethical hacking incident response and cyber defence.'
  );

  assert.ok(missing.includes('governance'));
  assert.ok(missing.includes('compliance'));
});

test('rejects unrelated numbered guidance embedded in a FAQ answer', () => {
  const errors = validateCareerFaqs([
    {
      question: 'What is this career?',
      answer: 'This is a career pathway. 2. Save primary evidence. Download the current prospectus, information bulletin, fee notice, accreditation entry or outcome disclosure.'
    }
  ]);

  assert.ok(errors.some((error) => error.includes('unrelated numbered guidance')));
});

test('rejects FAQ strings that are statements rather than questions', () => {
  const errors = validateCareerFaqs(['Keep proof before acting.']);
  assert.ok(errors.some((error) => error.includes('not a question')));
});
