#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R8_ROOT || fromRoot());
const reportPath = rootPath('.artifacts', 'validation', 'r8-domain-data-architecture.json');
const writeReportPath = rootPath('.artifacts', 'validation', 'r8-domain-data-write.json');
const errors = [];

await ensureFreshPlan();

const planReport = await readJson(reportPath, null);
if (!planReport || planReport.status !== 'passed') {
  errors.push('R8 architecture report is missing or failed; run npm run repo:r8 before writing content.');
}

const plannedTargets = planReport?.migrationPlan?.plannedTargets || [];
if (!plannedTargets.length) {
  errors.push('R8 architecture report has no planned targets to write.');
}

const legacy = await loadLegacySources();
const writtenTargets = [];
const missingSourceTargets = [];

if (!errors.length) {
  for (const target of plannedTargets) {
    const document = await buildTargetDocument(target, legacy);
    if (document.migration?.sourceAvailable === false) {
      missingSourceTargets.push(target.targetPath);
    }
    await writeJson(rootPath(target.targetPath), document);
    writtenTargets.push({
      domain: target.domain,
      sourceFile: target.sourceFile,
      targetPath: target.targetPath,
      sourceAvailable: document.migration?.sourceAvailable !== false,
      recordCount: document.migration?.recordCount || 0
    });
  }
}

const writeReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  phase: 'R8 domain data content write',
  policy: 'Writes careers, exams and Study Abroad source-content JSON under content/ without changing legacy data files, production readers, npm command names or public URLs.',
  sourceReport: '.artifacts/validation/r8-domain-data-architecture.json',
  plannedTargetCount: plannedTargets.length,
  writtenTargetCount: writtenTargets.length,
  missingSourceTargetCount: missingSourceTargets.length,
  missingSourceTargets,
  writtenTargets,
  compatibilityPolicy: {
    legacyDataFilesRemoved: false,
    productionReadersChangedByThisWriter: false,
    publicUrlsChangedByThisWriter: false
  },
  errors
};

await writeJson(writeReportPath, writeReport);

