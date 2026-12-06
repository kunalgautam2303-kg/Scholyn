#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { exists, fileSize, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const root = path.resolve(process.env.SCHOLYN_R8_ROOT || fromRoot());

const requiredContentReadmes = [
  'content/careers/README.md',
  'content/careers/directory/README.md',
  'content/careers/engineering/README.md',
  'content/careers/medicine/README.md',
  'content/careers/design/README.md',
  'content/careers/commerce/README.md',
  'content/careers/humanities/README.md',
  'content/careers/emerging-careers/README.md',
  'content/exams/README.md',
  'content/exams/engineering/README.md',
  'content/exams/medical/README.md',
  'content/exams/law/README.md',
  'content/exams/management/README.md',
  'content/exams/design/README.md',
  'content/exams/government/README.md',
  'content/study-abroad/README.md',
  'content/study-abroad/countries/README.md',
  'content/study-abroad/institutions/README.md',
  'content/study-abroad/programmes/README.md',
  'content/study-abroad/fees/README.md',
  'content/study-abroad/scholarships/README.md',
  'content/study-abroad/visas/README.md',
  'content/study-abroad/evidence/README.md'
];

const requiredAutomationReadmes = [
  'tools/data/careers/README.md',
  'tools/data/exams/README.md',
  'tools/data/study-abroad/README.md',
  'tests/data/careers/README.md',
  'tests/data/exams/README.md',
  'tests/data/study-abroad/README.md',
  'src/lib/data-loading/careers/README.md',
  'src/lib/data-loading/exams/README.md',
  'src/lib/data-loading/study-abroad/README.md'
];

const requiredLegacySources = [
  { file: 'data/careers.json', domain: 'careers', role: 'domain index', requiredKey: 'domains' },
  { file: 'data/career-details.json', domain: 'careers', role: 'legacy detail records', requiredKey: 'careers', optional: true },
  { file: 'data/exams.json', domain: 'exams', role: 'exam directory', requiredKey: 'exams' },
  { file: 'data/exam-details.json', domain: 'exams', role: 'exam detail records', requiredKey: 'exams' },
  { file: 'data/study-abroad.json', domain: 'study-abroad', role: 'study abroad library', requiredKey: 'countries' },
  { file: 'data/study-faqs.json', domain: 'study-abroad', role: 'study abroad FAQ library', requiredKey: 'faqs', optional: true }
];

const requiredPackageCommands = [
  'seo:career-integrity',
  'data:study-abroad:validate',
  'seo:validate',
  'validate'
];

const legacyValidatorFiles = [
  'scripts/validate-career-content-integrity.mjs',
  'scripts/validate-phase2-semantic-publication.mjs',
  'scripts/validate-library-depth.mjs',
  'scripts/validate-study-abroad-library.mjs',
  'scripts/scholyn-seo/data-loader.mjs',
  'scripts/scholyn-seo/generate-pages.mjs',
  'scripts/scholyn-seo/generate-sitemaps.mjs'
];

const targetRoots = [
  { domain: 'careers', root: 'content/careers' },
  { domain: 'exams', root: 'content/exams' },
  { domain: 'study-abroad', root: 'content/study-abroad' }
];

const errors = [];
const warnings = [];

const scaffoldState = await checkRequiredFiles(requiredContentReadmes, 'Required R8 content scaffold is missing');
const automationState = await checkRequiredFiles(requiredAutomationReadmes, 'Required R8 automation scaffold is missing');
const packageState = await inspectPackageCommands();
const legacyValidatorState = await checkRequiredFiles(legacyValidatorFiles, 'Required legacy R8 validator/generator is missing');
const legacySourceState = await inspectLegacySources();
const careerState = await inspectCareerState();
const examState = await inspectExamState();
const studyAbroadState = await inspectStudyAbroadState();
const targetContentState = await inspectTargetContentState();
const loaderLaneState = await inspectLoaderLanes();
const migrationPlan = buildMigrationPlan(careerState, examState, studyAbroadState);
const targetState = await inspectPlannedTargetState(migrationPlan, targetContentState);

