#!/usr/bin/env node
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const browserSuites = new Set(['scholyn-homepage-visual.test.mjs', 'scholyn-site-theme.test.mjs']);
const files = fs.readdirSync('tests').filter(name => name.endsWith('.test.mjs') && !browserSuites.has(name)).sort();
if (!files.length) throw new Error('No Node test suites found.');
const result = spawnSync(process.execPath, ['--test', '--test-concurrency=2', ...files.map(name => 'tests/' + name)], {stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
