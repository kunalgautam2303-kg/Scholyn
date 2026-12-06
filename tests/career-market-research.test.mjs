import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();
const readJson = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
const readText = relative => fs.readFileSync(path.join(root, relative), 'utf8');

const benchmarks = readJson('data/career-salary-benchmarks.json');
const design = readJson('data/design.json');
const runtime = readText('assets/js/career-market-research.js');
const runtimeMirror = readText('src/pages/careers/career-market-research.js');
const details = readText('careers/details.html');
const detailsMirror = readText('src/pages/careers/detail/careers/details.source.html');

test('Design careers have researched India market coverage', () => {
  assert.equal(benchmarks.schemaVersion, 2);
  assert.equal(benchmarks.country, 'India');
  assert.equal(benchmarks.lastResearchedAt, '2026-08-23');

  const records = benchmarks.careers || {};
  for (const career of design.careers || []) {
    const benchmark = records[career.id];
    assert.ok(benchmark, `${career.id}: missing researched salary benchmark`);
    assert.ok(['exact', 'proxy'].includes(benchmark.status), `${career.id}: invalid match status`);
    for (const key of ['benchmarkRole', 'low', 'average', 'high', 'sourceName', 'sourceUrl', 'sourceUpdated']) {
      assert.ok(String(benchmark[key] || '').trim(), `${career.id}: missing ${key}`);
    }
    assert.match(benchmark.sourceUrl, /^https:\/\//, `${career.id}: salary source must be a web URL`);
  }
});

test('Communication Designer uses an exact researched benchmark', () => {
  const benchmark = benchmarks.careers['communication-designer'];
  assert.equal(benchmark.status, 'exact');
  assert.equal(benchmark.benchmarkRole, 'Communication Designer');
  assert.equal(benchmark.low, '₹5L/yr');
  assert.equal(benchmark.average, '₹7L/yr');
  assert.equal(benchmark.high, '₹12.1L/yr');
  assert.match(benchmark.sourceUrl, /glassdoor\.co\.in/);
});

test('Career At A Glance never needs to remain blank', () => {
  assert.match(runtime, /Market low/);
  assert.match(runtime, /India average/);
  assert.match(runtime, /Market high/);
  assert.match(runtime, /Entry roles/);
  assert.match(runtime, /Mid-career/);
  assert.match(runtime, /Senior roles/);
  assert.match(runtime, /Career-stage roles shown below/);
  assert.match(runtime, /source-reviewed progression/);
});

test('Career market runtime and template mirrors stay synchronized', () => {
  assert.equal(runtimeMirror, runtime);
  assert.equal(detailsMirror, details);
  assert.match(details, /career-market-research\.js/);
});