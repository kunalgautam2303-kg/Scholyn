#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fromRoot } from '../../shared/paths.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';
import { loadInstitutionDetails } from '../../../src/lib/data-loading/institutions/index.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r7-details-write-fixture');
const plannerPath = fromRoot('tools', 'migrations', 'active', 'plan-r7-institution-details.mjs');
const reportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r7-institution-details-plan.json');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixture(fixtureRoot);

const baseEnv = {
  ...process.env,
  SCHOLYN_R7_ROOT: fixtureRoot,
  SCHOLYN_R7_DETAILS_LIMIT: '2'
};

const writeResult = spawnSync(process.execPath, [plannerPath, '--write'], {
  cwd: fromRoot(),
  env: baseEnv,
  encoding: 'utf8'
});
checks.push(assertCheck(
  'fixture details write mode exits successfully',
  writeResult.status === 0,
  writeResult.stderr || writeResult.stdout
));

const writeReport = await readJson(reportPath, {});
checks.push(assertCheck(
  'fixture details write report marks write completion',
  writeReport.mode === 'write'
    && writeReport.writeRequested === true
    && writeReport.writeCompleted === true
));
checks.push(assertCheck(
  'fixture details write report records expected scope',
  writeReport.eligibleInstitutionCount === 3
    && writeReport.plannedInstitutionCount === 2
    && writeReport.deferredInstitutionCount === 1
    && writeReport.writtenFileCount === 18
));

const firstDetails = await loadInstitutionDetails('fixture-college-001', { root: fixtureRoot });
checks.push(assertCheck(
  'explicit loader reads written target details',
  firstDetails?.sourceLayer === 'content/institutions/details'
    && firstDetails.sourceFiles.length === 9
    && firstDetails.sections.profile.name === 'Fixture College 001'
    && firstDetails.sections.courses.courses.length === 1
    && firstDetails.sections.scholarships.scholarships.length === 1
    && firstDetails.sections.evidence.evidence.length === 7
));

const dryRunAfterWrite = spawnSync(process.execPath, [plannerPath], {
  cwd: fromRoot(),
  env: baseEnv,
  encoding: 'utf8'
});
const parityReport = await readJson(reportPath, {});
checks.push(assertCheck(
  'dry-run after fixture details write requires and passes target parity',
  dryRunAfterWrite.status === 0
    && parityReport.targetComparison?.required === true
    && parityReport.targetComparison?.matches === true
    && parityReport.targetComparison?.mismatchedFileCount === 0
));

const secondWriteResult = spawnSync(process.execPath, [plannerPath, '--write'], {
  cwd: fromRoot(),
  env: baseEnv,
  encoding: 'utf8'
});
checks.push(assertCheck(
  'fixture details write mode refuses to overwrite existing target files',
  secondWriteResult.status !== 0
    && /content\/institutions\/details already contains JSON files/.test(`${secondWriteResult.stdout}\n${secondWriteResult.stderr}`)
));

const finalDryRunResult = spawnSync(process.execPath, [plannerPath], {
  cwd: fromRoot(),
  env: baseEnv,
  encoding: 'utf8'
});
const finalReport = await readJson(reportPath, {});
checks.push(assertCheck(
  'fixture details final report is a passing post-write parity dry-run',
  finalDryRunResult.status === 0
    && finalReport.status === 'passed'
    && finalReport.mode === 'dry-run'
    && finalReport.targetComparison?.required === true
    && finalReport.targetComparison?.matches === true
));

