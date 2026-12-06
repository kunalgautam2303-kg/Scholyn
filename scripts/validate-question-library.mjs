#!/usr/bin/env node
import fs from 'node:fs/promises';
import { SEO_CONFIG } from './scholyn-seo/config.mjs';
import { qualityReport } from './scholyn-seo/content-quality.mjs';
import { buildPublicationReports } from './scholyn-seo/publication-quality.mjs';

const TARGET = 250;
const file = JSON.parse(await fs.readFile('data/questions.json', 'utf8'));
const questions = Array.isArray(file.questions) ? file.questions : [];
const errors = [];

if (Number(file.productionTarget || 0) !== TARGET) errors.push('Question productionTarget must be 250.');
if (questions.length !== TARGET) errors.push('Question Library must contain exactly 250 profiles; found ' + questions.length + '.');
if (Number(file.approvedQuestionCount || 0) !== TARGET) errors.push('approvedQuestionCount must equal 250.');
if (Number(file.generatedQuestionCount || 0) !== 249) errors.push('generatedQuestionCount must equal 249.');

const ids = questions.map((item) => String(item.id || item.slug || '').trim());
const titles = questions.map((item) => String(item.title || item.question || '').trim().toLowerCase());
if (new Set(ids).size !== questions.length) errors.push('Question ids must be unique.');
if (new Set(titles).size !== questions.length) errors.push('Question titles must be unique.');

const reports = buildPublicationReports('questions', questions, SEO_CONFIG.collections.questions);
for (let i = 0; i < questions.length; i += 1) {
  const question = questions[i];
  const report = reports[i];
  if (!report.publishable) errors.push((question.id || question.slug) + ': ' + report.errors.join('; '));

  const relatedLinks = Array.isArray(question.relatedLinks) ? question.relatedLinks.filter(Boolean) : [];
  if (relatedLinks.length < 3 || relatedLinks.length > 6) errors.push((question.id || question.slug) + ': relatedLinks must contain 3-6 items.');

  const relatedQuestions = Array.isArray(question.relatedQuestions) ? question.relatedQuestions.filter(Boolean) : [];
  if (relatedQuestions.length < 3 || relatedQuestions.length > 6) errors.push((question.id || question.slug) + ': relatedQuestions must contain 3-6 items.');

  if (!String(question.title || question.question || '').trim().endsWith('?')) errors.push((question.id || question.slug) + ': title must end with ?');

  if (question.generatedBy === 'question-library-250') {
    for (const field of ['fees','fee','applicationDates','applicationDate','cutoff','cutOff','salary','salaryRange','seats','seatCount','currentYear','cycleYear']) {
      if (Object.hasOwn(question, field)) errors.push((question.id || question.slug) + ': volatile field must not be stored in stable Question profile: ' + field);
    }
  }
}

const titleSet = new Set(questions.map((item) => String(item.title || item.question || '').trim()));
for (const question of questions) {
  for (const related of question.relatedQuestions || []) {
    if (!titleSet.has(String(related).trim())) errors.push((question.id || question.slug) + ': related question is not a published Question title: ' + related);
  }
}

if (errors.length) {
  console.error('Question Library validation failed with ' + errors.length + ' error(s).');
  errors.slice(0, 100).forEach((error) => console.error('- ' + error));
  if (errors.length > 100) console.error('...and ' + (errors.length - 100) + ' more.');
  process.exit(1);
}

console.log('Question Library validation passed: 250/250 profiles, 249 generated expansion profiles, zero publication rejections.');
