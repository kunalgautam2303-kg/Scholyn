import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const placeholder = /not published until verified|check programme rules|varies by employer|depends on the selected programme or employer|depends on selected programme\/employer|check the exact course or employer requirement/i;

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function readText(file) {
  return fs.readFile(path.join(root, file), 'utf8');
}

function requireUseful(value, label) {
  const text = String(value ?? '').trim();
  assert.ok(text, `${label} must not be blank`);
  assert.equal(placeholder.test(text), false, `${label} still contains placeholder copy: ${text}`);
}

function requireSalary(record, label) {
  assert.ok(record && typeof record === 'object', `${label} salary benchmark is missing`);
  requireUseful(record.status, `${label} salary status`);
  requireUseful(record.benchmarkRole, `${label} benchmark role`);
  requireUseful(record.sourceName, `${label} salary source`);
  assert.ok(String(record.sourceScope || record.sourceUrl || '').trim(), `${label} must explain or link its salary evidence`);

  const marketMode = record.displayMode === 'market-range' || Boolean(record.low || record.average || record.high);
  if (marketMode) {
    requireUseful(record.low, `${label} salary low`);
    requireUseful(record.average, `${label} salary average`);
    requireUseful(record.high, `${label} salary high`);
  } else {
    requireUseful(record.fresher, `${label} fresher salary`);
    requireUseful(record.midLevel, `${label} mid-level salary`);
    requireUseful(record.seniorLevel, `${label} senior salary`);
  }

  if (['exact', 'official-pay'].includes(record.status)) {
    requireUseful(record.sourceUrl, `${label} exact/official salary URL`);
  }
}

test('every current Career Library entry has a complete V2 dossier and salary benchmark', async () => {
  const index = await readJson(path.join(dataDir, 'careers.json'));
  const salary = await readJson(path.join(dataDir, 'career-salary-benchmarks.json'));
  const completion = await readJson(path.join(dataDir, 'generated', 'career-library-completion.json'));

  let total = 0;
  for (const domain of index.domains || []) {
    const list = await readJson(path.join(dataDir, domain.file));
    const details = await readJson(path.join(dataDir, String(domain.file).replace(/\.json$/i, '-details.json')));
    const byId = new Map((details.careers || []).map(career => [career.id, career]));

    for (const identity of list.careers || []) {
      total += 1;
      const key = `${domain.id}/${identity.id}`;
      const career = byId.get(identity.id);
      assert.ok(career, `${key} is listed but has no detail profile`);
      assert.equal(career.schemaVersion, 2, `${key} must use Career V2`);
      assert.equal(career.profileComplete, true, `${key} must be a complete profile`);
      assert.equal(career.completionStatus?.status, 'complete-current-library-profile', `${key} was not processed by the completion build`);

      requireUseful(career.overview, `${key} overview`);
      requireUseful(career.whyChoose, `${key} whyChoose`);
      requireUseful(career.educationPath, `${key} educationPath`);
      requireUseful(career.futureScope, `${key} futureScope`);
      requireUseful(career.aiImpact, `${key} aiImpact`);
      requireUseful(career.workEnvironment, `${key} workEnvironment`);

      assert.ok(Array.isArray(career.dailyWork) && career.dailyWork.length >= 3, `${key} needs at least three day-to-day work items`);
      assert.ok(Array.isArray(career.skills) && career.skills.length >= 4, `${key} needs at least four skills`);
      assert.ok(Array.isArray(career.faqs) && career.faqs.length >= 10, `${key} needs a substantive FAQ set`);
      assert.ok(Array.isArray(career.sources) && career.sources.length > 0, `${key} needs verification sources`);

      const stream = career.schoolPathway?.streamEligibility || {};
      for (const name of ['sciencePCM', 'sciencePCB', 'commerce', 'humanities']) {
        requireUseful(stream[name], `${key} streamEligibility.${name}`);
      }

      const requirements = career.fit?.requirements || {};
      for (const name of ['mathematics', 'biology', 'coding', 'drawingOrPortfolio', 'communication', 'physicalFitness']) {
        requireUseful(requirements[name], `${key} requirements.${name}`);
      }

      const work = career.work || {};
      for (const name of ['fieldwork', 'travel', 'shiftWork', 'remoteWork']) {
        requireUseful(work[name], `${key} work.${name}`);
      }

      requireSalary(career.salaryBenchmark, key);
      requireSalary(salary.records?.[key], `${key} salary index`);
    }
  }

  assert.ok(total >= 299, `Career Library unexpectedly shrank below the established 299-profile baseline: ${total}`);
  assert.equal(completion.currentCareerProfiles, total, 'completion report must cover the full current Career Library inventory');
  assert.equal(completion.salaryCoverage?.missing, 0, 'completion report must have zero missing salary records');
  assert.equal(salary.coverage?.careers, total, 'salary index must cover every current career');
  assert.equal(salary.coverage?.missing, 0, 'salary index must report zero missing careers');
});

test('Career Details presentation fixes are wired and mirrored exactly', async () => {
  const [template, templateMirror, css, cssMirror, completionJs, completionJsMirror, marketJs, marketJsMirror] = await Promise.all([
    readText('careers/details.html'),
    readText('src/pages/careers/detail/careers/details.source.html'),
    readText('assets/css/career-library-completion.css'),
    readText('src/styles/pages/career-library-completion.css'),
    readText('assets/js/career-library-completion.js'),
    readText('src/pages/careers/career-library-completion.js'),
    readText('assets/js/career-market-research.js'),
    readText('src/pages/careers/career-market-research.js')
  ]);

  assert.equal(template, templateMirror, 'Career Details HTML R9 mirror must be byte-identical');
  assert.equal(css, cssMirror, 'Career completion CSS R9 mirror must be byte-identical');
  assert.equal(completionJs, completionJsMirror, 'Career completion JS R9 mirror must be byte-identical');
  assert.equal(marketJs, marketJsMirror, 'Career market JS R9 mirror must be byte-identical');

  assert.match(template, /career-library-completion\.css/);
  assert.match(template, /career-market-research\.js[\s\S]*career-library-completion\.js/);
  assert.match(css, /career-v2-pathway-grid[\s\S]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /#relatedCareerGrid[\s\S]*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(completionJs, /slice\(0, 3\)/, 'related-career cards should be limited to three concise choices');
  assert.match(completionJs, /if \(entranceRoutes\.length\) fillChipsIfWeak\("entranceExamGrid", entranceRoutes\)/);
  assert.match(marketJs, /data\?\.records/);
  assert.match(marketJs, /domainId/);
});

test('canonical career publication requires the researched salary benchmark', async () => {
  const [sourceConfig, mirrorConfig] = await Promise.all([
    readText('scripts/scholyn-seo/config.mjs'),
    readText('tools/seo/publication/config.mjs')
  ]);
  assert.equal(mirrorConfig, "#!/usr/bin/env node\n// Compatibility entry point; edit the canonical implementation instead.\nexport * from \"../../../scripts/scholyn-seo/config.mjs\";\n", 'SEO config alias must resolve to the canonical source');
  assert.match(sourceConfig, /'salaryBenchmark'/, 'career publication gate must require salaryBenchmark');
});
