#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { readCandidateStore } from './course-candidate-store.mjs';
import { writeJsonWithRetry } from './write-file-retry.mjs';

const candidateFile = 'data/course-candidates.json';
const approvedFile = 'data/courses.json';
const summaryFile = 'data/course-candidate-summary.json';
const outputFile = 'data/generated/courses/discovery-index.json';

const [candidatePayload, approvedPayload, summary] = await Promise.all([
  readCandidateStore(candidateFile),
  readJson(approvedFile),
  readJson(summaryFile)
]);

const approvedCourses = Array.isArray(approvedPayload) ? approvedPayload : approvedPayload.courses || [];
const approvedKeys = new Set();
for (const course of approvedCourses) {
  for (const value of [course.name, course.normalizedKey, ...(course.aliases || [])]) {
    const key = normalize(value);
    if (key) approvedKeys.add(key);
  }
}

const rows = (candidatePayload.candidates || [])
  .filter(item => item?.name && item.institutionCount > 0 && item.verifiedWebsiteCount > 0)
  .filter(item => !approvedKeys.has(normalize(item.name)) && !approvedKeys.has(normalize(item.normalizedKey)))
  .map(item => ({
    id: item.id,
    name: item.name,
    level: inferLevel(item.name),
    area: inferArea(item.name),
    institutionCount: item.institutionCount,
    verifiedWebsiteCount: item.verifiedWebsiteCount,
    specificity: item.specificity,
    priorityTier: item.priorityTier
  }))
  .sort((a, b) =>
    tierRank(a.priorityTier) - tierRank(b.priorityTier) ||
    b.institutionCount - a.institutionCount ||
    a.name.localeCompare(b.name)
  );

const payload = {
  meta: {
    status: 'discovery-only',
    schemaVersion: 1,
    generatedAt: candidatePayload.meta?.generatedAt || null,
    source: candidateFile,
    entryCount: rows.length,
    reviewedGuideCount: approvedCourses.length,
    publicationBoundary: 'Discovery entries are non-indexable programme names observed in verified institution sources. They do not create entity pages or sitemap entries. Full course guides require separate national-level review.'
  },
  courses: rows
};

await fs.mkdir(path.dirname(outputFile), { recursive: true });
await writeJsonWithRetry(outputFile, payload);

summary.publicationBoundary = {
  ...(summary.publicationBoundary || {}),
  publicDiscoveryIndex: outputFile,
  publicDiscoveryEntries: rows.length,
  rule: 'Candidate entity pages and sitemap entries remain disabled. A sanitized discovery index may expose course name, broad category and evidence counts only; detailed public course profiles still require the full publication gate.'
};
await writeJsonWithRetry(summaryFile, summary);

console.log(`Public course discovery index generated: ${rows.length} discovery entries; ${approvedCourses.length} reviewed full guides remain separate.`);

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tierRank(value) {
  return ({ P0: 0, P1: 1, P2: 2, P3: 3 })[value] ?? 4;
}

function inferLevel(name) {
  const n = normalize(name);
  if (/\b(phd|doctor of|doctoral)\b/.test(n)) return 'Doctoral';
  if (/\b(master|mba|mca|mtech|msc|mcom|mfa|mdes|march|mplan|llm|mpt|mph|mha|mch|postgraduate)\b/.test(n) || /^ma\b/.test(n)) return 'Postgraduate';
  if (/\b(diploma|pg diploma)\b/.test(n)) return 'Diploma';
  if (/\b(certificate|fellowship)\b/.test(n)) return 'Certificate / Fellowship';
  if (/\b(bachelor|btech|bsc|bcom|bba|bca|bfa|bdes|barch|bplan|llb|bpt|bds|mbbs|bpharm|bams|bhms|bums|bnys)\b/.test(n) || /^ba\b/.test(n)) return 'Undergraduate';
  return 'Other';
}

function inferArea(name) {
  const n = normalize(name);
  const rules = [
    ['Design & Creative', /\b(design|fashion|animation|visual|graphic|film|media|photography|fine arts|interior|textile|game)\b/],
    ['Architecture & Planning', /\b(architecture|architectural|planning|urban|landscape|barch|march|bplan|mplan)\b/],
    ['Technology & Engineering', /\b(engineering|technology|btech|mtech|computer|computing|software|data science|artificial intelligence|machine learning|cyber|electronics|electrical|mechanical|civil|cloud|information technology)\b/],
    ['Health & Medicine', /\b(medicine|medical|mbbs|dental|bds|nursing|pharmacy|pharm|physiotherapy|bpt|optometry|allied health|public health|ayurveda|homeopathy|hospital|clinical)\b/],
    ['Business & Commerce', /\b(business|management|mba|bba|commerce|bcom|mcom|finance|accounting|banking|marketing|economics|entrepreneurship|supply chain)\b/],
    ['Law', /\b(law|llb|llm|legal|juris)\b/],
    ['Education', /\b(education|teaching|teacher|pedagogy|bed)\b/],
    ['Hospitality & Travel', /\b(hotel|hospitality|tourism|travel|culinary|chef|aviation)\b/],
    ['Agriculture & Environment', /\b(agriculture|agricultural|horticulture|forestry|environment|veterinary|food technology|dairy)\b/],
    ['Science', /\b(science|physics|chemistry|biology|biotechnology|microbiology|mathematics|statistics|geology|forensic)\b/],
    ['Arts & Social Sciences', /\b(arts|humanities|history|political|sociology|psychology|literature|language|journalism|communication|social work|geography|philosophy)\b/]
  ];
  return rules.find(([, rx]) => rx.test(n))?.[0] || 'Multidisciplinary';
}
