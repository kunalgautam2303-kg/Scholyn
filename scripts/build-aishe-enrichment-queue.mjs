#!/usr/bin/env node
import fs from 'node:fs/promises';
import { resolveStableGeneratedAt } from './institution-data-utils.mjs';
import { finalizeAisheEnrichmentQueue } from './finalize-aishe-enrichment-queue.mjs';

const universitiesPath = 'data/generated/institutions/universities.json';
const aisheManifestPath = 'data/registry/aishe/search-manifest.json';
const aisheIndexPath = 'data/registry/aishe/search-index.json';
const outputPath = 'data/staging/institutions/aishe-enrichment-queue.json';

const [universityPayload, manifest, aisheRows, previousOutput] = await Promise.all([
  readJson(universitiesPath),
  readJson(aisheManifestPath),
  readJson(aisheIndexPath),
  readJsonIfExists(outputPath, null)
]);

const curated = Array.isArray(universityPayload) ? universityPayload : universityPayload.universities || [];
const schema = manifest.searchIndex?.schema || [];
const field = Object.fromEntries(schema.map((name, position) => [name, position]));
const aisheRecords = aisheRows.map(mapAisheRow);
const codeMap = groupBy(aisheRecords, record => normalizeCode(record.aisheCode));
const hostMap = groupBy(aisheRecords.filter(record => record.websiteHost), record => record.websiteHost);
const nameStateMap = groupBy(aisheRecords, record => nameStateKey(record.name, record.state));
const matched = [];
const ambiguous = [];
const unmatched = [];

for (const institution of curated) {
  const evidence = [];
  const candidates = new Map();
  const curatedCodes = unique([
    institution.aisheCode,
    institution.aisheId,
    institution.aisheInstitutionCode,
    institution.registryCode
  ].map(normalizeCode).filter(code => /^[UCS]-\d+$/.test(code)));

  for (const code of curatedCodes) {
    for (const candidate of codeMap.get(code) || []) addCandidate(candidates, candidate, 'exact-aishe-code');
  }

  const officialHost = safeHost(institution.officialWebsite);
  if (officialHost) {
    for (const candidate of hostMap.get(officialHost) || []) addCandidate(candidates, candidate, 'exact-official-website-host');
  }

  const identityKey = nameStateKey(institution.name, institution.state);
  if (identityKey) {
    for (const candidate of nameStateMap.get(identityKey) || []) addCandidate(candidates, candidate, 'exact-normalized-name-state');
  }

  const candidateRows = candidatesForDecision(candidates, curatedCodes);
  if (candidateRows.length === 1) {
    const candidate = candidateRows[0];
    evidence.push(...candidate.signals.sort());
    const missingFields = getMissingFields(institution);
    const priorityScore = scorePriority(institution, candidate.signals, missingFields);
    matched.push({
      curatedId: institution.id,
      curatedName: institution.name,
      curatedState: institution.state || '',
      curatedType: institution.type || institution.category || '',
      public: institution.indexable !== false,
      aisheCode: candidate.record.aisheCode,
      aisheName: candidate.record.name,
      aisheState: candidate.record.state,
      aisheDistrict: candidate.record.district,
      aisheCategory: candidate.record.categoryKey,
      aisheInstitutionType: candidate.record.institutionType,
      aisheWebsite: candidate.record.website,
      aisheAffiliatingUniversityCode: candidate.record.affiliatingUniversityCode,
      aisheAffiliatingUniversityName: candidate.record.affiliatingUniversityName,
      matchSignals: evidence,
      matchConfidence: confidenceLabel(evidence),
      missingFields,
      priorityScore,
      priorityTier: priorityTier(priorityScore),
      nextAction: nextAction(missingFields)
    });
  } else if (candidateRows.length > 1) {
    ambiguous.push({
      curatedId: institution.id,
      curatedName: institution.name,
      curatedState: institution.state || '',
      reason: 'Multiple exact-signal AISHE candidates; no automatic match is permitted.',
      candidates: candidateRows.map(candidate => ({
        aisheCode: candidate.record.aisheCode,
        name: candidate.record.name,
        state: candidate.record.state,
        district: candidate.record.district,
        signals: candidate.signals.sort()
      }))
    });
  } else {
    unmatched.push({
      curatedId: institution.id,
      curatedName: institution.name,
      curatedState: institution.state || '',
      curatedType: institution.type || institution.category || '',
      public: institution.indexable !== false,
      missingFields: getMissingFields(institution),
      nextAction: 'Verify identity manually against AISHE, UGC, regulator, government or institution sources; do not fuzzy-match automatically.'
    });
  }
}

