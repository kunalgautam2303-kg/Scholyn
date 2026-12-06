#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PATHS, fromRoot, relativeToRoot } from '../../shared/paths.mjs';
import { exists, readText, walkFiles } from '../../shared/filesystem.mjs';
import { readJson, writeJson } from '../../shared/json.mjs';
import { error, errorList, info } from '../../shared/logger.mjs';

const errors = [];
const warnings = [];
const sizeWarnings = [];

const requiredPaths = [
  'docs/architecture.md',
  'docs/migration-guide.md',
  'docs/repository-migration-status.md',
  'docs/data-model.md',
  'docs/institution-data-model.md',
  'docs/authentication.md',
  'docs/project-context.md',
  'docs/roadmap.md',
  'docs/changelog.md',
  'docs/firebase.md',
  'docs/deployment.md',
  'docs/seo.md',
  'docs/seo-implementation.md',
  'docs/contribution-guide.md',
  'src/README.md',
  'src/pages/README.md',
  'src/pages/institutions/README.md',
  'src/pages/institutions/directory/README.md',
  'src/pages/institutions/detail/README.md',
  'src/pages/institutions/detail/sections/README.md',
  'src/pages/institutions/comparison/README.md',
  'src/pages/institutions/search/README.md',
  'src/components/README.md',
  'src/features/README.md',
  'src/firebase/README.md',
  'src/lib/README.md',
  'src/lib/data-loading/README.md',
  'src/lib/data-loading/institutions/README.md',
  'src/lib/data-loading/institutions/paths.mjs',
  'src/lib/data-loading/institutions/directory.mjs',
  'src/lib/data-loading/institutions/details.mjs',
  'src/lib/data-loading/institutions/index.mjs',
  'src/styles/README.md',
  'content/README.md',
  'content/careers/README.md',
  'content/exams/README.md',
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
  'content/institutions/schemas/directory.schema.json',
  'content/institutions/schemas/profile.schema.json',
  'content/institutions/schemas/courses.schema.json',
  'content/institutions/schemas/fees.schema.json',
  'content/institutions/schemas/admissions.schema.json',
  'content/institutions/schemas/placements.schema.json',
  'content/institutions/schemas/rankings.schema.json',
  'content/institutions/schemas/scholarships.schema.json',
  'content/institutions/schemas/facilities.schema.json',
  'content/institutions/schemas/evidence.schema.json',
  'content/study-abroad/README.md',
  'content/shared/README.md',
  'tools/README.md',
  'tools/build/README.md',
  'tools/data/README.md',
  'tools/data/institutions/README.md',
  'tools/data/institutions/import/README.md',
  'tools/data/institutions/normalize/README.md',
  'tools/data/institutions/index/README.md',
  'tools/data/institutions/enrichment/README.md',
  'tools/data/institutions/validation/README.md',
  'tools/data/careers/README.md',
  'tools/data/exams/README.md',
  'tools/data/study-abroad/README.md',
  'tools/seo/README.md',
  'tools/seo/generate/README.md',
  'tools/seo/sitemap/README.md',
  'tools/seo/structured-data/README.md',
  'tools/seo/publication/README.md',
  'tools/seo/validation/README.md',
  'tools/migrations/README.md',
  'tools/migrations/active/README.md',
  'tools/migrations/active/plan-r7-institution-directory.mjs',
  'tools/migrations/active/plan-r7-institution-details.mjs',
  'tools/migrations/archive/README.md',
  'tools/release/README.md',
  'tools/release/manifest/README.md',
  'tools/release/smoke/README.md',
  'tools/release/deployment/README.md',
  'tools/validation/README.md',
  'tools/validation/repository/README.md',
  'tools/validation/site/README.md',
  'tools/validation/links/README.md',
  'tools/validation/content/README.md',
  'tools/validation/security/README.md',
  'tools/validation/performance/README.md',
  'tools/shared/paths.mjs',
  'tools/shared/filesystem.mjs',
  'tools/shared/json.mjs',
  'tools/shared/logger.mjs',
  'tools/validation/repository/validate-repository-architecture.mjs',
  'tools/validation/repository/validate-r2-documentation-artifacts.mjs',
  'tools/validation/repository/validate-r3-script-inventory.mjs',
  'tools/validation/repository/validate-r4-test-inventory.mjs',
  'tools/validation/repository/validate-r5-path-config.mjs',
  'tools/validation/repository/validate-r6-institution-architecture.mjs',
  'tools/validation/repository/validate-r7-institution-content.mjs',
  'tools/validation/repository/validate-r7-institution-directory-write.mjs',
  'tools/validation/repository/validate-r7-institution-details-write.mjs',
  'tools/validation/repository/capture-public-surface.mjs',
  'config/README.md',
  'config/firebase/README.md',
  'config/seo/README.md',
  'config/security/README.md',
  'config/validation/README.md',
  'config/routing/README.md',
  'config/environments/README.md',
  'public/images/README.md',
  'public/icons/README.md',
  'public/fonts/README.md',
  'public/favicon/README.md',
  'public/manifest/README.md',
  'public/README.md',
  'tests/README.md',
  'tests/unit/README.md',
  'tests/integration/README.md',
  'tests/data/README.md',
  'tests/data/institutions/README.md',
  'tests/data/careers/README.md',
  'tests/data/exams/README.md',
  'tests/data/study-abroad/README.md',
  'tests/security/README.md',
  'tests/security/auth/README.md',
  'tests/security/firestore/README.md',
  'tests/security/membership/README.md',
  'tests/seo/README.md',
  'tests/seo/sitemap/README.md',
  'tests/seo/publication/README.md',
  'tests/seo/structured-data/README.md',
  'tests/site/README.md',
  'tests/site/links/README.md',
  'tests/site/routes/README.md',
  'tests/site/performance/README.md',
  'tests/e2e/README.md',
  'tests/e2e/student/README.md',
  'tests/e2e/counselor/README.md',
  'tests/e2e/school/README.md',
  'tests/e2e/admin/README.md'
];

