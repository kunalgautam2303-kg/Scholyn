#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fromRoot } from '../../shared/paths.mjs';
import { writeJson } from '../../shared/json.mjs';
import { writeText } from '../../shared/filesystem.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const fixtureRoot = fromRoot('.artifacts', 'validation', 'r8-domain-data-fixture');
const validatorPath = fromRoot('tools', 'validation', 'repository', 'validate-r8-domain-data-architecture.mjs');
const errors = [];
const checks = [];

await fs.rm(fixtureRoot, { recursive: true, force: true });
await createFixtureRepository(fixtureRoot);
await runValidatorAgainstFixture();

const validatorReportPath = path.join(fixtureRoot, '.artifacts', 'validation', 'r8-domain-data-architecture.json');
const report = JSON.parse(await fs.readFile(validatorReportPath, 'utf8'));

checks.push(assertCheck('fixture R8 validator status passed', report.status === 'passed'));
checks.push(assertCheck('fixture content scaffold is complete', report.scaffoldState.present === report.scaffoldState.total));
checks.push(assertCheck('fixture automation scaffold is complete', report.automationState.present === report.automationState.total));
checks.push(assertCheck('fixture career domains inventoried', report.careerState.domainCount === 3 && report.careerState.recordCount === 6));
checks.push(assertCheck('fixture exam directory and details match', report.examState.examCount === 3 && report.examState.detailCount === 3 && report.examState.directoryWithoutDetail.length === 0));
checks.push(assertCheck('fixture Study Abroad library inventoried', report.studyAbroadState.counts.countries === 2 && report.studyAbroadState.counts.universities === 3));
checks.push(assertCheck('fixture target content JSON is visible to the guard', report.targetContentState.jsonFileCount === 8));
checks.push(assertCheck('fixture planned target state is visible to R14', report.targetState.targetJsonFilesCurrentlyPresent === 8));
checks.push(assertCheck('fixture migration plan has no target collisions', report.migrationPlan.summary.targetCollisionCount === 0));
checks.push(assertCheck('fixture migration plan covers all R8 domains', ['careers', 'exams', 'study-abroad'].every(domain => report.migrationPlan.summary.byDomain[domain] > 0)));

for (const check of checks) {
  if (!check.passed) errors.push(`R8 fixture check failed: ${check.name}${check.message ? ` (${check.message})` : ''}`);
}

const fixtureReport = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  phase: 'R8 domain data migration fixture',
  policy: 'Fixture-only validation for the planned careers, exams and Study Abroad split. It does not write production content files.',
  fixtureRoot,
  validatorReport: validatorReportPath,
  checks,
  summary: {
    checksPassed: checks.filter(check => check.passed).length,
    checksTotal: checks.length,
    plannedTargets: report.migrationPlan.summary.plannedTargetCount,
    targetJsonFiles: report.targetContentState.jsonFileCount,
    warnings: report.warnings.length
  },
  errors
};

await writeJson(fromRoot('.artifacts', 'validation', 'r8-domain-data-fixture.json'), fixtureReport);

