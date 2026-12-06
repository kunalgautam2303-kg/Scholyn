import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const policy = fs.readFileSync(new URL('../robots.txt', import.meta.url), 'utf8');
const validator = fs.readFileSync(new URL('../scripts/validate-crawl-access.mjs', import.meta.url), 'utf8');
const normalizedPolicy = policy.replace(/\r\n/g, '\n');

function validate(robots, mirror = robots) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scholyn-crawl-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'));
    fs.mkdirSync(path.join(root, 'public'));
    fs.writeFileSync(path.join(root, 'scripts/validate-crawl-access.mjs'), validator);
    fs.writeFileSync(path.join(root, 'robots.txt'), robots);
    fs.writeFileSync(path.join(root, 'public/robots.txt'), mirror);

    const names = ['careers', 'exams', 'universities'];
    const index = '<sitemapindex>' + names.map(name => '<sitemap><loc>https://scholyn.in/sitemap-' + name + '.xml</loc></sitemap>').join('') + '</sitemapindex>';
    for (const name of ['sitemap.xml', 'sitemap_index.xml']) fs.writeFileSync(path.join(root, name), index);
    for (const name of names) fs.writeFileSync(path.join(root, 'sitemap-' + name + '.xml'), '<urlset><url><loc>https://scholyn.in/' + name + '/</loc></url></urlset>');

    return spawnSync(process.execPath, ['scripts/validate-crawl-access.mjs'], { cwd: root, encoding: 'utf8' });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('AI search crawlers are limited to the homepage while search engines remain crawlable', () => {
  const result = validate(policy);
  assert.equal(result.status, 0, result.stderr);
});

test('OAI-SearchBot cannot crawl deeper public sections', () => {
  const changed = normalizedPolicy.replace('User-agent: OAI-SearchBot\nAllow: /$\nDisallow: /', 'User-agent: OAI-SearchBot\nAllow: /\nDisallow: /');
  const result = validate(changed);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /OAI-SearchBot/);
});

test('PerplexityBot cannot crawl deeper public sections', () => {
  const changed = normalizedPolicy.replace('User-agent: PerplexityBot\nAllow: /$\nDisallow: /', 'User-agent: PerplexityBot\nAllow: /careers/\nDisallow: /');
  const result = validate(changed);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /PerplexityBot/);
});

test('training crawlers must remain fully blocked', () => {
  const changed = normalizedPolicy.replace('User-agent: GPTBot\nDisallow: /', 'User-agent: GPTBot\nAllow: /$\nDisallow: /');
  const result = validate(changed);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /GPTBot must remain fully blocked/);
});

test('public robots mirror must stay synchronized', () => {
  const result = validate(policy, policy.replace('Allow: /$', 'Allow: /'));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /public\/robots\.txt must match/);
});