for (const check of checks) {
  if (!check.passed) errors.push(`R7 details write fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const validationReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R7 institution details fixture write validation',
  fixtureRoot: path.relative(fromRoot(), fixtureRoot).replace(/\\/g, '/'),
  planner: 'tools/migrations/active/plan-r7-institution-details.mjs',
  checks,
  errors
};
await writeJson(fromRoot('.artifacts', 'validation', 'r7-institution-details-write-fixture.json'), validationReport);

if (errors.length) {
  error(`R7 details write fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R7 details write fixture validation passed.');
info(`Checks: ${checks.filter(check => check.passed).length}/${checks.length}.`);
info('Report: .artifacts/validation/r7-institution-details-write-fixture.json');

async function createFixture(root) {
  const institutions = [];
  const directoryRecords = [];
  const publicationRecords = [];
  const programs = [];
  const admissions = [];
  const fees = [];
  const placements = [];
  const rankings = [];
  const scholarships = [];
  const facilities = [];
  const verifications = [];

  for (let index = 1; index <= 3; index += 1) {
    const id = `fixture-college-${String(index).padStart(3, '0')}`;
    const slug = `fixture-college-${String(index).padStart(3, '0')}`;
    const name = `Fixture College ${String(index).padStart(3, '0')}`;
    institutions.push({
      id,
      name,
      type: 'College',
      officialWebsite: `https://example.edu/${slug}`,
      summary: `${name} fixture summary.`,
      indexable: true,
      location: {
        city: 'Fixture City',
        state: index % 2 ? 'Delhi' : 'Maharashtra',
        country: 'India'
      }
    });
    directoryRecords.push({
      id,
      name,
      slug,
      type: 'College',
      city: 'Fixture City',
      state: index % 2 ? 'Delhi' : 'Maharashtra',
      streams: ['Engineering'],
      shortDescription: `${name} fixture summary.`,
      officialWebsite: `https://example.edu/${slug}`,
      detailStatus: 'enriched'
    });
    publicationRecords.push({
      id,
      slug,
      title: name,
      type: 'universities',
      pathname: `/universities/${slug}/`,
      lastVerifiedAt: '2026-08-21'
    });
    programs.push({
      id: `prg-${id}`,
      institutionId: id,
      name: 'B.Tech Computer Science',
      details: {
        level: 'UG',
        stream: 'Engineering',
        duration: '4 years',
        sourceUrl: `https://example.edu/${slug}/courses`
      }
    });
    admissions.push({
      id: `adm-${id}`,
      institutionId: id,
      admissionsWebsite: `https://example.edu/${slug}/admissions`,
      admissionsWebsiteLabel: 'Fixture admissions',
      admissionProcess: 'Fixture admission process.',
      entranceExams: ['Fixture Entrance']
    });
    fees.push({
      id: `fee-${id}`,
      institutionId: id,
      feeSource: `https://example.edu/${slug}/fees`,
      feeStructure: {
        title: 'Fixture tuition',
        items: [{ program: 'B.Tech Computer Science', amount: 'INR 1000', frequency: 'annual' }]
      }
    });
    placements.push({
      id: `plc-${id}`,
      institutionId: id,
      placement: {
        summary: 'Fixture placement summary.',
        sourceUrl: `https://example.edu/${slug}/placements`
      }
    });
    rankings.push({
      id: `rnk-${id}`,
      institutionId: id,
      rankings: ['Fixture ranking note']
    });
    scholarships.push({
      id: `sch-${id}`,
      institutionId: id,
      scholarships: ['Fixture scholarship note']
    });
    facilities.push({
      id: `fac-${id}`,
      institutionId: id,
      facilities: ['Fixture library', 'Fixture lab']
    });
    for (const dataset of ['courses', 'admissions', 'fees', 'placements', 'rankings', 'scholarships', 'facilities']) {
      verifications.push({
        id: `ver-${id}-${dataset}`,
        institutionId: id,
        dataset,
        recordIds: [`${dataset.slice(0, 3)}-${id}`],
        officialSource: `https://example.edu/${slug}/${dataset}`,
        sourceType: 'institution_official',
        sources: [{
          url: `https://example.edu/${slug}/${dataset}`,
          label: `Fixture ${dataset}`,
          sourceType: 'institution_official'
        }],
        lastVerified: '2026-08-21',
        status: 'verified'
      });
    }
  }

  await writeJson(path.join(root, 'content', 'institutions', 'directory', 'part-001.json'), {
    schemaVersion: 1,
    records: directoryRecords
  });
  await writeJson(path.join(root, 'data', 'institutions', 'institutions.json'), {
    schemaVersion: 1,
    institutions
  });
  await writeJson(path.join(root, 'data', 'institutions', 'programs.json'), {
    schemaVersion: 1,
    programs,
    streamMappings: []
  });
  await writeJson(path.join(root, 'data', 'institutions', 'admissions.json'), {
    schemaVersion: 1,
    admissions
  });
  await writeJson(path.join(root, 'data', 'institutions', 'fees.json'), {
    schemaVersion: 1,
    fees
  });
  await writeJson(path.join(root, 'data', 'institutions', 'placements.json'), {
    schemaVersion: 1,
    placements
  });
  await writeJson(path.join(root, 'data', 'institutions', 'rankings.json'), {
    schemaVersion: 1,
    rankings
  });
  await writeJson(path.join(root, 'data', 'institutions', 'scholarships.json'), {
    schemaVersion: 1,
    scholarships
  });
  await writeJson(path.join(root, 'data', 'institutions', 'facilities.json'), {
    schemaVersion: 1,
    facilities
  });
  await writeJson(path.join(root, 'data', 'institutions', 'verification.json'), {
    schemaVersion: 1,
    verifications
  });
  for (const [file, collection] of [
    ['accreditation.json', 'accreditation'],
    ['contacts.json', 'contacts'],
    ['hostels.json', 'hostels'],
    ['social-links.json', 'socialLinks']
  ]) {
    await writeJson(path.join(root, 'data', 'institutions', file), {
      schemaVersion: 1,
      [collection]: []
    });
  }
  await writeJson(path.join(root, 'data', 'generated', 'institutions', 'publication-index.json'), {
    schemaVersion: 1,
    records: publicationRecords
  });
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}
