#!/usr/bin/env node
import { Buffer } from 'node:buffer';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import {
  loadInstitutionDirectory,
  slugifyInstitutionName
} from '../../../src/lib/data-loading/institutions/index.mjs';

const root = path.resolve(process.env.SCHOLYN_R7_ROOT || fromRoot());
const requestedLimit = Number.parseInt(process.env.SCHOLYN_R7_DETAILS_LIMIT || '500', 10);
const maximumLimit = 1000;
const planLimit = Number.isInteger(requestedLimit) ? requestedLimit : 500;
const reportPath = fromMigrationRoot('.artifacts', 'validation', 'r7-institution-details-plan.json');
const writeReportPath = fromMigrationRoot('.artifacts', 'validation', 'r7-institution-details-write.json');
const writeMode = process.argv.includes('--write');
const refreshExisting = process.argv.includes('--refresh-existing');
const preferredMaxBytes = 500 * 1024;
const hardMaxBytes = 1024 * 1024;
const errors = [];
const warnings = [];

const schemaCoveredSections = [
  'profile',
  'courses',
  'fees',
  'admissions',
  'placements',
  'rankings',
  'scholarships',
  'facilities',
  'evidence'
];
const futureTargetSections = [];
const futureLegacySources = [
  { section: 'accreditation', file: 'accreditation.json', collection: 'accreditation' },
  { section: 'contacts', file: 'contacts.json', collection: 'contacts' },
  { section: 'hostels', file: 'hostels.json', collection: 'hostels' },
  { section: 'socialLinks', file: 'social-links.json', collection: 'socialLinks' }
];

if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > maximumLimit) {
  errors.push(`SCHOLYN_R7_DETAILS_LIMIT must be an integer from 1 to ${maximumLimit}; received ${process.env.SCHOLYN_R7_DETAILS_LIMIT || requestedLimit}.`);
}
if (refreshExisting && !writeMode) {
  errors.push('R7 details --refresh-existing must be paired with --write.');
}

const existingTargetState = await collectExistingTargetDetailState();
if (existingTargetState.jsonFileCount) {
  const existingTargetAction = writeMode && refreshExisting
    ? 'refresh mode will rewrite the planned first batch'
    : 'planner will not modify them';
  warnings.push(`Target details tree already contains ${existingTargetState.jsonFileCount} JSON file(s); ${existingTargetAction}.`);
}
if (writeMode && existingTargetState.jsonFileCount && !refreshExisting) {
  errors.push('R7 details --write refused to run because content/institutions/details already contains JSON files.');
}

const directory = await loadInstitutionDirectory({ root, source: 'auto' });
const directoryById = new Map(directory.records.map(record => [record.id, record]));
const legacySources = await readLegacySources();
const publicationIndex = await readJson(fromMigrationRoot('data', 'generated', 'institutions', 'publication-index.json'), {});
const publicationRecords = Array.isArray(publicationIndex.records) ? publicationIndex.records : [];
const plannedPublicationRecords = publicationRecords.slice(0, Math.min(planLimit, publicationRecords.length));
const legacyMaps = buildLegacyMaps(legacySources);
const eligibleIds = new Set(publicationRecords.map(record => record.id));
const plannedIds = new Set(plannedPublicationRecords.map(record => record.id));
const eligiblePlans = buildCandidatePlans(publicationRecords, eligibleIds);
const plannedInstitutions = buildCandidatePlans(plannedPublicationRecords, plannedIds);
const deferredInstitutions = publicationRecords.slice(plannedPublicationRecords.length);
const duplicateTargetPaths = collectDuplicates(plannedInstitutions.map(item => item.targetDirectory));
const duplicatePublishedIds = collectDuplicates(publicationRecords.map(record => record.id));
const missingDirectoryRecords = publicationRecords.filter(record => !directoryById.has(record.id));
const missingLegacyIdentityRecords = publicationRecords.filter(record => !legacyMaps.identityById.has(record.id));
const oversizedWarnings = plannedInstitutions.filter(item => item.estimatedBytes.total > preferredMaxBytes);
const oversizedErrors = plannedInstitutions.filter(item => item.estimatedBytes.total > hardMaxBytes);
const sectionAvailability = {
  eligible: summarizeSectionAvailability(publicationRecords),
  planned: summarizeSectionAvailability(plannedPublicationRecords)
};
const futureSectionAvailability = summarizeFutureSourceAvailability(plannedPublicationRecords, publicationRecords);
const plannedFileCounts = summarizePlannedFiles(plannedInstitutions);
const estimatedByteSummary = summarizeEstimatedBytes(plannedInstitutions);
const targetComparison = existingTargetState.jsonFileCount
  ? await compareTargetDetails(plannedInstitutions)
  : {
      required: false,
      matches: true,
      missingFileCount: 0,
      extraFileCount: 0,
      mismatchedFileCount: 0,
      missingFiles: [],
      extraFiles: [],
      mismatchedFiles: []
    };

