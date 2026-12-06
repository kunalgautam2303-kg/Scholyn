#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, fileSize, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, sortObject, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const requiredInstitutionScaffold = [
  'content/institutions/README.md',
  'content/institutions/directory/README.md',
  'content/institutions/details/README.md',
  'content/institutions/registries/README.md',
  'content/institutions/registries/aishe/README.md',
  'content/institutions/registries/ugc/README.md',
  'content/institutions/registries/aicte/README.md',
  'content/institutions/registries/nmc/README.md',
  'content/institutions/registries/coa/README.md',
  'content/institutions/registries/other-regulators/README.md',
  'content/institutions/evidence/README.md',
  'content/institutions/evidence/official-websites/README.md',
  'content/institutions/evidence/admission-portals/README.md',
  'content/institutions/evidence/fee-documents/README.md',
  'content/institutions/evidence/regulator-sources/README.md',
  'content/institutions/schemas/README.md',
  'src/pages/institutions/README.md',
  'src/pages/institutions/directory/README.md',
  'src/pages/institutions/detail/README.md',
  'src/pages/institutions/detail/sections/README.md',
  'src/pages/institutions/comparison/README.md',
  'src/pages/institutions/search/README.md',
  'src/lib/data-loading/README.md',
  'src/lib/data-loading/institutions/README.md',
  'src/lib/data-loading/institutions/paths.mjs',
  'src/lib/data-loading/institutions/directory.mjs',
  'src/lib/data-loading/institutions/details.mjs',
  'src/lib/data-loading/institutions/index.mjs'
];

const requiredSchemas = [
  'directory.schema.json',
  'profile.schema.json',
  'courses.schema.json',
  'fees.schema.json',
  'admissions.schema.json',
  'placements.schema.json',
  'rankings.schema.json',
  'scholarships.schema.json',
  'facilities.schema.json',
  'evidence.schema.json'
];

const currentAuthoritativeFiles = [
  'data/institutions/institutions.json',
  'data/institutions/programs.json',
  'data/institutions/verification.json',
  'data/registry/aishe/search-manifest.json',
  'data/generated/institutions/coverage-report.json',
  'data/generated/institutions/publication-index.json',
  'data/generated/institutions/search-index.json'
];

const errors = [];
const warnings = [];

const scaffoldState = await checkRequiredFiles(requiredInstitutionScaffold, 'Required R6 institution scaffold is missing');
const schemaState = await validateSchemas();
const loaderState = await validateLoaderModules();
const contentState = await inspectTargetContentState();
const legacyState = await inspectCurrentAuthoritativeState();

if (legacyState.presentFiles.length) {
  warnings.push('Legacy institution data roots remain authoritative until R6/R7 parity migration is approved.');
}
if (contentState.directoryJsonFiles.length || contentState.detailJsonFiles.length) {
  warnings.push('Target institution content contains JSON files; verify this is intentional source migration work.');
}

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R6 institution directory/details architecture guard',
  policy: 'R6 establishes institution directory/detail/registry/evidence/schema contracts and application loader lanes without moving the current authoritative data or changing generated public pages.',
  scaffoldState,
  schemaState,
  loaderState,
  contentState,
  legacyState,
  errors,
  warnings
};

await writeJson(fromRoot('.artifacts', 'validation', 'r6-institution-architecture.json'), report);

