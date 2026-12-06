import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const root = path.resolve(process.cwd());
const dataDir = path.join(root, 'data');
const trustedStatuses = new Set(['approved', 'verified', 'published', 'final', 'official-source-enriched']);
const authoritativeTypes = new Set([
  'official',
  'government',
  'regulator',
  'professional-body',
  'official-institute',
  'official-university',
  'occupational-authority'
]);

const genericPhrases = [
  'is a professional pathway in',
  'focused on practical skills problem solving and career growth',
  'a structured career path multiple job options',
  'private companies startups consulting firms government bodies',
  'leading central universities',
  'institute admission process',
  'scope for specialization'
];

const forbiddenRuntimeTokens = [
  'function makeFallbackCareer',
  'function getDomainTemplate',
  'function makeAutoCareer40',
  'function getAutoTemplate40'
];

const designSentinels = {
  'graphic-designer': ['typography', 'visual'],
  'communication-designer': ['communication', 'media'],
  'ui-designer': ['interface', 'design system'],
  'ux-designer': ['user research', 'usability'],
  'product-designer': ['ergonomics', 'prototype'],
  'industrial-designer': ['manufactur', 'cad'],
  'fashion-designer': ['garment', 'drap'],
  'textile-designer': ['weave', 'fabric'],
  'interior-designer': ['space planning', 'material'],
  'furniture-designer': ['ergonomics', 'joinery'],
  'animation-designer': ['storyboard', 'timing'],
  'game-designer': ['mechanic', 'play-test'],
  'vfx-artist': ['composit', 'shot'],
  'film-maker': ['film', 'production'],
  photographer: ['camera', 'lighting'],
  'jewellery-designer': ['jewellery', 'wearab'],
  'transportation-designer': ['mobility', 'vehicle'],
  'exhibition-designer': ['spatial', 'visitor'],
  'service-designer': ['service blueprint', 'system'],
  'design-researcher': ['research', 'evidence'],
  'ux-researcher': ['participant', 'research'],
  'motion-graphics-designer': ['motion', 'typography'],
  'interaction-designer': ['interaction', 'behaviour'],
  'web-designer': ['responsive', 'accessibility'],
  'toy-designer': ['play', 'safety']
};

async function readText(file) {
  return fs.readFile(path.join(root, file), 'utf8');
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
}