if (errors.length) {
  error(`R8 domain data fixture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('R8 domain data fixture validation passed.');
info(`Fixture checks: ${fixtureReport.summary.checksPassed}/${fixtureReport.summary.checksTotal}; planned targets: ${fixtureReport.summary.plannedTargets}; target JSON files: ${fixtureReport.summary.targetJsonFiles}.`);
info('Report: .artifacts/validation/r8-domain-data-fixture.json');

async function createFixtureRepository(root) {
  await writeFixturePackage(root);
  await writeFixtureScaffold(root);
  await writeFixtureLegacyData(root);
  await writeFixtureTargetContent(root);
}

async function writeFixturePackage(root) {
  await writeJson(path.join(root, 'package.json'), {
    name: 'r8-domain-data-fixture',
    private: true,
    type: 'module',
    scripts: {
      'seo:career-integrity': 'node scripts/validate-career-content-integrity.mjs',
      'data:study-abroad:validate': 'node scripts/validate-study-abroad-library.mjs',
      'seo:validate': 'node scripts/validate-phase2-semantic-publication.mjs',
      validate: 'npm run seo:career-integrity && npm run data:study-abroad:validate && npm run seo:validate'
    }
  });

  for (const file of [
    'scripts/validate-career-content-integrity.mjs',
    'scripts/validate-phase2-semantic-publication.mjs',
    'scripts/validate-library-depth.mjs',
    'scripts/validate-study-abroad-library.mjs',
    'scripts/scholyn-seo/data-loader.mjs',
    'scripts/scholyn-seo/generate-pages.mjs',
    'scripts/scholyn-seo/generate-sitemaps.mjs'
  ]) {
    await writeText(path.join(root, file), '#!/usr/bin/env node\n');
  }
}

async function writeFixtureScaffold(root) {
  const readmes = [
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
    'content/study-abroad/evidence/README.md',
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

  for (const file of readmes) {
    await writeText(path.join(root, file), '# Fixture\n');
  }
}

async function writeFixtureLegacyData(root) {
  await writeJson(path.join(root, 'data', 'careers.json'), {
    domains: [
      { id: 'engineering', name: 'Engineering', file: 'engineering.json' },
      { id: 'medicine', name: 'Medicine', file: 'medicine.json' },
      { id: 'data-science-artificial-intelligence', name: 'Data Science and AI', file: 'data-science-artificial-intelligence.json' }
    ]
  });
  await writeJson(path.join(root, 'data', 'engineering.json'), {
    domain: 'engineering',
    careers: [
      { id: 'software-engineer', name: 'Software Engineer' },
      { id: 'civil-engineer', name: 'Civil Engineer' }
    ]
  });
  await writeJson(path.join(root, 'data', 'medicine.json'), {
    domain: 'medicine',
    careers: [
      { id: 'doctor', name: 'Doctor' }
    ]
  });
  await writeJson(path.join(root, 'data', 'data-science-artificial-intelligence.json'), {
    domain: 'data-science-artificial-intelligence',
    careers: [
      { id: 'data-scientist', name: 'Data Scientist' },
      { id: 'ai-engineer', name: 'AI Engineer' }
    ]
  });
  await writeJson(path.join(root, 'data', 'career-details.json'), {
    careers: [
      { id: 'software-engineer', name: 'Software Engineer', overview: 'Fixture detail.' }
    ]
  });
  await writeJson(path.join(root, 'data', 'exams.json'), {
    exams: [
      { id: 'jee-main', name: 'JEE Main', category: 'engineering', domain: 'Engineering' },
      { id: 'neet-ug', name: 'NEET UG', category: 'medicine', domain: 'Medicine' },
      { id: 'clat', name: 'CLAT', category: 'law', domain: 'Law' }
    ]
  });
  await writeJson(path.join(root, 'data', 'exam-details.json'), {
    exams: [
      { id: 'jee-main', name: 'JEE Main', category: 'engineering', overview: 'Fixture detail.' },
      { id: 'neet-ug', name: 'NEET UG', category: 'medicine', overview: 'Fixture detail.' },
      { id: 'clat', name: 'CLAT', category: 'law', overview: 'Fixture detail.' }
    ]
  });
  await writeJson(path.join(root, 'data', 'study-abroad.json'), {
    schemaVersion: 1,
    libraryStatus: 'fixture',
    lastVerified: '2026-08-21',
    priorityCountryIds: ['usa', 'canada'],
    sourcePolicy: { tiers: [{ tier: 1 }] },
    sources: [
      { id: 'educationusa', tier: 1, countryIds: ['usa'] },
      { id: 'educanada', tier: 1, countryIds: ['canada'] }
    ],
    sections: [
      { id: 'countries', path: '/study-abroad/countries/' },
      { id: 'universities', path: '/study-abroad/universities/' }
    ],
    countries: [
      { id: 'usa', slug: 'usa', name: 'United States' },
      { id: 'canada', slug: 'canada', name: 'Canada' }
    ],
    universities: [
      { id: 'asu', countryId: 'usa', officialName: 'Arizona State University' },
      { id: 'waterloo', countryId: 'canada', officialName: 'University of Waterloo' },
      { id: 'toronto', countryId: 'canada', officialName: 'University of Toronto' }
    ],
    programPathways: [{ id: 'computer-science' }],
    scholarships: [{ id: 'fixture-scholarship', countryIds: ['usa'] }],
    exams: [{ id: 'ielts' }],
    applicationJourney: [{ id: 'shortlist' }],
    documentChecklist: [{ id: 'passport' }],
    examPlanningRecords: [{ examId: 'ielts' }],
    courseFeePlanningRecords: [{ id: 'computer-science-fees' }],
    officialProgrammeFeeRecords: [
      { id: 'asu-cs-fee', universityId: 'asu', countryId: 'usa' },
      { id: 'waterloo-cs-fee', universityId: 'waterloo', countryId: 'canada' }
    ],
    visaDecisionRecords: [
      { countryId: 'usa' },
      { countryId: 'canada' }
    ]
  });
  await writeJson(path.join(root, 'data', 'study-faqs.json'), {
    faqs: [
      { id: 'when-to-apply', question: 'When should I apply?' }
    ]
  });
}

async function writeFixtureTargetContent(root) {
  await writeJson(path.join(root, 'content', 'careers', 'directory', 'domains.json'), {
    domains: ['engineering', 'medicine', 'data-science-artificial-intelligence']
  });
  await writeJson(path.join(root, 'content', 'careers', 'engineering', 'engineering.json'), {
    careers: ['software-engineer', 'civil-engineer']
  });
  await writeJson(path.join(root, 'content', 'careers', 'medicine', 'medicine.json'), {
    careers: ['doctor']
  });
  await writeJson(path.join(root, 'content', 'exams', 'engineering', 'jee-main.json'), {
    id: 'jee-main'
  });
  await writeJson(path.join(root, 'content', 'exams', 'medical', 'neet-ug.json'), {
    id: 'neet-ug'
  });
  await writeJson(path.join(root, 'content', 'study-abroad', 'countries', 'usa.json'), {
    id: 'usa'
  });
  await writeJson(path.join(root, 'content', 'study-abroad', 'institutions', 'canada', 'waterloo.json'), {
    id: 'waterloo'
  });
  await writeJson(path.join(root, 'content', 'study-abroad', 'fees', 'programme-fees.json'), {
    records: ['asu-cs-fee', 'waterloo-cs-fee']
  });
}

async function runValidatorAgainstFixture() {
  const result = await runNode([validatorPath], {
    ...process.env,
    SCHOLYN_R8_ROOT: fixtureRoot
  });
  if (result.code !== 0) {
    errors.push(`R8 validator exited ${result.code}: ${result.stderr || result.stdout}`);
  }
}

function runNode(args, env) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, args, {
      cwd: fromRoot(),
      env,
      windowsHide: true
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', chunk => {
      stderr += chunk.toString();
    });
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

function assertCheck(name, passed, message = '') {
  return { name, passed: Boolean(passed), message };
}