matched.sort((first, second) => second.priorityScore - first.priorityScore || first.curatedName.localeCompare(second.curatedName));
ambiguous.sort((first, second) => first.curatedName.localeCompare(second.curatedName));
unmatched.sort((first, second) => Number(second.public) - Number(first.public) || first.curatedName.localeCompare(second.curatedName));

const sourceGeneratedAt = deriveGeneratedAt(manifest, curated);
const missingFieldCounts = countMissingFields(matched);
const signalCounts = countSignals(matched);

const output = {
  status: 'review-queue-only',
  generatedAt: '',
  generatedBy: 'scripts/build-aishe-enrichment-queue.mjs',
  sourceBoundary: {
    aisheSource: manifest.source,
    curatedSource: universitiesPath,
    matchingPolicy: 'Only exact AISHE code, exact normalized official website host, or exact normalized name plus state can create a candidate match. Exact AISHE code takes precedence over shared-host candidates. Fuzzy matching is prohibited.',
    publicationPolicy: 'Queue generation never changes public records, reviewStatus, indexable status, entity pages or sitemaps.'
  },
  counts: {
    curatedRecords: curated.length,
    aisheRegistryRecords: aisheRecords.length,
    exactMatchedCuratedRecords: matched.length,
    ambiguousCuratedRecords: ambiguous.length,
    unmatchedCuratedRecords: unmatched.length,
    publicMatchedRecords: matched.filter(record => record.public).length,
    priorityP0: matched.filter(record => record.priorityTier === 'P0').length,
    priorityP1: matched.filter(record => record.priorityTier === 'P1').length,
    priorityP2: matched.filter(record => record.priorityTier === 'P2').length,
    priorityP3: matched.filter(record => record.priorityTier === 'P3').length
  },
  signalCounts,
  missingFieldCounts,
  matched,
  ambiguous,
  unmatched
};
const finalizedOutput = cloneJson(output);
finalizeAisheEnrichmentQueue(finalizedOutput);
output.generatedAt = resolveStableGeneratedAt(previousOutput, finalizedOutput, 'generatedAt', sourceGeneratedAt);

await writeTextWithRetry(outputPath, `${JSON.stringify(output)}\n`);
console.log(`AISHE enrichment queue generated: ${matched.length} exact matches, ${ambiguous.length} ambiguous, ${unmatched.length} unmatched curated records.`);
console.log(`Priority tiers: P0 ${output.counts.priorityP0}, P1 ${output.counts.priorityP1}, P2 ${output.counts.priorityP2}, P3 ${output.counts.priorityP3}.`);

function mapAisheRow(row) {
  const value = name => field[name] === undefined ? '' : String(row[field[name]] || '').trim();
  const website = value('website');
  return {
    aisheCode: value('aisheCode'),
    name: value('name'),
    state: value('state'),
    district: value('district'),
    categoryKey: value('categoryKey'),
    institutionType: value('institutionType'),
    website,
    websiteHost: safeHost(website),
    management: value('management'),
    yearOfEstablishment: value('yearOfEstablishment'),
    affiliatingUniversityCode: value('affiliatingUniversityCode'),
    affiliatingUniversityName: value('affiliatingUniversityName')
  };
}

function addCandidate(map, record, signal) {
  const key = normalizeCode(record.aisheCode);
  const current = map.get(key) || { record, signals: [] };
  if (!current.signals.includes(signal)) current.signals.push(signal);
  map.set(key, current);
}