if (targetState.unplannedJsonFileCount) {
  warnings.push(`Target R8 content roots contain ${targetState.unplannedJsonFileCount} unplanned JSON file(s); confirm these are intentional source-migration files.`);
}
if (targetState.targetJsonFilesCurrentlyPresent && targetState.missingTargetCount) {
  warnings.push(`Target R8 content migration is partially written: ${targetState.targetJsonFilesCurrentlyPresent}/${targetState.plannedTargetCount} planned JSON file(s) are present.`);
}
if (careerState.missingDomainFiles.length) {
  warnings.push(`${careerState.missingDomainFiles.length} career domain file(s) referenced by data/careers.json are not present in data/. Legacy SEO discovery currently fills part of this surface.`);
}
if (loaderLaneState.missingImplementationCount) {
  warnings.push(`${loaderLaneState.missingImplementationCount} R8 loader implementation file(s) are still pending; production readers remain on legacy data paths.`);
}
if (!migrationPlan.plannedTargets.length) {
  errors.push('R8 migration plan produced no target files.');
}
if (migrationPlan.summary.targetCollisionCount) {
  errors.push(`R8 planned target paths are not unique: ${migrationPlan.summary.targetCollisions.map(item => item.targetPath).join(', ')}`);
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R8 careers/exams/study-abroad data migration inventory',
  policy: 'R8 plans source-content homes for careers, exams and Study Abroad while keeping legacy data files, npm commands, public URLs and production readers unchanged until parity is explicitly proven.',
  publicUrlPolicy: {
    unchangedPublicPrefixes: ['/careers/', '/exams/', '/study-abroad/'],
    compatibilityRequired: true,
    productionReadersChangedByThisGuard: false
  },
  scaffoldState,
  automationState,
  packageState,
  legacyValidatorState,
  legacySourceState,
  careerState,
  examState,
  studyAbroadState,
  targetContentState,
  targetState,
  loaderLaneState,
  migrationPlan,
  errors,
  warnings
};

await writeJson(rootPath('.artifacts', 'validation', 'r8-domain-data-architecture.json'), report);