const retiredRootDocs = [
  'PROJECT_CONTEXT.md',
  'ROADMAP.md',
  'CHANGELOG.md',
  'FIREBASE_SETUP.md',
  'README_IMPLEMENTATION.md'
];

const preservedRoutes = [
  'index.html',
  'careers/index.html',
  'careers/exams.html',
  'universities/index.html',
  'institutions/index.html',
  'study-abroad/index.html',
  'auth/login.html',
  'student/dashboard.html',
  'school/dashboard.html',
  'counselor/dashboard.html',
  'dashboard/dashboard.html'
];

const preservedScripts = [
  'generate',
  'validate',
  'build',
  'production:build',
  'data:validate',
  'site:validate',
  'site:syntax',
  'seo:validate',
  'test'
];

const localArtifactRoots = [
  '.codex-qa',
  '.deployment'
];

for (const target of requiredPaths) {
  if (!(await exists(fromRoot(target)))) errors.push(`Missing architecture scaffold: ${target}`);
}

for (const target of retiredRootDocs) {
  if (await exists(fromRoot(target))) errors.push(`Documentation should live under docs/: ${target}`);
}

for (const route of preservedRoutes) {
  if (!(await exists(fromRoot(route)))) errors.push(`Public route compatibility file is missing: ${route}`);
}

const gitignore = await readText(fromRoot('.gitignore'));
if (!/(^|\r?\n)\.artifacts\/(\r?\n|$)/.test(gitignore)) errors.push('.gitignore must ignore .artifacts/');
if (!/(^|\r?\n)\.codex-qa\/(\r?\n|$)/.test(gitignore)) errors.push('.gitignore must ignore .codex-qa/');
if (!/(^|\r?\n)\.deployment\/(\r?\n|$)/.test(gitignore)) errors.push('.gitignore must ignore .deployment/');

const packageJson = await readJson(fromRoot('package.json'), {});
for (const scriptName of preservedScripts) {
  if (!packageJson.scripts?.[scriptName]) errors.push(`Core npm command is missing: ${scriptName}`);
}
if (!packageJson.scripts?.['repo:architecture']) errors.push('Repository architecture validator script is missing: repo:architecture');
if (!packageJson.scripts?.['repo:r2']) errors.push('R2 documentation/artifact validator script is missing: repo:r2');
if (!packageJson.scripts?.['repo:r3']) errors.push('R3 script inventory validator script is missing: repo:r3');
if (!packageJson.scripts?.['repo:r4']) errors.push('R4 test inventory validator script is missing: repo:r4');
if (!packageJson.scripts?.['repo:r5']) errors.push('R5 path/config validator script is missing: repo:r5');
if (!packageJson.scripts?.['repo:r6']) errors.push('R6 institution architecture validator script is missing: repo:r6');
if (!packageJson.scripts?.['repo:r7']) errors.push('R7 institution directory dry-run script is missing: repo:r7');
if (!packageJson.scripts?.['repo:r7:content']) errors.push('R7 institution content schema validator script is missing: repo:r7:content');
if (!packageJson.scripts?.['repo:r7:details']) errors.push('R7 institution details dry-run script is missing: repo:r7:details');
if (!packageJson.scripts?.['repo:r7:details:write-fixture']) errors.push('R7 institution details write fixture script is missing: repo:r7:details:write-fixture');
if (!packageJson.scripts?.['repo:r7:write-fixture']) errors.push('R7 institution directory write fixture script is missing: repo:r7:write-fixture');
if (!packageJson.scripts?.['repo:surface']) errors.push('Public-surface snapshot script is missing: repo:surface');

const trackedArtifacts = gitLsFiles('.artifacts');
if (trackedArtifacts.length) errors.push(`.artifacts/ must stay untracked; found ${trackedArtifacts.length} tracked file(s).`);