function candidatesForDecision(candidates, curatedCodes) {
  const rows = [...candidates.values()];
  const exactCodeRows = rows.filter(candidate => curatedCodes.includes(normalizeCode(candidate.record.aisheCode)));
  return exactCodeRows.length ? exactCodeRows : rows;
}

function getMissingFields(institution) {
  const hasProgrammeData = hasAny(institution.courses, institution.programs, institution.programmes, institution.coursesOffered);
  const hasFeeSource = hasAny(
    institution.feeSource,
    institution.feeUrl,
    institution.fees?.sourceUrl,
    institution.officialLinks?.filter(link => /fee/i.test(String(link?.name || link?.label || '')))
  );
  const checks = [
    ['officialWebsite', hasVerifiedWebsite(institution)],
    ['coursesOrProgrammes', hasProgrammeData || hasOfficialSourceLimitedBoundary(institution, 'programs')],
    ['admissionProcess', hasAny(institution.admissionProcess, institution.admissions, institution.admissionProfile?.selectionProcess)],
    ['officialAdmissionsLink', hasAny(institution.admissionsWebsite, institution.admissionUrl, institution.officialLinks?.filter(link => /admission/i.test(String(link?.name || link?.label || ''))))],
    ['officialFeeSource', hasFeeSource || hasOfficialSourceLimitedBoundary(institution, 'fees')],
    ['scholarships', hasAny(institution.scholarships)],
    ['accreditationOrApproval', hasAny(institution.accreditation, institution.approvals, institution.recognitionStatus, institution.naac, institution.nba, institution.regulatorSources, institution.regulatorSourceUrl)],
    ['facilities', hasAny(institution.facilities)],
    ['placementsOrOutcomes', hasAny(institution.placements, institution.placement, institution.outcomes)],
    ['contactOrLocationDetails', hasAny(institution.address, institution.contact, institution.phone, institution.email) && hasAny(institution.city, institution.state)],
    ['lastVerifiedAt', hasAny(institution.lastVerifiedAt, institution.lastReviewedAt, institution.lastReviewed)],
    ['nextReviewAt', hasAny(institution.nextReviewAt)]
  ];
  return checks.filter(([, complete]) => !complete).map(([name]) => name);
}

function scorePriority(institution, signals, missingFields) {
  let score = 0;
  if (signals.includes('exact-aishe-code')) score += 100;
  if (signals.includes('exact-official-website-host')) score += 80;
  if (signals.includes('exact-normalized-name-state')) score += 60;
  if (institution.indexable !== false) score += 25;
  if (Array.isArray(institution.entranceExams) && institution.entranceExams.length) score += 8;
  if (Array.isArray(institution.streams) && institution.streams.length) score += 6;
  if (missingFields.includes('officialWebsite')) score += 18;
  if (missingFields.includes('coursesOrProgrammes')) score += 15;
  if (missingFields.includes('admissionProcess')) score += 12;
  if (missingFields.includes('officialFeeSource')) score += 10;
  score += Math.min(12, missingFields.length);
  return score;
}

function confidenceLabel(signals) {
  if (signals.includes('exact-aishe-code') && signals.length >= 2) return 'very-high';
  if (signals.includes('exact-aishe-code')) return 'high';
  if (signals.includes('exact-official-website-host') && signals.includes('exact-normalized-name-state')) return 'high';
  if (signals.includes('exact-official-website-host')) return 'medium-high';
  return 'medium';
}

function priorityTier(score) {
  if (score >= 180) return 'P0';
  if (score >= 140) return 'P1';
  if (score >= 100) return 'P2';
  return 'P3';
}

function nextAction(missingFields) {
  if (missingFields.includes('officialWebsite')) return 'Verify the institution official website and identity before any field enrichment.';
  if (missingFields.includes('coursesOrProgrammes')) return 'Verify current programmes and course pages from the institution or regulator.';
  if (missingFields.includes('admissionProcess')) return 'Add the current official admission process and admission link.';
  if (missingFields.includes('officialFeeSource')) return 'Add a dated official fee source; do not estimate fees.';
  return 'Complete the remaining official-source fields and set dated review controls.';
}