if (errors.length) {
  error(`R8 domain data architecture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R8 domain data architecture validation passed.');
info(`Career domains: ${careerState.domainCount}; SEO career source files: ${careerState.legacySeoSourceCount}; career records counted: ${careerState.recordCount}.`);
info(`Exam records: ${examState.examCount}; exam details: ${examState.detailCount}; Study Abroad countries: ${studyAbroadState.counts.countries}; universities: ${studyAbroadState.counts.universities}.`);
info(`Planned R8 target files: ${migrationPlan.summary.plannedTargetCount}; planned target JSON files currently present: ${targetState.targetJsonFilesCurrentlyPresent}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r8-domain-data-architecture.json');

function rootPath(...segments) {
  return path.join(root, ...segments);
}

function relativeToMigrationRoot(value) {
  return path.relative(root, value).replace(/\\/g, '/');
}

async function checkRequiredFiles(files, messagePrefix) {
  const missing = [];
  for (const file of files) {
    if (!(await exists(rootPath(file)))) missing.push(file);
  }
  for (const file of missing) errors.push(`${messagePrefix}: ${file}`);
  return {
    total: files.length,
    present: files.length - missing.length,
    missing
  };
}

async function inspectPackageCommands() {
  const packageJson = await readRootJson('package.json', {});
  const scripts = packageJson.scripts || {};
  const missing = requiredPackageCommands.filter(name => !scripts[name]);
  for (const name of missing) errors.push(`Required package command is missing before R8: ${name}`);

  return {
    packageScriptCount: Object.keys(scripts).length,
    required: requiredPackageCommands.map(name => ({
      name,
      present: Boolean(scripts[name]),
      command: scripts[name] || ''
    })),
    missing
  };
}

async function inspectLegacySources() {
  const files = [];
  for (const source of requiredLegacySources) {
    const fullPath = rootPath(source.file);
    const document = await readJson(fullPath, null);
    const present = Boolean(document);
    const recordCount = present ? countKeyRecords(document, source.requiredKey) : 0;
    files.push({
      ...source,
      present,
      bytes: await fileSize(fullPath),
      recordCount
    });
    if (!present && !source.optional) errors.push(`Required legacy R8 source is missing or invalid JSON: ${source.file}`);
    if (present && !source.optional && !recordCount) errors.push(`Required legacy R8 source has no ${source.requiredKey} records: ${source.file}`);
  }

  return {
    files,
    presentFiles: files.filter(item => item.present).map(item => item.file),
    missingRequiredFiles: files.filter(item => !item.present && !item.optional).map(item => item.file),
    countsByFile: sortObject(Object.fromEntries(files.map(item => [item.file, item.recordCount])))
  };
}

async function inspectCareerState() {
  const index = await readRootJson('data/careers.json', { domains: [] });
  const domains = Array.isArray(index.domains) ? index.domains : [];
  const dataFiles = await listJsonFileNames(rootPath('data'));
  const dataFileSet = new Set(dataFiles);
  const domainFiles = unique(domains.map(domain => domain.file).filter(Boolean));
  const existingDomainFiles = domainFiles.filter(file => dataFileSet.has(file));
  const missingDomainFiles = domainFiles.filter(file => !dataFileSet.has(file));
  const domainDetailFiles = unique(domainFiles.map(file => file.replace(/\.json$/i, '-details.json')));
  const existingDomainDetailFiles = domainDetailFiles.filter(file => dataFileSet.has(file));
  const missingDomainDetailFiles = domainDetailFiles.filter(file => !dataFileSet.has(file));
  const legacySeoSourceFiles = collectLegacySeoCareerSources(domains, dataFiles);
  const careerRecordsByFile = {};
  let recordCount = 0;

  for (const file of legacySeoSourceFiles) {
    const document = await readRootJson(path.join('data', file), null);
    const count = countRecordsByKeys(document, ['careers', 'items', 'records', 'data']);
    careerRecordsByFile[file] = count;
    recordCount += count;
  }

  const plannedDomainTargets = domains.map(domain => ({
    domainId: domain.id || '',
    domainName: domain.name || '',
    sourceFile: domain.file || '',
    sourcePresent: Boolean(domain.file && dataFileSet.has(domain.file)),
    targetCategory: classifyCareerCategory(domain),
    targetPath: `content/careers/${classifyCareerCategory(domain)}/${safeSlug(domain.id || domain.name || domain.file || 'domain')}.json`,
    recordCount: domain.file ? (careerRecordsByFile[domain.file] || 0) : 0
  }));

  const duplicateTargetPaths = findDuplicateValues(plannedDomainTargets.map(item => item.targetPath));
  if (duplicateTargetPaths.length) {
    errors.push(`Career domain target paths are not unique: ${duplicateTargetPaths.join(', ')}`);
  }

  return {
    domainCount: domains.length,
    domains: domains.map(domain => ({
      id: domain.id || '',
      name: domain.name || '',
      file: domain.file || ''
    })),
    domainFileCount: domainFiles.length,
    existingDomainFiles,
    missingDomainFiles,
    existingDomainDetailFiles,
    missingDomainDetailFiles,
    legacySeoSourceCount: legacySeoSourceFiles.length,
    legacySeoSourceFiles,
    recordCount,
    recordCountByFile: sortObject(careerRecordsByFile),
    plannedDomainTargets,
    targetCategorySummary: summarizeBy(plannedDomainTargets, 'targetCategory')
  };
}

async function inspectExamState() {
  const index = await readRootJson('data/exams.json', { exams: [] });
  const detail = await readRootJson('data/exam-details.json', { exams: [] });
  const exams = Array.isArray(index.exams) ? index.exams : [];
  const details = Array.isArray(detail.exams) ? detail.exams : [];
  const examIds = new Set(exams.map(item => item.id).filter(Boolean));
  const detailIds = new Set(details.map(item => item.id).filter(Boolean));
  const detailWithoutDirectory = [...detailIds].filter(id => !examIds.has(id)).sort();
  const directoryWithoutDetail = [...examIds].filter(id => !detailIds.has(id)).sort();
  const duplicateExamIds = findDuplicates(exams.map(item => item.id).filter(Boolean));
  const duplicateDetailIds = findDuplicates(details.map(item => item.id).filter(Boolean));

  if (duplicateExamIds.length) errors.push(`Exam directory contains duplicate ids: ${duplicateExamIds.slice(0, 20).join(', ')}`);
  if (duplicateDetailIds.length) errors.push(`Exam details contain duplicate ids: ${duplicateDetailIds.slice(0, 20).join(', ')}`);

  const categoryRows = details.length ? details : exams;
  const plannedDetailTargets = categoryRows.map(record => ({
    id: record.id || '',
    name: record.name || record.fullName || '',
    sourceFile: details.length ? 'data/exam-details.json' : 'data/exams.json',
    category: record.category || '',
    targetCategory: classifyExamCategory(record),
    targetPath: `content/exams/${classifyExamCategory(record)}/${safeSlug(record.id || record.name || 'exam')}.json`
  }));

  return {
    examCount: exams.length,
    detailCount: details.length,
    categorySummary: summarizeBy(plannedDetailTargets, 'targetCategory'),
    directoryWithoutDetail,
    detailWithoutDirectory,
    duplicateExamIds,
    duplicateDetailIds,
    plannedDetailTargets: plannedDetailTargets.slice(0, 250)
  };
}

async function inspectStudyAbroadState() {
  const library = await readRootJson('data/study-abroad.json', {});
  const faqs = await readRootJson('data/study-faqs.json', {});
  const counts = sortObject({
    applicationJourney: asArray(library.applicationJourney).length,
    countries: asArray(library.countries).length,
    courseFeePlanningRecords: asArray(library.courseFeePlanningRecords).length,
    documentChecklist: asArray(library.documentChecklist).length,
    examPlanningRecords: asArray(library.examPlanningRecords).length,
    exams: asArray(library.exams).length,
    faqs: asArray(faqs.faqs).length,
    officialProgrammeFeeRecords: asArray(library.officialProgrammeFeeRecords).length,
    priorityCountries: asArray(library.priorityCountryIds).length,
    programPathways: asArray(library.programPathways).length,
    scholarships: asArray(library.scholarships).length,
    sections: asArray(library.sections).length,
    sources: asArray(library.sources).length,
    universities: asArray(library.universities).length,
    visaDecisionRecords: asArray(library.visaDecisionRecords).length
  });
  const countryIds = new Set(asArray(library.countries).map(item => item.id).filter(Boolean));
  const universityCountryIds = new Set(asArray(library.universities).map(item => item.countryId).filter(Boolean));
  const unknownUniversityCountryIds = [...universityCountryIds].filter(id => !countryIds.has(id)).sort();
  if (unknownUniversityCountryIds.length) {
    errors.push(`Study Abroad universities reference unknown country ids: ${unknownUniversityCountryIds.slice(0, 20).join(', ')}`);
  }

  return {
    schemaVersion: library.schemaVersion || null,
    libraryStatus: library.libraryStatus || '',
    lastVerified: library.lastVerified || '',
    counts,
    priorityCountryIds: asArray(library.priorityCountryIds),
    unknownUniversityCountryIds,
    sourceTierSummary: summarizeSourceTiers(asArray(library.sources)),
    plannedSectionTargets: buildStudyAbroadTargets(library, faqs).slice(0, 300)
  };
}

async function inspectTargetContentState() {
  const roots = [];
  let jsonFileCount = 0;
  for (const item of targetRoots) {
    const files = await collectJsonFiles(rootPath(item.root));
    jsonFileCount += files.length;
    roots.push({
      ...item,
      jsonFileCount: files.length,
      jsonFiles: files.map(relativeToMigrationRoot).sort().slice(0, 100)
    });
  }

  return {
    roots,
    jsonFileCount
  };
}

async function inspectLoaderLanes() {
  const expected = [
    'src/lib/data-loading/careers/index.mjs',
    'src/lib/data-loading/exams/index.mjs',
    'src/lib/data-loading/study-abroad/index.mjs'
  ];
  const files = [];
  for (const file of expected) {
    files.push({
      file,
      present: await exists(rootPath(file))
    });
  }
  return {
    expected,
    files,
    missingImplementationCount: files.filter(item => !item.present).length
  };
}

async function inspectPlannedTargetState(migrationPlan, targetContentState) {
  const plannedTargets = migrationPlan.plannedTargets.map(item => item.targetPath).sort();
  const plannedSet = new Set(plannedTargets);
  const presentTargets = [];
  const missingTargets = [];
  for (const targetPath of plannedTargets) {
    if (await exists(rootPath(targetPath))) {
      presentTargets.push(targetPath);
    } else {
      missingTargets.push(targetPath);
    }
  }

  const jsonFiles = targetContentState.roots.flatMap(item => item.jsonFiles);
  const unplannedJsonFiles = jsonFiles.filter(file => !plannedSet.has(file)).sort();
  return {
    plannedTargetCount: plannedTargets.length,
    targetJsonFilesCurrentlyPresent: presentTargets.length,
    missingTargetCount: missingTargets.length,
    unplannedJsonFileCount: unplannedJsonFiles.length,
    presentTargets,
    missingTargets,
    unplannedJsonFiles
  };
}

function buildMigrationPlan(careers, exams, studyAbroad) {
  const plannedTargets = [
    {
      domain: 'careers',
      sourceFile: 'data/careers.json',
      sourceRole: 'career domain index',
      targetPath: 'content/careers/directory/domains.json',
      targetRole: 'career domain index',
      recordCount: careers.domainCount,
      action: 'plan-only'
    },
    {
      domain: 'careers',
      sourceFile: 'data/career-details.json',
      sourceRole: 'legacy career detail records',
      targetPath: 'content/careers/directory/legacy-career-details.json',
      targetRole: 'compatibility detail source until domain split is approved',
      recordCount: legacySourceState.countsByFile['data/career-details.json'] || 0,
      action: 'plan-only'
    },
    ...careers.plannedDomainTargets.map(item => ({
      domain: 'careers',
      sourceFile: item.sourceFile ? `data/${item.sourceFile}` : 'data/careers.json',
      sourceRole: 'career domain source',
      targetPath: item.targetPath,
      targetRole: `${item.targetCategory} career domain shard`,
      recordCount: item.recordCount,
      action: 'plan-only'
    })),
    {
      domain: 'exams',
      sourceFile: 'data/exams.json',
      sourceRole: 'exam directory',
      targetPath: 'content/exams/engineering/_directory-compat.json',
      targetRole: 'compatibility exam directory until category split is approved',
      recordCount: exams.examCount,
      action: 'plan-only'
    },
    ...exams.plannedDetailTargets.map(item => ({
      domain: 'exams',
      sourceFile: item.sourceFile,
      sourceRole: 'exam detail record',
      targetPath: item.targetPath,
      targetRole: `${item.targetCategory} exam detail`,
      recordCount: 1,
      action: 'plan-only'
    })),
    ...studyAbroad.plannedSectionTargets.map(item => ({
      domain: 'study-abroad',
      sourceFile: item.sourceFile,
      sourceRole: item.sourceRole,
      targetPath: item.targetPath,
      targetRole: item.targetRole,
      recordCount: item.recordCount,
      action: 'plan-only'
    }))
  ];

  const targetCollisions = findDuplicateValues(plannedTargets.map(item => item.targetPath))
    .map(targetPath => ({
      targetPath,
      sources: plannedTargets.filter(item => item.targetPath === targetPath).map(item => item.sourceFile)
    }));

  return {
    writeMode: false,
    productionFilesMoved: false,
    plannedTargets,
    summary: {
      plannedTargetCount: plannedTargets.length,
      byDomain: summarizeBy(plannedTargets, 'domain'),
      byAction: summarizeBy(plannedTargets, 'action'),
      targetCollisionCount: targetCollisions.length,
      targetCollisions
    }
  };
}

function buildStudyAbroadTargets(library, faqs) {
  const targets = [];
  for (const country of asArray(library.countries)) {
    targets.push({
      sourceFile: 'data/study-abroad.json',
      sourceRole: 'country profile',
      targetPath: `content/study-abroad/countries/${safeSlug(country.id || country.slug || country.name || 'country')}.json`,
      targetRole: 'country profile',
      recordCount: 1
    });
  }
  for (const university of asArray(library.universities)) {
    targets.push({
      sourceFile: 'data/study-abroad.json',
      sourceRole: 'official university route',
      targetPath: `content/study-abroad/institutions/${safeSlug(university.countryId || 'unknown')}/${safeSlug(university.id || university.officialName || 'university')}.json`,
      targetRole: 'official university route',
      recordCount: 1
    });
  }

  const groupedTargets = [
    ['programPathways', 'content/study-abroad/programmes/pathways.json', 'programme pathway records'],
    ['exams', 'content/study-abroad/programmes/exams.json', 'study abroad exam records'],
    ['examPlanningRecords', 'content/study-abroad/programmes/exam-planning.json', 'exam planning records'],
    ['applicationJourney', 'content/study-abroad/programmes/application-journey.json', 'application journey records'],
    ['documentChecklist', 'content/study-abroad/programmes/document-checklist.json', 'document checklist records'],
    ['officialProgrammeFeeRecords', 'content/study-abroad/fees/programme-fees.json', 'official programme-fee records'],
    ['courseFeePlanningRecords', 'content/study-abroad/fees/course-fee-planning.json', 'course-fee planning records'],
    ['scholarships', 'content/study-abroad/scholarships/scholarships.json', 'scholarship records'],
    ['visaDecisionRecords', 'content/study-abroad/visas/visa-decision-records.json', 'visa decision records'],
    ['sources', 'content/study-abroad/evidence/sources.json', 'official source catalogue'],
    ['sourcePolicy', 'content/study-abroad/evidence/source-policy.json', 'source policy'],
    ['sections', 'content/study-abroad/evidence/sections.json', 'route section metadata']
  ];

  for (const [key, targetPath, targetRole] of groupedTargets) {
    const value = library[key];
    const count = Array.isArray(value) ? value.length : value ? 1 : 0;
    if (!count) continue;
    targets.push({
      sourceFile: 'data/study-abroad.json',
      sourceRole: key,
      targetPath,
      targetRole,
      recordCount: count
    });
  }

  if (Array.isArray(faqs.faqs) && faqs.faqs.length) {
    targets.push({
      sourceFile: 'data/study-faqs.json',
      sourceRole: 'study abroad FAQs',
      targetPath: 'content/study-abroad/evidence/faqs.json',
      targetRole: 'FAQ compatibility records',
      recordCount: faqs.faqs.length
    });
  }

  return targets;
}

async function readRootJson(rel, fallback = null) {
  return readJson(rootPath(rel), fallback);
}

async function listJsonFileNames(dir) {
  try {
    return (await fs.readdir(dir)).filter(file => file.endsWith('.json')).sort();
  } catch {
    return [];
  }
}

async function collectJsonFiles(rootDir) {
  return walkFiles(rootDir, {
    relativePath: relativeToMigrationRoot,
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.json'
  });
}

function collectLegacySeoCareerSources(domains, availableFiles) {
  const available = new Set(availableFiles);
  const explicit = [];
  for (const domain of domains) {
    if (domain.file) explicit.push(domain.file);
    const detailFile = String(domain.file || '').replace(/\.json$/i, '-details.json');
    if (detailFile) explicit.push(detailFile);
  }

  const discovered = availableFiles.filter(file => {
    if (!file.endsWith('.json')) return false;
    if (file === 'careers.json') return false;
    if (/seo-content-standard|college|universit|institution|exam|question|course|compare|guide/i.test(file)) return false;
    return /detail|engineering|design|medical|law|management|commerce|psychology|media|architecture|fashion|data|science|finance|aviation|defense|education|hotel|language|geography|economics|entrepreneurship|culinary|allied|animation|arts|civil|it|logistics|agriculture|environment/i.test(file);
  });

  return unique([...explicit, ...discovered])
    .filter(file => available.has(file))
    .sort();
}

function countKeyRecords(document, key) {
  if (!document || typeof document !== 'object') return 0;
  return Array.isArray(document[key]) ? document[key].length : 0;
}

function countRecordsByKeys(document, keys) {
  if (!document) return 0;
  if (Array.isArray(document)) return document.length;
  if (typeof document !== 'object') return 0;
  for (const key of keys) {
    if (Array.isArray(document[key])) return document[key].length;
  }
  const values = Object.values(document);
  if (values.length && values.every(value => Array.isArray(value))) {
    return values.reduce((total, value) => total + value.length, 0);
  }
  return 0;
}

function classifyCareerCategory(domain) {
  const text = `${domain.id || ''} ${domain.name || ''} ${domain.description || ''}`.toLowerCase();
  if (/medicine|medical|nursing|allied|health|life-science|biology|pharmacy|doctor/.test(text)) return 'medicine';
  if (/design|architecture|animation|arts|film|fashion|media|graphics|creative|culinary|performing/.test(text)) return 'design';
  if (/commerce|finance|banking|management|marketing|economics|entrepreneur|business|actuarial/.test(text)) return 'commerce';
  if (/law|civil|defence|defense|public|education|language|geography|international|sports|humanities|social|hospitality|tourism|aviation|logistics|agriculture|environment|vocational/.test(text)) return 'humanities';
  if (/engineering/.test(text)) return 'engineering';
  return 'emerging-careers';
}

function classifyExamCategory(record) {
  const text = `${record.category || ''} ${record.domain || ''} ${record.name || ''} ${record.fullName || ''}`.toLowerCase();
  if (/medicine|medical|nursing|neet|aiims|health|pharmacy/.test(text)) return 'medical';
  if (/law|clat|ailet|lnat|llb/.test(text)) return 'law';
  if (/design|architecture|nift|nid|uceed|ceed|nata|media|film|fashion|arts/.test(text)) return 'design';
  if (/management|business|commerce|finance|mba|cat|xat|mat|cmat|gmat|bank/.test(text)) return 'management';
  if (/defence|defense|public|civil|government|upsc|ssc|nda|cds|afcat|service|teacher|education|tet|ctet/.test(text)) return 'government';
  return 'engineering';
}

function summarizeSourceTiers(sources) {
  const summary = {};
  for (const source of sources) {
    const tier = source?.tier === undefined ? 'unknown' : `tier-${source.tier}`;
    summary[tier] = (summary[tier] || 0) + 1;
  }
  return sortObject(summary);
}

function summarizeBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = item[key] || 'unknown';
    counts[value] = (counts[value] || 0) + 1;
  }
  return sortObject(counts);
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates].sort();
}

function findDuplicateValues(values) {
  return findDuplicates(values.filter(Boolean));
}

function safeSlug(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}