if (directory.sourceLayer !== 'content/institutions/directory') {
  warnings.push(`Institution directory loader is using ${directory.sourceLayer}; details migration should prefer content shards once R7 directory parity is proven.`);
}
if (deferredInstitutions.length) {
  warnings.push(`${deferredInstitutions.length} published institution(s) are deferred beyond the current details batch limit.`);
}
if (futureSectionAvailability.planned.records > 0) {
  warnings.push(`${futureSectionAvailability.planned.records} planned legacy record(s) map to legacy-only detail sources without target schemas yet.`);
}
if (duplicatePublishedIds.length) {
  errors.push(`Publication index has duplicate institution ids: ${duplicatePublishedIds.slice(0, 20).join(', ')}`);
}
if (missingDirectoryRecords.length) {
  errors.push(`${missingDirectoryRecords.length} published institution(s) are missing from the active directory loader.`);
}
if (missingLegacyIdentityRecords.length) {
  errors.push(`${missingLegacyIdentityRecords.length} published institution(s) are missing from data/institutions/institutions.json.`);
}
if (duplicateTargetPaths.length) {
  errors.push(`Planned institution detail paths are not unique: ${duplicateTargetPaths.slice(0, 20).join(', ')}`);
}
if (oversizedErrors.length) {
  errors.push(`${oversizedErrors.length} planned detail folder(s) exceed the hard 1 MB editable JSON limit.`);
}
if (targetComparison.required && !targetComparison.matches && !refreshExisting) {
  errors.push('Target content institution details do not match the current R7 details plan.');
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R7 institution details migration plan',
  mode: writeMode ? 'write' : 'dry-run',
  writeRequested: writeMode,
  writeCompleted: false,
  refreshExisting,
  writeGuard: 'Default mode is dry-run. Write mode is explicit and refuses to run when content/institutions/details already contains JSON files unless --refresh-existing is also supplied.',
  policy: 'Plan a capped first batch of enriched institution detail folders from publication-index records without changing production generators, routes, URLs, or Firebase behavior.',
  root: relativeToDefaultRoot(root),
  candidateSource: 'data/generated/institutions/publication-index.json',
  activeDirectorySourceLayer: directory.sourceLayer,
  activeDirectorySourceFiles: directory.sourceFiles,
  targetDirectory: 'content/institutions/details',
  existingTargetState,
  targetComparison,
  planLimit,
  maximumLimit,
  eligibleInstitutionCount: publicationRecords.length,
  plannedInstitutionCount: plannedInstitutions.length,
  deferredInstitutionCount: deferredInstitutions.length,
  schemaCoveredSections,
  futureTargetSections,
  sectionAvailability,
  futureSectionAvailability,
  plannedFileCounts,
  estimatedByteSummary,
  preferredMaxBytes,
  hardMaxBytes,
  oversizedWarningCount: oversizedWarnings.length,
  oversizedWarnings: summarizePlannedInstitutionSamples(oversizedWarnings, 25),
  oversizedErrorCount: oversizedErrors.length,
  oversizedErrors: summarizePlannedInstitutionSamples(oversizedErrors, 25),
  duplicatePublishedIdCount: duplicatePublishedIds.length,
  duplicateTargetPathCount: duplicateTargetPaths.length,
  missingDirectoryRecordCount: missingDirectoryRecords.length,
  missingDirectoryRecordSample: missingDirectoryRecords.slice(0, 50),
  missingLegacyIdentityRecordCount: missingLegacyIdentityRecords.length,
  missingLegacyIdentityRecordSample: missingLegacyIdentityRecords.slice(0, 50),
  legacySourceSummary: summarizeLegacySources(legacySources),
  plannedInstitutions: summarizePlannedInstitutionSamples(plannedInstitutions, plannedInstitutions.length),
  plannedInstitutionSample: summarizePlannedInstitutionSamples(plannedInstitutions, 25),
  deferredInstitutionSample: deferredInstitutions.slice(0, 25).map(record => ({
    id: record.id,
    slug: record.slug,
    title: record.title,
    pathname: record.pathname
  })),
  errors,
  warnings
};

await writeJson(reportPath, report);