function fail(message) {
  throw new Error(`[career-library-trust] ${message}`);
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(value) {
  return new Set(normalize(value).split(' ').filter(token => token.length > 3));
}

function jaccard(a, b) {
  const first = tokenSet(a);
  const second = tokenSet(b);
  if (!first.size || !second.size) return 0;
  let intersection = 0;
  for (const token of first) if (second.has(token)) intersection += 1;
  const union = first.size + second.size - intersection;
  return union ? intersection / union : 0;
}

function sourceIsAuthoritative(source) {
  if (!source?.url) return false;
  if (authoritativeTypes.has(String(source.sourceType || '').toLowerCase())) return true;
  try {
    const host = new URL(source.url).hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in') || host.endsWith('.gov') || host.endsWith('.edu') || host.endsWith('.ac.in');
  } catch {
    return false;
  }
}

function combinedCareerText(career) {
  return [
    career.overview,
    career.whyChoose,
    career.eligibility,
    career.educationPath,
    ...(career.dailyWork || []),
    ...(career.skills || []),
    career.workEnvironment,
    ...(career.employerTypes || career.recruiters || []),
    ...(career.careerOpportunities || [])
  ].filter(Boolean).join(' ');
}

function validateTrustedCareer(career, context) {
  if (career.profileComplete !== true) fail(`${context}: profileComplete must be true.`);
  if (!trustedStatuses.has(String(career.reviewStatus || '').toLowerCase())) fail(`${context}: missing trusted reviewStatus.`);
  if (String(career.overview || '').trim().length < 120) fail(`${context}: overview is too short to be role-specific.`);
  if (String(career.educationPath || '').trim().length < 30) fail(`${context}: educationPath is too short.`);
  if (!Array.isArray(career.dailyWork) || career.dailyWork.length < 3) fail(`${context}: at least three role-specific work activities are required.`);
  if (!Array.isArray(career.skills) || career.skills.length < 4) fail(`${context}: at least four role-specific skills are required.`);
  if (!Array.isArray(career.sources) || !career.sources.some(sourceIsAuthoritative)) fail(`${context}: at least one authoritative source is required.`);
  if (!career.lastVerifiedAt || !career.nextReviewAt) fail(`${context}: verification and next-review dates are required.`);
  if (career.salary && !career.salary.sourceUrl) fail(`${context}: salary values require salary.sourceUrl; otherwise omit salary.`);

  const text = normalize(combinedCareerText(career));
  for (const phrase of genericPhrases) {
    if (text.includes(normalize(phrase))) fail(`${context}: contains retired generic-template phrase: ${phrase}`);
  }
}

async function validateRuntime() {
  const detailRuntime = await readText('assets/js/career-details.js');
  const legacyRuntime = await readText('assets/js/career-40-renderer.js');
  const detailsHtml = await readText('careers/details.html');
  const enrichment = await readText('scripts/enrich-career-library.js');
  const completion = await readText('scripts/complete-career-data.js');

  for (const token of forbiddenRuntimeTokens) {
    if (detailRuntime.includes(token) || legacyRuntime.includes(token)) fail(`retired runtime generator is present: ${token}`);
  }
  if (detailsHtml.includes('career-40-renderer.js')) fail('careers/details.html must not load the retired 40-section generator.');
  if (!detailRuntime.includes('isCareerProfileVetted')) fail('career-details.js must fail closed through isCareerProfileVetted().');
  if (!detailRuntime.includes('Not published until verified')) fail('career-details.js must explicitly withhold unverified facts.');
  if (!enrichment.includes('RETIRED') || !completion.includes('RETIRED')) fail('legacy career completion generators must remain retired.');
}

async function validateDesignCohort() {
  const list = await readJson('data/design.json');
  const details = await readJson('data/design-details.json');
  const expected = list.careers || [];
  const actual = details.careers || [];

  if (expected.length !== 25) fail(`Design inventory changed unexpectedly: expected 25 titles, found ${expected.length}.`);
  if (actual.length !== expected.length) fail(`Every Design title must have a trusted profile: ${actual.length}/${expected.length}.`);

  const actualById = new Map(actual.map(career => [career.id, career]));
  for (const item of expected) {
    const career = actualById.get(item.id);
    if (!career) fail(`Design profile missing for ${item.id}.`);
    if (career.name !== item.name) fail(`Design profile name mismatch for ${item.id}: ${career.name} vs ${item.name}.`);
    validateTrustedCareer(career, `Design/${item.id}`);

    const required = designSentinels[item.id] || [];
    const text = normalize(combinedCareerText(career));
    for (const concept of required) {
      if (!text.includes(normalize(concept))) fail(`Design/${item.id}: missing career-specific concept "${concept}".`);
    }
  }

  for (let i = 0; i < actual.length; i += 1) {
    for (let j = i + 1; j < actual.length; j += 1) {
      const first = actual[i];
      const second = actual[j];
      const overviewScore = jaccard(first.overview, second.overview);
      const workScore = jaccard((first.dailyWork || []).join(' '), (second.dailyWork || []).join(' '));
      if (overviewScore >= 0.72) fail(`Design overviews are too similar: ${first.id} vs ${second.id} (${overviewScore.toFixed(2)}).`);
      if (workScore >= 0.78) fail(`Design work activities are too similar: ${first.id} vs ${second.id} (${workScore.toFixed(2)}).`);
    }
  }

  const sourceHosts = new Set();
  for (const career of actual) {
    for (const source of career.sources || []) {
      try { sourceHosts.add(new URL(source.url).hostname.toLowerCase()); } catch {}
    }
  }

  console.log(`Career Library trust validation: ${actual.length}/${expected.length} Design careers have distinct, sourced profiles.`);
  console.log(`Authoritative Design source hosts: ${[...sourceHosts].sort().join(', ')}`);
}

await validateRuntime();
await validateDesignCohort();
console.log('Career Library trust validation passed.');
