#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const PROJECT_ID = 'scholyn-49ea2';
const SITE_URL = 'https://scholyn.in';
const REPOSITORY = 'kunalgautam2303-kg/Scholyn';
const ORIGIN_URL = `https://github.com/${REPOSITORY}.git`;
const FIREBASE_VERSION = '14.15.2';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: process.platform === 'win32', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed with exit code ${result.status}.`);
}

function output(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(String(result.stderr || result.stdout || '').trim() || `${command} failed.`);
  return String(result.stdout || '').trim();
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function walkFiles(root) {
  const files = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const absolute = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(absolute));
    else if (entry.isFile()) files.push(absolute);
  }
  return files;
}

function artifactHash() {
  const files = walkFiles('_site')
    .filter((file) => path.basename(file) !== 'deployment-manifest.json')
    .sort((a, b) => a.split(path.sep).join('/').localeCompare(b.split(path.sep).join('/')));
  const lines = files.map((file) => {
    const digest = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    return `${digest}  ${file.split(path.sep).join('/')}`;
  }).join('\n') + '\n';
  return crypto.createHash('sha256').update(lines).digest('hex');
}

function read(file) {
  assert(fs.existsSync(file), `Missing required production file: ${file}`);
  return fs.readFileSync(file, 'utf8');
}

function engineeringRouteReady(html) {
  const reviewed =
    html.includes('What if Engineering is not the right fit for me?')
    && html.includes('If Maths is the part you do not want');
  const safelyWithheld =
    /<meta name="robots" content="noindex,follow">/i.test(html)
    && html.includes('Scholyn quality quarantine:')
    && html.includes('Return to the verified library');
  return reviewed || safelyWithheld;
}

function schoolGatewayReady(html) {
  return ['class="sk-chooser"', 'School role stream', 'assets/css/school-gateway.css', 'assets/js/school-gateway.js',
    'auth/login.html', 'auth/register-school.html', 'auth/register-counselor.html', 'auth/register-student.html']
    .every(marker => html.includes(marker)) && !/School Dashboard demo|SCH-DEMO-001/.test(html);
}

function verifyArtifact(commit) {
  const schoolDashboard = '_site/school-dashboard/index.html';
  const schoolDashboardScript = '_site/school-dashboard/school-dashboard.js';
  if (fs.existsSync(schoolDashboard)) {
    assert(
      !/School Dashboard demo\.|Fictional records only\./i.test(read(schoolDashboard))
        && !(fs.existsSync(schoolDashboardScript) && /\bSAMPLE_SCHOOLS\s*=|\bSCH-DEMO-001\b/.test(read(schoolDashboardScript))),
      'Production deploy blocked: the School Dashboard artifact contains the demo or seeded school records.'
    );
  }

  const homepage = read('_site/index.html');
  const schoolLanding = read('_site/schools/index.html');
  assert(!homepage.includes('href="./school-dashboard/'), 'Production homepage must not link to the school demo.');
  assert(!fs.existsSync('_site/assets/js/schools.js'), 'Production must not publish the legacy school demo script.');
  assert(schoolGatewayReady(schoolLanding), 'Production school landing must show the role chooser and use real account routes.');

  const courses = read('_site/courses/index.html');
  const engineering = read('_site/courses/engineering/index.html');
  const bca = read('_site/courses/bca/index.html');
  const bscCs = read('_site/courses/bsc-computer-science/index.html');
  const publication = JSON.parse(read('_site/data/generated/institutions/publication-index.json'));
  const courseData = JSON.parse(read('_site/data/courses.json'));
  const integrity = JSON.parse(read('_site/data/generated/library-integrity.json'));

  assert(courses.includes('Start with your question.'), 'Course hub is not the counselor-style version.');
  assert(engineeringRouteReady(engineering), 'Engineering guide must be reviewed or explicitly withheld with the standard noindex page.');
  if (engineering.includes('Scholyn quality quarantine:')) {
    const queued = read('docs/course-review-queue.csv').split(/\r?\n/).some(row => row.startsWith('engineering,'));
    assert(queued, 'The Engineering quality hold must have a named review-queue entry.');
  }
  assert(bca.includes('Bachelor of Computer Applications'), 'BCA guide is missing.');
  assert(bscCs.includes('B.Sc Computer Science'), 'B.Sc Computer Science guide is missing.');
  assert(publication.status === 'government-public-only', 'Institution publication policy is not government/public-only.');
  assert(courseData?.meta?.approvedCourseCount === 229, `Expected 229 approved course profiles, found ${courseData?.meta?.approvedCourseCount ?? 'unknown'}.`);
  assert(courseData?.meta?.productionTarget === 229, 'Course production target is not 229.');
  assert(integrity?.courseLibrary?.targetProfiles === 229, 'Library integrity target is not 229 courses.');
  assert(integrity?.courseLibrary?.catalogueRecords === integrity?.courseLibrary?.approvedProfiles, 'Course catalogue/approved integrity mismatch.');
  assert(integrity?.courseLibrary?.approvedProfiles === integrity?.courseLibrary?.generatedPages, 'Course approved/generated integrity mismatch.');
  const { generatedPages, sitemapProfiles, pendingFreshnessReview } = integrity.courseLibrary;
  assert(
    Number.isSafeInteger(sitemapProfiles) && sitemapProfiles >= 0
      && Number.isSafeInteger(pendingFreshnessReview) && pendingFreshnessReview >= 0
      && generatedPages === sitemapProfiles + pendingFreshnessReview,
    'Every generated course must be indexed or in the verified freshness review queue.'
  );
  assert(integrity?.careerLibrary?.activeDomains >= 39, `Expected at least 39 canonical Career domains, found ${integrity?.careerLibrary?.activeDomains ?? 'unknown'}.`);
  assert(integrity?.careerLibrary?.canonicalProfiles === integrity?.careerLibrary?.generatedPages, 'Career canonical/generated integrity mismatch.');
  assert(integrity?.careerLibrary?.generatedPages === integrity?.careerLibrary?.sitemapProfiles, 'Career generated/sitemap integrity mismatch.');

  const manifest = JSON.parse(read('_site/deployment-manifest.json'));
  assert(manifest.commit === commit, 'Deployment manifest commit does not match the checked-out commit.');
  assert(manifest.hosting === 'firebase', 'Deployment manifest hosting target is not Firebase.');
  assert(manifest.repository === REPOSITORY && manifest.deploymentScope === 'hosting-only', 'Deployment manifest scope or repository is incorrect.');
}

function assertCurrentRemoteMain(commit) {
  const remote = output('git', ['remote', 'get-url', 'origin']);
  assert(remote === ORIGIN_URL, `Production deploy requires origin ${ORIGIN_URL}. Current origin: ${remote}.`);
  const [remoteMain, ref] = output('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/main']).split(/\s+/);
  assert(ref === 'refs/heads/main', 'Could not verify the GitHub main release ref.');
  assert(
    remoteMain === commit,
    `Production deploy blocked: checked-out commit ${commit} does not match current origin/main ${remoteMain}.`
  );
}

async function verifyLive(expected) {
  const paths = [
    ['/deployment-manifest.json', (body) => JSON.stringify(JSON.parse(body)) === JSON.stringify(expected)],
    ['/schools/', schoolGatewayReady],
    ['/courses/', (body) => body.includes('Start with your question.')],
    ['/courses/engineering/', engineeringRouteReady],
    ['/courses/bca/', (body) => body.includes('Bachelor of Computer Applications')],
    ['/courses/bsc-computer-science/', (body) => body.includes('B.Sc Computer Science')],
    ['/data/generated/institutions/publication-index.json', (body) => JSON.parse(body).status === 'government-public-only']
  ];

  for (let attempt = 1; attempt <= 18; attempt += 1) {
    let ok = true;
    for (const [pathname, validate] of paths) {
      try {
        const joiner = pathname.includes('?') ? '&' : '?';
        const response = await fetch(`${SITE_URL}${pathname}${joiner}manualqa=${expected.commit}-${attempt}`, {
          headers: { 'Cache-Control': 'no-cache' }
        });
        if (!response.ok || !validate(await response.text())) ok = false;
      } catch {
        ok = false;
      }
    }
    if (ok) return true;
    if (attempt < 18) await new Promise((resolve) => setTimeout(resolve, 10000));
  }
  return false;
}

const branch = output('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
const commit = output('git', ['rev-parse', 'HEAD']);
const allowDetached = process.env.SCHOLYN_ALLOW_DETACHED_DEPLOY === '1';
const expectedDetachedCommit = String(process.env.SCHOLYN_DEPLOY_EXPECTED_SHA || '').trim();

if (branch !== 'main') {
  assert(
    allowDetached && branch === 'HEAD' && expectedDetachedCommit === commit,
    `Production deploy must run from main, or from the guarded detached worktree created by the Windows deploy wrapper. Current branch: ${branch}.`
  );
}
assert(output('git', ['status', '--porcelain']) === '', 'Working tree must be clean before production deployment.');
assertCurrentRemoteMain(commit);

const flags = process.argv.slice(2);
const [mode] = flags;
assert(flags.length <= 1 && (mode === undefined || mode === '--prepare-only' || mode === '--publish-prepared'),
  'Usage: deploy-production-local.mjs [--prepare-only | --publish-prepared]');
const workflowRunId = process.env.GITHUB_ACTIONS === 'true'
  ? `github-${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`
  : 'manual-local';
const manifestPath = '_site/deployment-manifest.json';
let manifest;

if (mode === '--publish-prepared') {
  manifest = JSON.parse(read(manifestPath));
  assert(manifest.workflowRunId === workflowRunId, 'Prepared artifact does not belong to this workflow run.');
  assert(manifest.artifactHash === artifactHash(), 'Prepared artifact bytes have changed since validation.');
} else {
  console.log(`Building exact Scholyn production artifact for ${commit}...`);
  run('npm', ['run', 'production:build']);
  manifest = {
    commit,
    artifactHash: artifactHash(),
    workflowRunId,
    repository: REPOSITORY,
    canonicalOrigin: SITE_URL,
    hosting: 'firebase',
    deploymentScope: 'hosting-only',
    generatedAt: new Date().toISOString()
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

verifyArtifact(commit);
assertCurrentRemoteMain(commit);
if (mode === '--prepare-only') {
  console.log('Production artifact built and validated. No deployment attempted.');
} else {
  console.log('Production artifact validation passed. Deploying Firebase Hosting only...');
  run('npx', ['--yes', `firebase-tools@${FIREBASE_VERSION}`, 'deploy', '--only', 'hosting', '--project', PROJECT_ID, '--non-interactive']);

  console.log('Firebase deploy command succeeded. Verifying the exact release on scholyn.in...');
  if (!(await verifyLive(manifest))) {
    throw new Error('Firebase accepted the deploy, but scholyn.in did not converge to the exact validated artifact within the verification window.');
  }

  console.log(`Scholyn production deployment verified live for ${commit}.`);
}