if (errors.length) {
  error(`R7 institution details dry-run failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

if (writeMode) {
  const writtenFiles = await writePlannedDetails(plannedInstitutions);
  report.writeCompleted = true;
  report.writtenFileCount = writtenFiles.length;
  report.writtenFiles = writtenFiles;
  report.postWriteTargetComparison = await compareTargetDetails(plannedInstitutions);
  if (!report.postWriteTargetComparison.matches) {
    errors.push('Target content institution details still do not match the current R7 details plan after write.');
    report.status = 'failed';
    report.errors = errors;
  }
  await writeJson(reportPath, report);
  await writeJson(writeReportPath, report);
  if (errors.length) {
    error(`R7 institution details write failed with ${errors.length} error(s).`);
    errorList(errors);
    process.exit(1);
  }
}

info(`R7 institution details ${writeMode ? 'write' : 'dry-run'} plan passed.`);
info(`Eligible published institutions: ${publicationRecords.length}; planned first batch: ${plannedInstitutions.length}; deferred: ${deferredInstitutions.length}.`);
info(`Planned target files: ${plannedFileCounts.total}; estimated max folder bytes: ${estimatedByteSummary.folderBytes.max}.`);
if (writeMode) info(`Wrote ${report.writtenFileCount} detail file(s) under content/institutions/details/.`);
info('Report: .artifacts/validation/r7-institution-details-plan.json');

function buildCandidatePlans(records, scopedIds) {
  return records.map((publicationRecord, index) => {
    const directoryRecord = directoryById.get(publicationRecord.id) || null;
    const identity = legacyMaps.identityById.get(publicationRecord.id) || null;
    const state = directoryRecord?.state || identity?.location?.state || 'Unknown State';
    const stateSlug = slugifyInstitutionName(state, 'unknown-state');
    const institutionSlug = publicationRecord.slug || directoryRecord?.slug || slugifyInstitutionName(directoryRecord?.name || identity?.name, publicationRecord.id);
    const targetDirectory = `content/institutions/details/${stateSlug}/${institutionSlug}`;
    const sourceBundle = buildSourceBundle(publicationRecord.id, directoryRecord, identity);
    const materializedEvidenceIds = collectMaterializedEvidenceIds(sourceBundle);
    const documents = buildPlannedDocuments(publicationRecord, sourceBundle);
    const sectionFiles = Object.entries(documents).map(([section, document]) => {
      const fileName = `${section}.json`;
      const content = `${JSON.stringify(document, null, 2)}\n`;
      return {
        section,
        file: `${targetDirectory}/${fileName}`,
        bytes: Buffer.byteLength(content, 'utf8'),
        sourceRecordCount: sourceRecordCountForSection(section, sourceBundle),
        evidenceIds: evidenceIdsForSection(section, sourceBundle, materializedEvidenceIds).length
      };
    });

    return {
      order: index + 1,
      institutionId: publicationRecord.id,
      title: publicationRecord.title || directoryRecord?.name || identity?.name || '',
      slug: institutionSlug,
      state,
      stateSlug,
      pathname: publicationRecord.pathname || '',
      targetDirectory,
      targetFiles: sectionFiles.map(section => section.file),
      sectionFiles,
      documents,
      sourceRecordCounts: {
        profile: identity ? 1 : 0,
        courses: sourceBundle.programs.length,
        streams: sourceBundle.streamMappings.reduce((sum, record) => sum + (Array.isArray(record.streams) ? record.streams.length : 0), 0),
        fees: sourceBundle.fees.length,
        admissions: sourceBundle.admissions.length,
        placements: sourceBundle.placements.length,
        rankings: sourceBundle.rankings.length,
        scholarships: sourceBundle.scholarships.length,
        facilities: sourceBundle.facilities.length,
        evidence: sourceBundle.verifications.length
      },
      estimatedBytes: {
        total: sectionFiles.reduce((sum, section) => sum + section.bytes, 0),
        maxFile: Math.max(0, ...sectionFiles.map(section => section.bytes))
      },
      hasDirectoryRecord: Boolean(directoryRecord),
      hasLegacyIdentity: Boolean(identity),
      isInScope: scopedIds.has(publicationRecord.id)
    };
  });
}

function buildSourceBundle(institutionId, directoryRecord, identity) {
  return {
    directoryRecord,
    identity,
    programs: legacyMaps.programsById.get(institutionId) || [],
    streamMappings: legacyMaps.streamMappingsById.get(institutionId) || [],
    admissions: legacyMaps.admissionsById.get(institutionId) || [],
    fees: legacyMaps.feesById.get(institutionId) || [],
    placements: legacyMaps.placementsById.get(institutionId) || [],
    rankings: legacyMaps.rankingsById.get(institutionId) || [],
    scholarships: legacyMaps.scholarshipsById.get(institutionId) || [],
    facilities: legacyMaps.facilitiesById.get(institutionId) || [],
    verifications: legacyMaps.verificationsById.get(institutionId) || []
  };
}

function buildPlannedDocuments(publicationRecord, sourceBundle) {
  const materializedEvidenceIds = collectMaterializedEvidenceIds(sourceBundle);
  return Object.fromEntries(
    [
      ['profile', buildProfileDocument(publicationRecord, sourceBundle, materializedEvidenceIds)],
      ['courses', buildCoursesDocument(publicationRecord.id, sourceBundle, materializedEvidenceIds)],
      ['fees', buildFeesDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['admissions', buildAdmissionsDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['placements', buildPlacementsDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['rankings', buildRankingsDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['scholarships', buildScholarshipsDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['facilities', buildFacilitiesDocument(institutionIdFrom(publicationRecord), sourceBundle, materializedEvidenceIds)],
      ['evidence', buildEvidenceDocument(publicationRecord.id, sourceBundle)]
    ].filter(([, document]) => document)
  );
}

function buildProfileDocument(publicationRecord, sourceBundle, materializedEvidenceIds) {
  const { directoryRecord, identity, verifications } = sourceBundle;
  const website = directoryRecord?.officialWebsite || identity?.officialWebsite || '';
  return compactOptional({
    schemaVersion: 1,
    institutionId: publicationRecord.id,
    name: directoryRecord?.name || identity?.name || publicationRecord.title || '',
    slug: publicationRecord.slug || directoryRecord?.slug || slugifyInstitutionName(identity?.name, publicationRecord.id),
    type: directoryRecord?.type || identity?.type || '',
    state: directoryRecord?.state || identity?.location?.state || 'Unknown State',
    city: directoryRecord?.city || identity?.location?.city || '',
    officialWebsite: isHttpUrl(website) ? website : '',
    summary: directoryRecord?.shortDescription || identity?.summary || '',
    lastVerifiedAt: publicationRecord.lastVerifiedAt || latestVerificationDate(verifications),
    evidenceIds: verifications.map(record => record.id).filter(id => materializedEvidenceIds.has(id))
  }, ['schemaVersion', 'institutionId', 'name', 'slug', 'state', 'evidenceIds']);
}

function buildCoursesDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  if (!sourceBundle.programs.length) return null;
  const streamFallbacks = uniqueStrings(sourceBundle.streamMappings.flatMap(record => Array.isArray(record.streams) ? record.streams : []));
  const courses = sourceBundle.programs.map(record => {
    const details = isPlainObject(record.details) ? record.details : {};
    return compactOptional({
      name: record.name || record.id || 'Course',
      level: String(details.level || record.level || ''),
      stream: details.stream || streamFallbacks[0] || '',
      duration: details.duration || '',
      evidenceIds: evidenceIdsForRecords('courses', [record], sourceBundle.verifications, materializedEvidenceIds)
    }, ['name', 'level', 'evidenceIds']);
  });
  return {
    schemaVersion: 1,
    institutionId,
    courses
  };
}

function buildFeesDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const fees = sourceBundle.fees.flatMap(record => {
    const feeStructure = isPlainObject(record.feeStructure) ? record.feeStructure : {};
    const items = Array.isArray(feeStructure.items) && feeStructure.items.length ? feeStructure.items : [null];
    return items.map(item => {
      const amount = parseAmount(item?.amount);
      return compactOptional({
        label: item?.program || feeStructure.title || record.feeSource || record.id || 'Fee information',
        amount,
        currency: Number.isFinite(amount) ? 'INR' : '',
        period: item?.frequency || '',
        evidenceIds: evidenceIdsForRecords('fees', [record], sourceBundle.verifications, materializedEvidenceIds)
      }, ['label', 'evidenceIds']);
    });
  });
  if (!fees.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    fees
  };
}

function buildAdmissionsDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const admissions = sourceBundle.admissions.map(record => compactOptional({
    label: record.admissionsWebsiteLabel || record.id || 'Admissions',
    eligibility: record.admissionProcess || '',
    exam: Array.isArray(record.entranceExams) ? record.entranceExams.join('; ') : '',
    applicationUrl: isHttpUrl(record.admissionsWebsite) ? record.admissionsWebsite : '',
    evidenceIds: evidenceIdsForRecords('admissions', [record], sourceBundle.verifications, materializedEvidenceIds)
  }, ['label', 'evidenceIds']));
  if (!admissions.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    admissions
  };
}

function buildPlacementsDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const placements = sourceBundle.placements.map(record => {
    const placement = isPlainObject(record.placement) ? record.placement : {};
    return compactOptional({
      label: record.id || 'Placement information',
      value: placement.summary || placement.sourceUrl || '',
      evidenceIds: evidenceIdsForRecords('placements', [record], sourceBundle.verifications, materializedEvidenceIds)
    }, ['label', 'evidenceIds']);
  });
  if (!placements.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    placements
  };
}

function buildRankingsDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const rankings = sourceBundle.rankings.flatMap(record => {
    const values = Array.isArray(record.rankings) && record.rankings.length ? record.rankings : [record.ranking || record.label || record.title || null];
    return values
      .filter(value => value !== null && value !== undefined && value !== '')
      .map((value, index) => {
        const item = isPlainObject(value) ? value : {};
        const label = item.label || item.title || item.rankingBody || record.label || record.title || String(value);
        return compactOptional({
          label: label || `Ranking ${index + 1}`,
          rank: parseAmount(item.rank || record.rank),
          rankingBody: item.rankingBody || item.description || record.rankingBody || '',
          category: item.category || record.category || '',
          year: String(item.year || record.year || ''),
          evidenceIds: evidenceIdsForRecords('rankings', [record], sourceBundle.verifications, materializedEvidenceIds)
        }, ['label', 'evidenceIds']);
      });
  });
  if (!rankings.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    rankings
  };
}

function buildScholarshipsDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const scholarships = sourceBundle.scholarships.flatMap(record => {
    const values = Array.isArray(record.scholarships) && record.scholarships.length ? record.scholarships : [record.scholarship || record.label || record.title || null];
    return values
      .filter(value => value !== null && value !== undefined && value !== '')
      .map((value, index) => {
        const item = isPlainObject(value) ? value : {};
        const description = item.description || item.note || String(value);
        const amount = parseAmount(item.amount || record.amount);
        return compactOptional({
          label: item.label || item.title || firstSentence(description) || `Scholarship ${index + 1}`,
          description,
          amount,
          currency: Number.isFinite(amount) ? 'INR' : '',
          eligibility: item.eligibility || record.eligibility || '',
          applicationUrl: isHttpUrl(item.applicationUrl || record.applicationUrl) ? item.applicationUrl || record.applicationUrl : '',
          evidenceIds: evidenceIdsForRecords('scholarships', [record], sourceBundle.verifications, materializedEvidenceIds)
        }, ['label', 'evidenceIds']);
      });
  });
  if (!scholarships.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    scholarships
  };
}

function buildFacilitiesDocument(institutionId, sourceBundle, materializedEvidenceIds) {
  const facilities = sourceBundle.facilities.flatMap(record => {
    const values = Array.isArray(record.facilities) && record.facilities.length ? record.facilities : [record.facility || record.label || record.title || null];
    return values
      .filter(value => value !== null && value !== undefined && value !== '')
      .map((value, index) => {
        const item = isPlainObject(value) ? value : {};
        const description = item.description || item.note || String(value);
        return compactOptional({
          label: item.label || item.title || firstSentence(description) || `Facility ${index + 1}`,
          category: item.category || record.category || '',
          description,
          evidenceIds: evidenceIdsForRecords('facilities', [record], sourceBundle.verifications, materializedEvidenceIds)
        }, ['label', 'evidenceIds']);
      });
  });
  if (!facilities.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    facilities
  };
}

function buildEvidenceDocument(institutionId, sourceBundle) {
  const evidence = sourceBundle.verifications
    .map(toEvidenceRecord)
    .filter(Boolean);
  if (!evidence.length) return null;
  return {
    schemaVersion: 1,
    institutionId,
    evidence
  };
}

function collectMaterializedEvidenceIds(sourceBundle) {
  return new Set(sourceBundle.verifications
    .map(toEvidenceRecord)
    .filter(Boolean)
    .map(record => record.id));
}

function toEvidenceRecord(verification) {
  const source = firstEvidenceSource(verification);
  if (!source?.url) return null;
  return compactOptional({
    id: verification.id,
    title: source.label || titleCase(verification.dataset || 'official source'),
    url: source.url,
    sourceType: mapSourceType(verification.sourceType, verification.dataset),
    accessedAt: verification.lastVerified || '2026-07-31',
    claimDomains: verification.dataset ? [verification.dataset] : []
  }, ['id', 'title', 'url', 'sourceType', 'accessedAt']);
}

function firstEvidenceSource(verification) {
  const sourceFromList = Array.isArray(verification.sources)
    ? verification.sources.find(source => isHttpUrl(source?.url))
    : null;
  if (sourceFromList) return sourceFromList;
  if (isHttpUrl(verification.officialSource)) {
    return {
      url: verification.officialSource,
      label: titleCase(verification.dataset || 'official source')
    };
  }
  return null;
}

function evidenceIdsForSection(section, sourceBundle, materializedEvidenceIds = collectMaterializedEvidenceIds(sourceBundle)) {
  if (section === 'profile' || section === 'evidence') {
    return sourceBundle.verifications.map(record => record.id).filter(id => materializedEvidenceIds.has(id));
  }
  const records = {
    courses: sourceBundle.programs,
    fees: sourceBundle.fees,
    admissions: sourceBundle.admissions,
    placements: sourceBundle.placements,
    rankings: sourceBundle.rankings,
    scholarships: sourceBundle.scholarships,
    facilities: sourceBundle.facilities
  }[section] || [];
  return evidenceIdsForRecords(section, records, sourceBundle.verifications, materializedEvidenceIds);
}

function evidenceIdsForRecords(section, records, verifications, materializedEvidenceIds) {
  const recordIds = new Set(records.map(record => record.id).filter(Boolean));
  const aliases = sectionAliases(section);
  return uniqueStrings(verifications
    .filter(verification => {
      const dataset = normalizeDataset(verification.dataset);
      if (aliases.has(dataset)) return true;
      return Array.isArray(verification.recordIds) && verification.recordIds.some(id => recordIds.has(id));
    })
    .map(verification => verification.id)
    .filter(id => materializedEvidenceIds.has(id))
    .filter(Boolean));
}

function institutionIdFrom(publicationRecord) {
  return publicationRecord.id;
}

function sourceRecordCountForSection(section, sourceBundle) {
  if (section === 'profile') return sourceBundle.identity ? 1 : 0;
  if (section === 'courses') return sourceBundle.programs.length;
  if (section === 'fees') return sourceBundle.fees.length;
  if (section === 'admissions') return sourceBundle.admissions.length;
  if (section === 'placements') return sourceBundle.placements.length;
  if (section === 'rankings') return sourceBundle.rankings.length;
  if (section === 'scholarships') return sourceBundle.scholarships.length;
  if (section === 'facilities') return sourceBundle.facilities.length;
  if (section === 'evidence') return sourceBundle.verifications.length;
  return 0;
}

function summarizeSectionAvailability(records) {
  const ids = new Set(records.map(record => record.id));
  return {
    profile: summarizeCollectionForIds(legacyMaps.identityById, ids),
    courses: summarizeCollectionForIds(legacyMaps.programsById, ids),
    fees: summarizeCollectionForIds(legacyMaps.feesById, ids),
    admissions: summarizeCollectionForIds(legacyMaps.admissionsById, ids),
    placements: summarizeCollectionForIds(legacyMaps.placementsById, ids),
    rankings: summarizeCollectionForIds(legacyMaps.rankingsById, ids),
    scholarships: summarizeCollectionForIds(legacyMaps.scholarshipsById, ids),
    facilities: summarizeCollectionForIds(legacyMaps.facilitiesById, ids),
    evidence: summarizeCollectionForIds(legacyMaps.verificationsById, ids)
  };
}

function summarizeFutureSourceAvailability(plannedRecords, eligibleRecords) {
  const plannedIds = new Set(plannedRecords.map(record => record.id));
  const eligibleIds = new Set(eligibleRecords.map(record => record.id));
  const plannedInstitutionsWithFutureRecords = new Set();
  const eligibleInstitutionsWithFutureRecords = new Set();
  const futureSummaries = Object.fromEntries(futureLegacySources.map(definition => {
    const map = mapByInstitutionId(legacySources[definition.section]?.records || []);
    addIdsWithRecords(map, plannedIds, plannedInstitutionsWithFutureRecords);
    addIdsWithRecords(map, eligibleIds, eligibleInstitutionsWithFutureRecords);
    return [definition.section, {
      sourceFile: `data/institutions/${definition.file}`,
      sourceRecords: legacySources[definition.section]?.records.length || 0,
      planned: summarizeCollectionForIds(map, plannedIds),
      eligible: summarizeCollectionForIds(map, eligibleIds),
      schemaStatus: futureTargetSections.includes(definition.section) ? 'future-target-schema-needed' : 'legacy-source-only'
    }];
  }));

  const plannedTotals = Object.values(futureSummaries).reduce((summary, item) => {
    summary.sectionInstitutionHits += item.planned.institutionsWithRecords;
    summary.records += item.planned.records;
    return summary;
  }, { institutionsWithRecords: plannedInstitutionsWithFutureRecords.size, sectionInstitutionHits: 0, records: 0 });
  const eligibleTotals = Object.values(futureSummaries).reduce((summary, item) => {
    summary.sectionInstitutionHits += item.eligible.institutionsWithRecords;
    summary.records += item.eligible.records;
    return summary;
  }, { institutionsWithRecords: eligibleInstitutionsWithFutureRecords.size, sectionInstitutionHits: 0, records: 0 });

  return {
    planned: plannedTotals,
    eligible: eligibleTotals,
    sections: futureSummaries
  };
}

function summarizeCollectionForIds(recordsById, ids) {
  let institutionsWithRecords = 0;
  let records = 0;
  for (const id of ids) {
    const value = recordsById.get(id);
    const items = Array.isArray(value) ? value : value ? [value] : [];
    if (!items.length) continue;
    institutionsWithRecords += 1;
    records += items.length;
  }
  return {
    institutionsWithRecords,
    records
  };
}

function addIdsWithRecords(recordsById, ids, output) {
  for (const id of ids) {
    const records = recordsById.get(id) || [];
    if (records.length) output.add(id);
  }
}

function summarizePlannedFiles(items) {
  const bySection = Object.fromEntries(schemaCoveredSections.map(section => [section, 0]));
  for (const item of items) {
    for (const section of item.sectionFiles) bySection[section.section] = (bySection[section.section] || 0) + 1;
  }
  return {
    total: Object.values(bySection).reduce((sum, value) => sum + value, 0),
    bySection
  };
}

function summarizeEstimatedBytes(items) {
  const folderBytes = summarizeNumbers(items.map(item => item.estimatedBytes.total));
  const fileBytes = summarizeNumbers(items.flatMap(item => item.sectionFiles.map(section => section.bytes)));
  const bySection = {};
  for (const section of schemaCoveredSections) {
    bySection[section] = summarizeNumbers(items.flatMap(item => item.sectionFiles
      .filter(file => file.section === section)
      .map(file => file.bytes)));
  }
  return {
    folderBytes,
    fileBytes,
    bySection
  };
}

function summarizePlannedInstitutionSamples(items, limit) {
  return items.slice(0, limit).map(item => ({
    order: item.order,
    institutionId: item.institutionId,
    title: item.title,
    state: item.state,
    slug: item.slug,
    pathname: item.pathname,
    targetDirectory: item.targetDirectory,
    targetFiles: item.targetFiles,
    sourceRecordCounts: item.sourceRecordCounts,
    estimatedBytes: item.estimatedBytes,
    hasDirectoryRecord: item.hasDirectoryRecord,
    hasLegacyIdentity: item.hasLegacyIdentity
  }));
}

async function readLegacySources() {
  const requiredSources = [
    { key: 'institutions', file: 'institutions.json', collection: 'institutions' },
    { key: 'programs', file: 'programs.json', collection: 'programs' },
    { key: 'streamMappings', file: 'programs.json', collection: 'streamMappings' },
    { key: 'admissions', file: 'admissions.json', collection: 'admissions' },
    { key: 'fees', file: 'fees.json', collection: 'fees' },
    { key: 'placements', file: 'placements.json', collection: 'placements' },
    { key: 'rankings', file: 'rankings.json', collection: 'rankings' },
    { key: 'scholarships', file: 'scholarships.json', collection: 'scholarships' },
    { key: 'facilities', file: 'facilities.json', collection: 'facilities' },
    { key: 'verifications', file: 'verification.json', collection: 'verifications' },
    ...futureLegacySources.map(definition => ({
      key: definition.section,
      file: definition.file,
      collection: definition.collection
    }))
  ];

  const sources = {};
  for (const definition of requiredSources) {
    const filePath = fromMigrationRoot('data', 'institutions', definition.file);
    const document = await readJson(filePath, null);
    if (!document) {
      warnings.push(`Legacy institution source is missing or invalid JSON: data/institutions/${definition.file}`);
    }
    const records = Array.isArray(document?.[definition.collection]) ? document[definition.collection] : [];
    sources[definition.key] = {
      file: `data/institutions/${definition.file}`,
      collection: definition.collection,
      schemaVersion: document?.schemaVersion || null,
      records
    };
  }
  return sources;
}

function buildLegacyMaps(sources) {
  return {
    identityById: new Map((sources.institutions?.records || []).map(record => [record.id, record])),
    programsById: mapByInstitutionId(sources.programs?.records || []),
    streamMappingsById: mapByInstitutionId(sources.streamMappings?.records || []),
    admissionsById: mapByInstitutionId(sources.admissions?.records || []),
    feesById: mapByInstitutionId(sources.fees?.records || []),
    placementsById: mapByInstitutionId(sources.placements?.records || []),
    rankingsById: mapByInstitutionId(sources.rankings?.records || []),
    scholarshipsById: mapByInstitutionId(sources.scholarships?.records || []),
    facilitiesById: mapByInstitutionId(sources.facilities?.records || []),
    verificationsById: mapByInstitutionId(sources.verifications?.records || [])
  };
}

function mapByInstitutionId(records) {
  const map = new Map();
  for (const record of records) {
    if (!record?.institutionId) continue;
    const existing = map.get(record.institutionId) || [];
    existing.push(record);
    map.set(record.institutionId, existing);
  }
  return map;
}

function summarizeLegacySources(sources) {
  return Object.fromEntries(Object.entries(sources).map(([key, source]) => [key, {
    file: source.file,
    collection: source.collection,
    schemaVersion: source.schemaVersion,
    records: source.records.length
  }]));
}

async function collectExistingTargetDetailState() {
  const detailRoot = fromMigrationRoot('content', 'institutions', 'details');
  const absoluteJsonFiles = await walkFiles(detailRoot, {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => filePath.endsWith('.json')
  });
  const jsonFiles = absoluteJsonFiles.map(relativeToMigrationRoot).sort();
  const profileFiles = jsonFiles
    .filter(file => file.endsWith('/profile.json'))
    .sort();
  const targetSectionSchemas = {};
  for (const section of [...schemaCoveredSections, ...futureTargetSections]) {
    targetSectionSchemas[section] = await exists(fromMigrationRoot('content', 'institutions', 'schemas', `${section}.schema.json`));
  }

  return {
    jsonFileCount: jsonFiles.length,
    profileFileCount: profileFiles.length,
    detailDirectoryCount: new Set(profileFiles.map(file => path.posix.dirname(file))).size,
    jsonFiles: jsonFiles.slice(0, 50),
    profileFiles: profileFiles.slice(0, 50),
    targetSectionSchemas
  };
}

async function compareTargetDetails(plannedItems) {
  const plannedFiles = new Map();
  for (const item of plannedItems) {
    for (const [section, document] of Object.entries(item.documents)) {
      plannedFiles.set(`${item.targetDirectory}/${section}.json`, document);
    }
  }

  const actualFiles = await walkFiles(fromMigrationRoot('content', 'institutions', 'details'), {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => filePath.endsWith('.json')
  });
  const actualRelativeFiles = actualFiles.map(relativeToMigrationRoot).sort();
  const actualFileSet = new Set(actualRelativeFiles);
  const missingFiles = [];
  const extraFiles = [];
  const mismatchedFiles = [];

  for (const [file, plannedDocument] of plannedFiles) {
    if (!actualFileSet.has(file)) {
      missingFiles.push(file);
      continue;
    }
    const actualDocument = await readJson(fromMigrationRoot(file), null);
    if (canonicalJson(actualDocument) !== canonicalJson(plannedDocument)) {
      mismatchedFiles.push(file);
    }
  }

  for (const file of actualRelativeFiles) {
    if (!plannedFiles.has(file)) extraFiles.push(file);
  }

  return {
    required: true,
    matches: !missingFiles.length && !extraFiles.length && !mismatchedFiles.length,
    plannedFileCount: plannedFiles.size,
    actualFileCount: actualRelativeFiles.length,
    missingFileCount: missingFiles.length,
    extraFileCount: extraFiles.length,
    mismatchedFileCount: mismatchedFiles.length,
    missingFiles: missingFiles.slice(0, 50),
    extraFiles: extraFiles.slice(0, 50),
    mismatchedFiles: mismatchedFiles.slice(0, 50)
  };
}

async function writePlannedDetails(plannedItems) {
  const writtenFiles = [];
  for (const item of plannedItems) {
    for (const [section, document] of Object.entries(item.documents)) {
      const relativeFile = `${item.targetDirectory}/${section}.json`;
      await writeJson(fromMigrationRoot(relativeFile), document);
      writtenFiles.push(relativeFile);
    }
  }
  return writtenFiles;
}

function collectDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (!value) continue;
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return Array.from(duplicates).sort();
}

function compactOptional(record, required = []) {
  const requiredKeys = new Set(required);
  return Object.fromEntries(Object.entries(record).filter(([key, value]) => {
    if (requiredKeys.has(key)) return true;
    if (Array.isArray(value)) return value.length > 0;
    return value !== undefined && value !== null && value !== '';
  }));
}

function sectionAliases(section) {
  const aliases = {
    courses: ['course', 'courses', 'program', 'programs', 'programme', 'programmes'],
    fees: ['fee', 'fees'],
    admissions: ['admission', 'admissions'],
    placements: ['placement', 'placements'],
    rankings: ['ranking', 'rankings'],
    scholarships: ['scholarship', 'scholarships', 'financialaid'],
    facilities: ['facility', 'facilities', 'campusfacilities']
  }[section] || [section];
  return new Set(aliases.map(normalizeDataset));
}

function normalizeDataset(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function mapSourceType(sourceType, dataset) {
  const normalizedType = String(sourceType || '').toLowerCase();
  const normalizedDataset = normalizeDataset(dataset);
  if (normalizedDataset.includes('admission')) return 'admission-portal';
  if (normalizedDataset.includes('fee')) return 'fee-document';
  if (normalizedType.includes('government')) return 'government';
  if (normalizedType.includes('university')) return 'university';
  if (normalizedType.includes('institution')) return 'institution';
  return 'regulator';
}

function latestVerificationDate(verifications) {
  return verifications
    .map(record => record.lastVerified)
    .filter(Boolean)
    .sort()
    .at(-1) || '';
}

function parseAmount(value) {
  if (typeof value === 'number') return value;
  const normalized = String(value || '').replace(/,/g, '');
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  return match ? Number.parseFloat(match[1]) : undefined;
}

function isHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function titleCase(value) {
  return String(value || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, letter => letter.toUpperCase()) || 'Official Source';
}

function firstSentence(value) {
  return String(value || '').split(/[.!?]\s/)[0]?.trim() || '';
}

function uniqueStrings(values) {
  return Array.from(new Set(values.map(value => String(value || '').trim()).filter(Boolean)));
}

function summarizeNumbers(values) {
  const sorted = values.filter(value => Number.isFinite(value)).sort((first, second) => first - second);
  return {
    min: sorted[0] || 0,
    median: sorted[Math.floor(sorted.length / 2)] || 0,
    max: sorted.at(-1) || 0,
    average: Math.round(sorted.reduce((sum, value) => sum + value, 0) / Math.max(1, sorted.length))
  };
}

function canonicalJson(value) {
  return JSON.stringify(sortJson(value));
}

function sortJson(value) {
  if (Array.isArray(value)) return value.map(sortJson);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([first], [second]) => first.localeCompare(second))
      .map(([key, entry]) => [key, sortJson(entry)])
  );
}

function fromMigrationRoot(...segments) {
  return path.join(root, ...segments);
}

function relativeToMigrationRoot(filePath) {
  return path.relative(root, filePath).replace(/\\/g, '/');
}

function relativeToDefaultRoot(filePath) {
  return path.relative(fromRoot(), filePath).replace(/\\/g, '/') || '.';
}
