#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const index = JSON.parse(fs.readFileSync(path.join(dataDir, 'careers.json'), 'utf8'));
const trustedStatuses = new Set(['approved','verified','published','final','official-source-enriched']);
const authoritativeTypes = new Set(['official','government','regulator','professional-body','official-institute','official-university','occupational-authority']);
const errors = [];
let total = 0;

function norm(value) {
  return String(value || '').toLowerCase().replace(/https?:\/\/\S+/g,' ').replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
}
function iso(value) { return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')); }
function list(value) { return Array.isArray(value) ? value.filter(Boolean) : []; }
function text(value) { return String(value || '').replace(/\s+/g,' ').trim(); }
function sourceObject(source) {
  if (Array.isArray(source)) {
    const [,name,url,sourceType,note] = source;
    return {name,url,sourceType,note};
  }
  return source && typeof source === 'object' ? source : null;
}
function authoritative(source) {
  const item = sourceObject(source);
  if (!item?.url) return false;
  if (authoritativeTypes.has(String(item.sourceType || '').toLowerCase())) return true;
  try {
    const host = new URL(item.url).hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in') || host.endsWith('.gov') || host.endsWith('.ac.in') || host.endsWith('.edu');
  } catch {
    return false;
  }
}
function fail(message) { errors.push(message); }
function requireText(value, min, message) {
  if (text(value).length < min) fail(message);
}
function requireList(value, min, message) {
  if (list(value).length < min) fail(message);
}

for (const domain of index.domains || []) {
  const id = String(domain.id || '').trim();
  const file = String(domain.file || '').trim();
  if (!id) fail('Career domain is missing id.');
  if (!file) fail(`Career domain ${id || '(unknown)'} is missing source file.`);
  if (!id || !file) continue;

  const listFile = path.join(dataDir, file);
  const detailFile = path.join(dataDir, `${id}-details.json`);
  if (!fs.existsSync(listFile)) { fail(`${id}: missing list file.`); continue; }
  if (!fs.existsSync(detailFile)) { fail(`${id}: missing detail file.`); continue; }

  const listDoc = JSON.parse(fs.readFileSync(listFile, 'utf8'));
  const detailDoc = JSON.parse(fs.readFileSync(detailFile, 'utf8'));
  const expected = Array.isArray(listDoc.careers) ? listDoc.careers : [];
  const actual = Array.isArray(detailDoc.careers) ? detailDoc.careers : [];
  const actualById = new Map(actual.map((career) => [career.id, career]));

  if (detailDoc.schemaVersion !== 2) fail(`${id}: detail document schemaVersion must be 2.`);
  if (!trustedStatuses.has(String(detailDoc.reviewStatus || '').toLowerCase())) fail(`${id}: detail document requires trusted reviewStatus.`);
  if (!iso(detailDoc.lastVerifiedAt) || !iso(detailDoc.nextReviewAt) || detailDoc.nextReviewAt <= detailDoc.lastVerifiedAt) {
    fail(`${id}: detail document requires valid verification and next-review dates.`);
  }
  if (actual.length !== expected.length) fail(`${id}: list/detail count mismatch ${expected.length}/${actual.length}.`);

  const overviewSeen = new Map();
  const workSeen = new Map();
  const whySeen = new Map();

  for (const item of expected) {
    const career = actualById.get(item.id);
    if (!career) { fail(`${id}/${item.id}: detail profile missing.`); continue; }
    total += 1;
    const context = `${id}/${item.id}`;

    if (career.schemaVersion !== 2) fail(`${context}: schemaVersion must be 2.`);
    if (career.name !== item.name) fail(`${context}: name mismatch.`);
    if (career.profileComplete !== true) fail(`${context}: profileComplete must be true.`);
    if (!trustedStatuses.has(String(career.reviewStatus || '').toLowerCase())) fail(`${context}: trusted reviewStatus required.`);
    if (!iso(career.lastVerifiedAt) || !iso(career.nextReviewAt) || career.nextReviewAt <= career.lastVerifiedAt) {
      fail(`${context}: valid verification and next-review dates required.`);
    }

    requireText(career.focus, 12, `${context}: explicit role focus is required.`);
    requireText(career.overview, 120, `${context}: overview is too thin.`);
    requireText(career.whyChoose, 80, `${context}: whyChoose is too thin.`);
    requireText(career.eligibility, 20, `${context}: eligibility is too thin.`);
    requireText(career.educationPath, 40, `${context}: educationPath is too thin.`);
    requireText(career.workEnvironment, 80, `${context}: workEnvironment is too thin.`);
    requireText(career.futureScope, 80, `${context}: futureScope is too thin.`);
    requireText(career.aiImpact, 80, `${context}: aiImpact is too thin.`);

    requireList(career.dailyWork, 3, `${context}: at least three dailyWork activities required.`);
    requireList(career.skills, 4, `${context}: at least four flat skills required.`);

    const fit = career.fit || {};
    requireList(fit.suitedFor, 3, `${context}: fit.suitedFor requires at least three signals.`);
    requireList(fit.mayNotSuitIf, 2, `${context}: fit.mayNotSuitIf requires at least two reconsider signals.`);

    const school = career.schoolPathway || {};
    requireList(school.afterClass10, 2, `${context}: schoolPathway.afterClass10 requires at least two guidance points.`);
    requireList(school.class11And12Subjects, 1, `${context}: schoolPathway.class11And12Subjects is required.`);
    requireList(school.afterClass12Routes, 1, `${context}: schoolPathway.afterClass12Routes is required.`);
    if (!school.streamEligibility || typeof school.streamEligibility !== 'object') fail(`${context}: schoolPathway.streamEligibility is required.`);

    const education = career.education || {};
    requireText(education.minimumQualification, 20, `${context}: education.minimumQualification is too thin.`);
    requireList(education.recommendedRoutes, 1, `${context}: education.recommendedRoutes is required.`);
    requireText(education.trainingAndLicensing, 40, `${context}: education.trainingAndLicensing is too thin.`);

    const work = career.work || {};
    requireList(work.responsibilities, 5, `${context}: work.responsibilities requires at least five role-specific activities.`);
    requireList(work.typicalDay, 3, `${context}: work.typicalDay requires at least three steps.`);

    const skills = career.skillProfile || {};
    requireList(skills.technical, 3, `${context}: skillProfile.technical requires at least three skills.`);
    requireList(skills.coreKnowledge, 2, `${context}: skillProfile.coreKnowledge requires at least two areas.`);
    requireList(skills.softSkills, 2, `${context}: skillProfile.softSkills requires at least two skills.`);
    requireList(skills.emergingSkills, 2, `${context}: skillProfile.emergingSkills requires at least two skills.`);

    const progression = career.progression || {};
    requireList(progression.entryRoles, 1, `${context}: progression.entryRoles is required.`);
    requireList(progression.midCareerRoles, 1, `${context}: progression.midCareerRoles is required.`);
    requireList(progression.seniorRoles, 1, `${context}: progression.seniorRoles is required.`);
    requireList(progression.specialistTracks, 1, `${context}: progression.specialistTracks is required.`);

    const employment = career.employment || {};
    requireList(employment.industries, 1, `${context}: employment.industries is required.`);
    requireList(employment.employerTypes, 2, `${context}: employment.employerTypes requires at least two types.`);

    const future = career.future || {};
    requireText(future.demand, 80, `${context}: future.demand is too thin.`);
    requireText(future.aiImpact, 80, `${context}: future.aiImpact is too thin.`);
    requireList(future.skillsToBuildForAI, 2, `${context}: future.skillsToBuildForAI requires at least two skills.`);

    const reality = career.reality || {};
    requireList(reality.advantages, 2, `${context}: reality.advantages requires at least two points.`);
    requireList(reality.challenges, 2, `${context}: reality.challenges requires at least two points.`);
    requireList(reality.entryBarriers, 1, `${context}: reality.entryBarriers is required.`);
    requireList(reality.commonMisconceptions, 2, `${context}: reality.commonMisconceptions requires at least two points.`);

    const comparisons = career.comparisons || {};
    if (expected.length > 1) requireList(comparisons.similarCareers, 1, `${context}: comparisons.similarCareers is required when the domain has adjacent careers.`);
    requireList(comparisons.comparisonNotes, 1, `${context}: comparisons.comparisonNotes is required.`);

    const faqs = list(career.faqs);
    if (faqs.length < 12) fail(`${context}: at least 12 career-specific FAQs are required.`);
    const faqQuestions = new Set();
    for (const faq of faqs) {
      const question = text(faq?.question);
      const answer = text(faq?.answer);
      if (!question.endsWith('?')) fail(`${context}: FAQ must be a real question: ${question || '(blank)'}`);
      if (answer.length < 50) fail(`${context}: FAQ answer is too thin: ${question || '(blank)'}`);
      const key = norm(question);
      if (faqQuestions.has(key)) fail(`${context}: duplicate FAQ question: ${question}`);
      faqQuestions.add(key);
    }

    const sources = [...list(career.sources), ...list(detailDoc.sources)];
    if (!sources.some(authoritative)) fail(`${context}: authoritative source evidence required.`);

    const focusTokens = norm(career.focus).split(' ').filter((token) => token.length >= 5);
    const identityText = norm([
      career.overview,
      ...(career.dailyWork || []),
      ...(career.skills || []),
      ...(work.responsibilities || [])
    ].join(' '));
    if (focusTokens.length && !focusTokens.some((token) => identityText.includes(token))) {
      fail(`${context}: role focus is not reflected in overview/work/skills content.`);
    }

    const overviewKey = norm(career.overview);
    if (overviewKey) {
      if (overviewSeen.has(overviewKey)) fail(`${id}: exact duplicate overview: ${overviewSeen.get(overviewKey)} and ${item.id}.`);
      overviewSeen.set(overviewKey, item.id);
    }
    const workKey = norm((work.responsibilities || career.dailyWork || []).join(' '));
    if (workKey) {
      if (workSeen.has(workKey)) fail(`${id}: exact duplicate work set: ${workSeen.get(workKey)} and ${item.id}.`);
      workSeen.set(workKey, item.id);
    }
    const whyKey = norm(career.whyChoose);
    if (whyKey) {
      if (whySeen.has(whyKey)) fail(`${id}: exact duplicate whyChoose copy: ${whySeen.get(whyKey)} and ${item.id}.`);
      whySeen.set(whyKey, item.id);
    }
  }
}

if (errors.length) {
  console.error(`All-domain Career Library trust validation failed with ${errors.length} issue(s):`);
  for (const error of errors.slice(0, 250)) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`All-domain Career Library trust validation passed: ${total} active career profiles across ${(index.domains || []).length} canonical domains with the complete counsellor-ready V2 contract.`);