if (errors.length) {
  error(`R8 domain content write failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R8 domain content write completed.');
info(`Written targets: ${writtenTargets.length}/${plannedTargets.length}; missing legacy source targets: ${missingSourceTargets.length}.`);
info('Report: .artifacts/validation/r8-domain-data-write.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

async function ensureFreshPlan() {
  const validator = fromRoot('tools', 'validation', 'repository', 'validate-r8-domain-data-architecture.mjs');
  const result = spawnSync(process.execPath, [validator], {
    cwd: root,
    env: {
      ...process.env,
      SCHOLYN_R8_ROOT: root
    },
    encoding: 'utf8',
    windowsHide: true
  });

  if (result.status !== 0) {
    errors.push(`R8 architecture plan failed before write: ${result.stderr || result.stdout || `exit ${result.status}`}`);
  }
}

async function loadLegacySources() {
  const careersIndex = await readRootJson('data/careers.json', { domains: [] });
  const careerDetails = await readRootJson('data/career-details.json', { careers: [] });
  const examIndex = await readRootJson('data/exams.json', { exams: [] });
  const examDetails = await readRootJson('data/exam-details.json', { exams: [] });
  const studyAbroad = await readRootJson('data/study-abroad.json', {});
  const studyFaqs = await readRootJson('data/study-faqs.json', { faqs: [] });

  return {
    careersIndex,
    careerDetails,
    careerDomainsBySource: new Map(asArray(careersIndex.domains).map(domain => [`data/${domain.file}`, domain])),
    examIndex,
    examDetails,
    studyAbroad,
    studyFaqs
  };
}

async function buildTargetDocument(target, legacy) {
  if (target.domain === 'careers') return buildCareerDocument(target, legacy);
  if (target.domain === 'exams') return buildExamDocument(target, legacy);
  if (target.domain === 'study-abroad') return buildStudyAbroadDocument(target, legacy);
  return envelope(target, { value: null, sourceAvailable: false });
}

async function buildCareerDocument(target, legacy) {
  if (target.sourceRole === 'career domain index') {
    return envelope(target, {
      domains: asArray(legacy.careersIndex.domains),
      recordCount: asArray(legacy.careersIndex.domains).length
    });
  }

  if (target.sourceRole === 'legacy career detail records') {
    return envelope(target, {
      careers: asArray(legacy.careerDetails.careers),
      recordCount: asArray(legacy.careerDetails.careers).length
    });
  }

  const sourceDocument = await readRootJson(target.sourceFile, null);
  const domain = legacy.careerDomainsBySource.get(target.sourceFile) || null;
  if (!sourceDocument) {
    return envelope(target, {
      domain,
      records: [],
      legacyDocument: null,
      sourceAvailable: false,
      recordCount: 0
    });
  }

  const records = extractRecords(sourceDocument);
  return envelope(target, {
    domain,
    records,
    legacyDocument: sourceDocument,
    recordCount: records.length
  });
}

function buildExamDocument(target, legacy) {
  if (target.sourceRole === 'exam directory') {
    return envelope(target, {
      exams: asArray(legacy.examIndex.exams),
      recordCount: asArray(legacy.examIndex.exams).length
    });
  }

  const slug = path.posix.basename(target.targetPath, '.json');
  const detail = findBySlug(asArray(legacy.examDetails.exams), slug) ||
    findBySlug(asArray(legacy.examIndex.exams), slug);
  return envelope(target, {
    exam: detail,
    sourceAvailable: Boolean(detail),
    recordCount: detail ? 1 : 0
  });
}

function buildStudyAbroadDocument(target, legacy) {
  const library = legacy.studyAbroad;
  if (target.sourceRole === 'country profile') {
    const slug = path.posix.basename(target.targetPath, '.json');
    const country = findBySlug(asArray(library.countries), slug, ['id', 'slug', 'name']);
    return envelope(target, {
      country,
      sourceAvailable: Boolean(country),
      recordCount: country ? 1 : 0
    });
  }

  if (target.sourceRole === 'official university route') {
    const slug = path.posix.basename(target.targetPath, '.json');
    const institution = findBySlug(asArray(library.universities), slug, ['id', 'officialName', 'name']);
    return envelope(target, {
      institution,
      sourceAvailable: Boolean(institution),
      recordCount: institution ? 1 : 0
    });
  }

  if (target.sourceRole === 'study abroad FAQs') {
    return envelope(target, {
      faqs: asArray(legacy.studyFaqs.faqs),
      recordCount: asArray(legacy.studyFaqs.faqs).length
    });
  }

  const value = library[target.sourceRole];
  return envelope(target, {
    records: Array.isArray(value) ? value : undefined,
    value: Array.isArray(value) ? undefined : value,
    sourceAvailable: value !== undefined,
    recordCount: Array.isArray(value) ? value.length : value === undefined ? 0 : 1
  });
}

function envelope(target, value = {}) {
  const sourceAvailable = value.sourceAvailable !== false;
  const body = Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
  delete body.sourceAvailable;
  delete body.recordCount;

  return {
    schemaVersion: 1,
    migration: {
      phase: 'R8',
      domain: target.domain,
      sourceFile: target.sourceFile,
      sourceRole: target.sourceRole,
      targetPath: target.targetPath,
      targetRole: target.targetRole,
      sourceAvailable,
      recordCount: value.recordCount ?? countPayloadRecords(body)
    },
    ...body
  };
}

async function readRootJson(rel, fallback = null) {
  return readJson(rootPath(...String(rel).split('/')), fallback);
}

function extractRecords(document) {
  if (Array.isArray(document)) return document;
  if (!document || typeof document !== 'object') return [];
  for (const key of ['careers', 'items', 'records', 'data']) {
    if (Array.isArray(document[key])) return document[key];
  }
  const values = Object.values(document);
  if (values.length && values.every(Array.isArray)) return values.flat();
  return [];
}

function findBySlug(records, slug, keys = ['id', 'name', 'fullName']) {
  return records.find(record => keys.some(key => safeSlug(record?.[key]) === slug)) || null;
}

function countPayloadRecords(value) {
  if (Array.isArray(value)) return value.length;
  if (!value || typeof value !== 'object') return value === undefined || value === null ? 0 : 1;
  for (const item of Object.values(value)) {
    if (Array.isArray(item)) return item.length;
  }
  return 1;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}
