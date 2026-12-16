#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pendingReviews } from './skills-review.mjs';

const ROOT = process.cwd();
const OUTPUT = path.join(ROOT, '.seo', 'phase4-review-queue.json');
const referenceDate = new Date(`${process.env.SCHOLYN_REFERENCE_DATE || new Date().toISOString().slice(0, 10)}T00:00:00Z`);
const semantic = await readJson('.seo/semantic-publication-audit.json', { records: [] });
const institutionAudit = await readJson('data/staging/institutions/college-library-completion-audit.json', { topOfficialFieldGaps: [] });
const studyAbroad = await readJson('data/study-abroad.json', { countries: [], priorityCountryIds: [] });
const queue = [];
const skills = JSON.parse(await fs.readFile('assets/skills.json', 'utf8'));
const policies = JSON.parse(await fs.readFile('data/staging/skills-source-registry-draft.json', 'utf8'));
for (const item of pendingReviews(skills, policies, dateOnly(referenceDate.toISOString()))) {
  const key = item.url ? item.url + ':' + item.reason : item.skill + '/' + (item.career || 'qualification');
  const resource = skills.resources.find(r => r.url === item.url);
  queue.push({
    id: 'skills:' + key, domain: 'skills', type: item.reason, key,
    title: resource?.title || item.skill + ' / ' + (item.career || 'qualification'),
    sourceUrl: item.url || item.sourceUrl || '', lastVerified: resource?.checked || item.checked || null,
    nextReview: item.due || null, reviewDue: true, priority: item.reason === 'family_reference' ? 'P2' : 'P1',
    action: item.skill ? 'check-indian-standards' : 'check-provider',
    reason: item.unknown?.length ? item.unknown.join(', ') : item.reason,
    publicationDecision: 'preview-only'
  });
}

for (const record of semantic.records || []) {
  if (record.decision === 'approved') continue;
  const errors = [...new Set([...(record.errors || []), ...(record.semanticErrors || [])])];
  queue.push({
    id: `publication:${record.type}:${record.slug}`,
    domain: 'publication',
    type: record.type,
    key: record.slug,
    title: record.title || record.slug,
    priority: errors.some(error => /source|verified|reviewstatus/i.test(error)) ? 'P0' : 'P1',
    action: 'evidence-and-quality-review',
    reason: errors.slice(0, 6).join('; ') || 'Publication gate not yet satisfied.',
    publicationDecision: 'excluded'
  });
}

for (const record of (institutionAudit.topOfficialFieldGaps || []).slice(0, 200)) {
  const verified = dateOnly(institutionAudit.generatedAt);
  const nextReview = addDays(verified, 120);
  queue.push({
    id: `institution:${record.aisheCode || record.curatedId}`,
    domain: 'institution-enrichment',
    type: 'institution',
    key: record.aisheCode || record.curatedId || '',
    title: record.name || record.curatedId || 'Institution',
    priority: record.priorityTier || 'P1',
    action: 'optional-official-enrichment',
    reason: `Keep the safe source-limited boundary until official evidence supports: ${(record.missingFields || []).slice(0, 6).join(', ') || 'additional profile fields'}.`,
    sourceUrl: safeUrl(record.officialWebsite),
    lastVerified: verified,
    nextReview,
    reviewDue: isDue(nextReview),
    publicationDecision: 'source-limited-safe'
  });
}

const studyVerified = dateOnly(studyAbroad.lastVerified || studyAbroad.updatedAt);
for (const countryId of studyAbroad.priorityCountryIds || []) {
  const country = (studyAbroad.countries || []).find(item => item.id === countryId) || {};
  const nextReview = addDays(studyVerified, 30);
  queue.push({
    id: `study-abroad:${countryId}`,
    domain: 'study-abroad',
    type: 'country-review',
    key: countryId,
    title: country.name || country.title || countryId,
    priority: 'P1',
    action: 'volatile-source-review',
    reason: 'Recheck visa, work-rights, application, tuition and scholarship claims against current official sources.',
    lastVerified: studyVerified,
    nextReview,
    reviewDue: isDue(nextReview),
    publicationDecision: 'periodic-review'
  });
}

queue.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || Number(b.reviewDue) - Number(a.reviewDue) || a.domain.localeCompare(b.domain) || a.title.localeCompare(b.title));
const output = {
  schemaVersion: 1,
  status: 'phase4-evidence-safe-review-queue',
  generatedAt: new Date().toISOString(),
  referenceDate: referenceDate.toISOString().slice(0, 10),
  policy: 'This QA queue never publishes factual claims. Review decisions are operational metadata only; source-controlled factual changes must still pass Scholyn evidence, publication and release gates.',
  summary: {
    total: queue.length,
    skills: queue.filter(item => item.domain === 'skills').length,
    publication: queue.filter(item => item.domain === 'publication').length,
    institutionEnrichment: queue.filter(item => item.domain === 'institution-enrichment').length,
    studyAbroad: queue.filter(item => item.domain === 'study-abroad').length,
    due: queue.filter(item => item.reviewDue).length,
    p0: queue.filter(item => item.priority === 'P0').length,
    p1: queue.filter(item => item.priority === 'P1').length
  },
  records: queue
};

await fs.mkdir(path.dirname(OUTPUT), { recursive: true });
await fs.writeFile(OUTPUT, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Phase 4 review queue: ${output.summary.total} item(s), ${output.summary.due} due, ${output.summary.p0} P0.`);

function priorityRank(value) { return ({ P0: 0, P1: 1, P2: 2, P3: 3 })[value] ?? 9; }
function dateOnly(value) { return String(value || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''; }
function addDays(value, days) { if (!value) return ''; const date = new Date(`${value}T00:00:00Z`); if (Number.isNaN(date.getTime())) return ''; date.setUTCDate(date.getUTCDate() + days); return date.toISOString().slice(0, 10); }
function isDue(value) { if (!value) return true; const date = new Date(`${value}T00:00:00Z`); return Number.isNaN(date.getTime()) || date <= referenceDate; }
function safeUrl(value) { try { const url = new URL(String(value || '')); return /^https?:$/.test(url.protocol) ? url.href : ''; } catch { return ''; } }
async function readJson(file, fallback) { try { return JSON.parse(await fs.readFile(path.resolve(ROOT, file), 'utf8')); } catch { return fallback; } }