const trackedSite = gitLsFiles('_site');
if (trackedSite.length) errors.push(`_site/ must stay untracked; found ${trackedSite.length} tracked file(s).`);

const localArtifactState = await auditLocalArtifactRoots();

if (await exists(PATHS.data)) warnings.push('Legacy data/ is still active. Keep it authoritative until content/ migration parity is proven.');
if (await exists(PATHS.scripts)) warnings.push('Legacy scripts/ is still active. Move one subsystem at a time with stable npm commands.');
if (await exists(PATHS.assets)) warnings.push('Legacy assets/ is still active. Do not move asset references without route and site validation.');

await collectSizeWarnings();

const report = {
  schemaVersion: 1,
  status: errors.length ? 'failed' : 'passed',
  generatedAt: new Date().toISOString(),
  policy: 'Repository restructuring must be non-destructive: preserve public URLs, npm commands, Firebase behavior, generated-output policy, and current legacy paths until parity is proven.',
  requiredPaths,
  preservedRoutes,
  preservedScripts,
  localArtifactRoots,
  localArtifactState,
  errors,
  warnings,
  sizeWarningSummary: summarizeSizeWarnings(sizeWarnings),
  sizeWarnings: sizeWarnings.slice(0, 100)
};

await writeJson(fromRoot('.artifacts', 'validation', 'repository-architecture.json'), report);

if (errors.length) {
  error(`Repository architecture validation failed with ${errors.length} error(s).`);
  errorList(errors);
  process.exit(1);
}

info('Repository architecture validation passed.');
info(`Advisory warnings: ${warnings.length}; file-size warnings: ${sizeWarnings.length}.`);
info('Report: .artifacts/validation/repository-architecture.json');

async function collectSizeWarnings() {
  const files = await walkFiles(PATHS.root, {
    relativePath: relativeToRoot,
    shouldSkipDirectory
  });
  for (const file of files) {
    const rel = relativeToRoot(file);
    const ext = path.extname(file).toLowerCase();
    const stat = await fs.stat(file);
    const bytes = stat.size;
    const rule = sizeRule(rel, ext);
    if (!rule || bytes <= rule.warningBytes) continue;
    sizeWarnings.push({
      file: rel,
      bytes,
      warningBytes: rule.warningBytes,
      category: rule.category,
      note: rule.note
    });
  }
  sizeWarnings.sort((first, second) => second.bytes - first.bytes || first.file.localeCompare(second.file));
}

function sizeRule(rel, ext) {
  if (rel.startsWith('data/archive/')) return null;
  if (rel.startsWith('.git/')) return null;
  if (rel.startsWith('.seo/')) return null;
  if (rel.startsWith('.artifacts/')) return null;
  if (rel.startsWith('_site/')) return null;
  if (rel.startsWith('tmp/')) return null;
  if (rel.includes('/node_modules/') || rel.startsWith('node_modules/')) return null;
  if (['.js', '.mjs', '.cjs'].includes(ext)) return {
    category: 'JavaScript module',
    warningBytes: 40 * 1024,
    note: 'Prefer smaller modules during future src/ or tools/ migration.'
  };
  if (ext === '.css') return {
    category: 'CSS module',
    warningBytes: 30 * 1024,
    note: 'Prefer smaller page or component styles during future style migration.'
  };
  if (ext === '.json') return {
    category: 'Editable JSON',
    warningBytes: 1024 * 1024,
    note: 'Prefer sharded source content below 1 MB where practical.'
  };
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) return {
    category: 'Image asset',
    warningBytes: 500 * 1024,
    note: 'Prefer optimized static assets before public/ migration.'
  };
  return null;
}

function summarizeSizeWarnings(items) {
  return items.reduce((summary, item) => {
    summary[item.category] = (summary[item.category] || 0) + 1;
    return summary;
  }, {});
}

function shouldSkipDirectory(rel) {
  return rel === '.git'
    || rel === 'node_modules'
    || rel === '_site'
    || rel === 'tmp'
    || rel === '.seo'
    || rel === '.artifacts'
    || rel === 'data/archive';
}

function gitLsFiles(target) {
  const result = spawnSync('git', ['ls-files', target], {
    cwd: PATHS.root,
    encoding: 'utf8'
  });
  if (result.status !== 0) return [];
  return result.stdout.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

async function auditLocalArtifactRoots() {
  const state = {};
  for (const root of localArtifactRoots) {
    const tracked = gitLsFiles(root);
    const present = [];
    for (const file of tracked) {
      if (await exists(fromRoot(file))) present.push(file);
    }
    state[root] = {
      trackedCount: tracked.length,
      presentTrackedCount: present.length,
      presentTrackedFiles: present.slice(0, 25)
    };
    if (present.length) {
      errors.push(`${root}/ must not contain tracked local artifact files; found ${present.length} present tracked file(s).`);
    } else if (tracked.length) {
      warnings.push(`${root}/ has ${tracked.length} tracked file(s) pending removal from Git.`);
    }
  }
  return state;
}