function countMissingFields(records) {
  const counts = {};
  for (const record of records) {
    for (const fieldName of record.missingFields) counts[fieldName] = (counts[fieldName] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
}

function countSignals(records) {
  const counts = {};
  for (const record of records) {
    for (const signal of record.matchSignals) counts[signal] = (counts[signal] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0])));
}

function groupBy(records, makeKey) {
  const map = new Map();
  for (const record of records) {
    const key = makeKey(record);
    if (!key) continue;
    const values = map.get(key) || [];
    values.push(record);
    map.set(key, values);
  }
  return map;
}

function nameStateKey(name, state) {
  const normalizedName = normalizeName(name);
  const normalizedState = normalizeName(state);
  return normalizedName && normalizedState ? `${normalizedName}|${normalizedState}` : '';
}

function normalizeName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|of|and|for|at|in)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCode(value) {
  return String(value || '').trim().toUpperCase();
}

function safeHost(value) {
  try {
    const host = new URL(String(value || '')).hostname.toLowerCase().replace(/^www\./, '');
    return host && !['dashboard.aishe.gov.in', 'nmc.org.in', 'ugc.gov.in', 'www.ugc.gov.in', 'aicte-india.org', 'coa.gov.in', 'ecoa.in', 'barcouncilofindia.org'].includes(host) ? host : '';
  } catch {
    return '';
  }
}

function hasVerifiedWebsite(institution) {
  return Boolean(safeHost(institution.officialWebsite)) && institution.officialWebsiteVerificationStatus !== 'pending';
}

function hasAny(...values) {
  return values.some(value => {
    if (Array.isArray(value)) return value.length > 0;
    if (value && typeof value === 'object') return Object.keys(value).length > 0;
    return String(value || '').trim().length > 0;
  });
}

function unique(values) {
  return [...new Set(values)];
}

function hasOfficialSourceLimitedBoundary(institution = {}, fieldName) {
  if (!hasDatedOfficialReview(institution)) return false;
  const note = institution.fieldNotes?.[fieldName];
  if (note && /official|source-limited|not found|not publish|unpublished|unavailable/i.test(String(note))) return true;
  return rendersDerivedSourceLimitedSections(institution);
}

function hasDatedOfficialReview(institution = {}) {
  return ['official-source-enriched', 'source-limited'].includes(String(institution.reviewStatus || '').trim())
    && /^\d{4}-\d{2}-\d{2}/.test(String(institution.lastVerifiedAt || institution.lastReviewed || '').trim());
}

function rendersDerivedSourceLimitedSections(institution = {}) {
  const status = String(institution.reviewStatus || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(institution.lastVerifiedAt || '').trim())) return false;
  if (status === 'official-source-enriched') return institution.officialWebsiteVerificationStatus === 'verified';
  return status === 'source-limited' && hasVerifiedWebsite(institution);
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

async function readJson(path) {
  return JSON.parse(await fs.readFile(path, 'utf8'));
}

async function readJsonIfExists(path, fallback) {
  try {
    return await readJson(path);
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

function deriveGeneratedAt(manifest, institutions) {
  const values = [
    manifest.source?.retrievedAt,
    ...institutions.map(item => item.lastVerifiedAt || item.lastReviewedAt || item.lastReviewed)
  ]
    .map(value => Date.parse(value || ''))
    .filter(Number.isFinite);
  return values.length ? new Date(Math.max(...values)).toISOString() : '1970-01-01T00:00:00.000Z';
}

async function writeTextWithRetry(filePath, content, attempts = 6) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const tempPath = `${filePath}.${process.pid}.${Date.now()}.${attempt}.tmp`;
    try {
      await fs.writeFile(tempPath, content, 'utf8');
      await fs.rm(filePath, { force: true });
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      await fs.rm(tempPath, { force: true }).catch(() => {});
      if (attempt === attempts) break;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastError;
}