if (errors.length) {
  error(`R6 institution architecture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R6 institution architecture validation passed.');
info(`Scaffold files: ${scaffoldState.present}/${scaffoldState.total}; schemas: ${schemaState.valid}/${schemaState.total}; loader checks: ${loaderState.passed}/${loaderState.total}; target detail dirs: ${contentState.detailDirectoryCount}.`);
info(`Legacy authoritative files present: ${legacyState.presentFiles.length}; warnings: ${warnings.length}.`);
info('Report: .artifacts/validation/r6-institution-architecture.json');

async function checkRequiredFiles(files, messagePrefix) {
  const missing = [];
  for (const file of files) {
    if (!(await exists(fromRoot(file)))) missing.push(file);
  }
  for (const file of missing) errors.push(`${messagePrefix}: ${file}`);
  return {
    total: files.length,
    present: files.length - missing.length,
    missing
  };
}

async function validateSchemas() {
  const schemaDir = fromRoot('content/institutions/schemas');
  const items = [];
  for (const fileName of requiredSchemas) {
    const rel = `content/institutions/schemas/${fileName}`;
    const fullPath = path.join(schemaDir, fileName);
    const schema = await readJson(fullPath, null);
    const item = {
      file: rel,
      present: Boolean(schema),
      id: schema?.$id || '',
      title: schema?.title || '',
      rootType: schema?.type || '',
      required: Array.isArray(schema?.required) ? schema.required : []
    };
    items.push(item);
    if (!schema) {
      errors.push(`Institution schema is missing or invalid JSON: ${rel}`);
      continue;
    }
    if (schema.$schema !== 'https://json-schema.org/draft/2020-12/schema') {
      errors.push(`Institution schema must use JSON Schema 2020-12: ${rel}`);
    }
    if (!schema.$id?.startsWith('https://scholyn.in/schemas/institutions/')) {
      errors.push(`Institution schema has unexpected $id: ${rel}`);
    }
    if (schema.type !== 'object') {
      errors.push(`Institution schema root must be an object: ${rel}`);
    }
    if (!schema.required?.includes('schemaVersion')) {
      errors.push(`Institution schema must require schemaVersion: ${rel}`);
    }
  }

  return {
    total: requiredSchemas.length,
    valid: items.filter(item => item.present && item.id && item.rootType === 'object').length,
    items
  };
}

async function validateLoaderModules() {
  const checks = [];
  const fixtureRoot = fromRoot('.artifacts', 'validation', 'r6-loader-fixture');
  const loaderUrl = pathToFileURL(fromRoot('src/lib/data-loading/institutions/index.mjs')).href;

  try {
    await fs.rm(fixtureRoot, { recursive: true, force: true });
    await createContentLoaderFixture(path.join(fixtureRoot, 'content-mode'));
    await createLegacyLoaderFixture(path.join(fixtureRoot, 'legacy-mode'));

    const loader = await import(`${loaderUrl}?r6=${Date.now()}`);
    const contentRoot = path.join(fixtureRoot, 'content-mode');
    const legacyRoot = path.join(fixtureRoot, 'legacy-mode');

    const contentDirectory = await loader.loadInstitutionDirectory({ root: contentRoot });
    checks.push(assertCheck(
      'loads target content directory shards before legacy data',
      contentDirectory.sourceLayer === 'content/institutions/directory'
        && contentDirectory.records.length === 2
        && contentDirectory.records[0].id === 'fixture-college-1'
    ));

    const forcedContentDirectory = await loader.loadInstitutionDirectory({ root: contentRoot, source: 'content' });
    checks.push(assertCheck(
      'loads institution directory from the explicit content source',
      forcedContentDirectory.sourceLayer === 'content/institutions/directory'
        && forcedContentDirectory.records.length === 2
    ));

    const contentInstitution = await loader.loadInstitution('fixture-college-1', { root: contentRoot });
    checks.push(assertCheck(
      'combines target directory and schema-aligned detail sections by institutionId',
      contentInstitution?.details?.sourceLayer === 'content/institutions/details'
        && contentInstitution.details.sourceFiles.length === 9
        && contentInstitution.details.sections.profile.name === 'Fixture College'
        && contentInstitution.details.sections.courses.courses.length === 1
        && contentInstitution.details.sections.fees.fees.length === 1
        && contentInstitution.details.sections.admissions.admissions.length === 1
        && contentInstitution.details.sections.placements.placements.length === 1
        && contentInstitution.details.sections.rankings.rankings.length === 1
        && contentInstitution.details.sections.scholarships.scholarships.length === 1
        && contentInstitution.details.sections.facilities.facilities.length === 1
        && contentInstitution.details.sections.evidence.evidence.length === 1
    ));

    const legacyDirectory = await loader.loadInstitutionDirectory({ root: legacyRoot });
    checks.push(assertCheck(
      'falls back to current data/institutions canonical directory',
      legacyDirectory.sourceLayer === 'data/institutions'
        && legacyDirectory.records.length === 1
        && legacyDirectory.records[0].slug === 'published-legacy-college'
        && legacyDirectory.records[0].detailStatus === 'enriched'
    ));

    const forcedLegacyDirectory = await loader.loadInstitutionDirectory({ root: legacyRoot, source: 'legacy' });
    checks.push(assertCheck(
      'loads institution directory from the explicit legacy source',
      forcedLegacyDirectory.sourceLayer === 'data/institutions'
        && forcedLegacyDirectory.records.length === 1
        && forcedLegacyDirectory.records[0].id === 'legacy-college-1'
    ));

    const legacyInstitution = await loader.loadInstitution('legacy-college-1', { root: legacyRoot });
    checks.push(assertCheck(
      'combines legacy profile, courses, fees and evidence records',
      legacyInstitution?.details?.sourceLayer === 'data/institutions'
        && legacyInstitution.details.sections.profile.slug === 'legacy-college'
        && legacyInstitution.details.sections.courses.programs.length === 1
        && legacyInstitution.details.sections.fees.records.length === 1
        && legacyInstitution.details.sections.evidence.records.length === 1
    ));
  } catch (exception) {
    checks.push({
      name: 'imports and runs institution data loaders',
      passed: false,
      message: exception?.stack || exception?.message || String(exception)
    });
  }

  for (const check of checks) {
    if (!check.passed) {
      errors.push(`R6 institution loader check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
    }
  }

  return {
    total: checks.length,
    passed: checks.filter(check => check.passed).length,
    checks
  };
}

async function inspectTargetContentState() {
  const directoryJsonFiles = await collectJsonFiles(PATHS.institutionDirectory);
  const detailJsonFiles = await collectJsonFiles(PATHS.institutionDetails);
  const registryJsonFiles = await collectJsonFiles(PATHS.institutionRegistries);
  const evidenceJsonFiles = await collectJsonFiles(PATHS.institutionEvidence);
  const detailProfileFiles = detailJsonFiles.filter(file => file.endsWith('/profile.json'));
  const detailLeafDirectories = Array.from(new Set(detailProfileFiles.map(file => path.posix.dirname(file)))).sort();
  const detailDirectories = await collectDirectories(PATHS.institutionDetails);

  if (detailLeafDirectories.length > 500) {
    errors.push(`Target detail layer has too many enriched detail directories for the first R7 batch: ${detailLeafDirectories.length}`);
  }

  return {
    directoryJsonFiles,
    detailJsonFiles,
    registryJsonFiles,
    evidenceJsonFiles,
    detailDirectoryCount: detailLeafDirectories.length,
    detailDirectorySample: detailLeafDirectories.slice(0, 50),
    nestedDirectoryCount: detailDirectories.length,
    nestedDirectorySample: detailDirectories.slice(0, 50)
  };
}

async function inspectCurrentAuthoritativeState() {
  const files = [];
  for (const rel of currentAuthoritativeFiles) {
    files.push({
      file: rel,
      present: await exists(fromRoot(rel)),
      bytes: await fileSize(fromRoot(rel))
    });
  }

  const coverage = await readJson(fromRoot('data/generated/institutions/coverage-report.json'), {});
  const publication = await readJson(fromRoot('data/generated/institutions/publication-index.json'), {});
  const aishe = await readJson(fromRoot('data/registry/aishe/search-manifest.json'), {});

  return {
    files,
    presentFiles: files.filter(item => item.present).map(item => item.file),
    counts: sortObject({
      aisheTotal: aishe.counts?.total || null,
      canonicalPublicMasterRecords: coverage.publicMasterRecordCount || null,
      canonicalInternalOnlyRecords: coverage.internalOnlyMasterRecordCount || null,
      canonicalUniqueSourceRecords: coverage.uniqueSourceRecordCount || null,
      publicPublicationRecords: Array.isArray(publication.records) ? publication.records.length : null
    })
  };
}

async function collectJsonFiles(root) {
  const files = await walkFiles(root, {
    relativePath: relativeToRoot,
    includeFile: filePath => path.extname(filePath).toLowerCase() === '.json'
  });
  return files.map(relativeToRoot).sort();
}

async function createContentLoaderFixture(root) {
  await writeFixtureJson(path.join(root, 'content/institutions/directory/part-001.json'), {
    schemaVersion: 1,
    records: [
      {
        id: 'fixture-college-1',
        name: 'Fixture College',
        slug: 'fixture-college',
        type: 'College',
        city: 'Delhi',
        state: 'Delhi',
        streams: ['Engineering'],
        detailStatus: 'enriched'
      },
      {
        id: 'fixture-college-2',
        name: 'Fixture Institute',
        slug: 'fixture-institute',
        type: 'Institute',
        city: 'Pune',
        state: 'Maharashtra',
        detailStatus: 'directory-only'
      }
    ]
  });

  const detailDir = path.join(root, 'content/institutions/details/delhi/fixture-college');
  await writeFixtureJson(path.join(detailDir, 'profile.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    name: 'Fixture College',
    slug: 'fixture-college',
    state: 'Delhi',
    city: 'Delhi',
    evidenceIds: ['fixture-evidence-1']
  });
  await writeFixtureJson(path.join(detailDir, 'courses.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    courses: [{
      name: 'B.Tech Computer Science',
      level: 'UG',
      stream: 'Engineering',
      duration: '4 years',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'fees.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    fees: [{
      label: 'Tuition fee',
      amount: 1000,
      currency: 'INR',
      period: 'annual',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'admissions.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    admissions: [{
      label: 'Undergraduate admission',
      eligibility: 'Fixture eligibility note.',
      exam: 'Fixture Entrance',
      applicationUrl: 'https://example.edu/admissions',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'placements.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    placements: [{
      label: 'Placement summary',
      value: 'Fixture placement note.',
      year: '2026',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'rankings.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    rankings: [{
      label: 'Fixture ranking',
      rank: 1,
      rankingBody: 'Fixture ranking body.',
      category: 'Engineering',
      year: '2026',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'scholarships.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    scholarships: [{
      label: 'Fixture scholarship',
      description: 'Fixture scholarship note.',
      amount: 1000,
      currency: 'INR',
      eligibility: 'Fixture eligibility.',
      applicationUrl: 'https://example.edu/scholarships',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'facilities.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    facilities: [{
      label: 'Library',
      category: 'Academic',
      description: 'Fixture facility note.',
      evidenceIds: ['fixture-evidence-1']
    }]
  });
  await writeFixtureJson(path.join(detailDir, 'evidence.json'), {
    schemaVersion: 1,
    institutionId: 'fixture-college-1',
    evidence: [{
      id: 'fixture-evidence-1',
      title: 'Fixture official source',
      url: 'https://example.edu',
      sourceType: 'institution',
      accessedAt: '2026-08-21',
      claimDomains: ['profile', 'courses']
    }]
  });
}

async function createLegacyLoaderFixture(root) {
  await writeFixtureJson(path.join(root, 'data/institutions/institutions.json'), {
    schemaVersion: 1,
    institutions: [{
      id: 'legacy-college-1',
      name: 'Legacy College',
      type: 'College',
      officialWebsite: 'https://example.edu',
      summary: 'Legacy source fixture.',
      indexable: true,
      location: { city: 'Mumbai', state: 'Maharashtra', country: 'India' }
    }]
  });
  await writeFixtureJson(path.join(root, 'data/institutions/programs.json'), {
    schemaVersion: 1,
    programs: [{
      id: 'legacy-program-1',
      institutionId: 'legacy-college-1',
      order: 1,
      name: 'BBA'
    }],
    streamMappings: [{
      id: 'legacy-streams-1',
      institutionId: 'legacy-college-1',
      streams: ['Management']
    }]
  });
  await writeFixtureJson(path.join(root, 'data/institutions/verification.json'), {
    schemaVersion: 1,
    verifications: [{
      id: 'legacy-verification-1',
      institutionId: 'legacy-college-1',
      dataset: 'institutions',
      status: 'verified'
    }]
  });
  await writeFixtureJson(path.join(root, 'data/institutions/fees.json'), {
    schemaVersion: 1,
    fees: [{
      id: 'legacy-fee-1',
      institutionId: 'legacy-college-1',
      amount: 1000
    }]
  });
  await writeFixtureJson(path.join(root, 'data/generated/institutions/publication-index.json'), {
    schemaVersion: 1,
    records: [{
      id: 'legacy-college-1',
      slug: 'published-legacy-college',
      pathname: '/universities/published-legacy-college/'
    }]
  });
}

async function writeFixtureJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}

async function collectDirectories(root) {
  const fs = await import('node:fs/promises');
  const output = [];
  await collectDirectoriesRecursive(root, output, fs);
  return output.map(relativeToRoot).sort();
}

async function collectDirectoriesRecursive(root, output, fs) {
  let entries = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch {
    return output;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const fullPath = path.join(root, entry.name);
    output.push(fullPath);
    await collectDirectoriesRecursive(fullPath, output, fs);
  }
  return output;
}
