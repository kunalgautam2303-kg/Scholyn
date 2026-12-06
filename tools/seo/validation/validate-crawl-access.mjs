#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const robotsPath = path.join(rootDir, 'robots.txt');
const errors = [];

if (!existsSync(robotsPath)) {
  errors.push('robots.txt is missing.');
} else {
  const robots = readFileSync(robotsPath, 'utf8');
  const searchBot = agentBlock(robots, 'OAI-SearchBot');
  const trainingBot = agentBlock(robots, 'GPTBot');
  const googleBot = agentBlock(robots, 'Googlebot');
  const publicPaths = ['/careers/', '/exams/', '/universities/', '/colleges/', '/courses/', '/questions/', '/compare/'];
  const privatePaths = ['/auth/', '/dashboard/', '/student/', '/assessment/', '/saved/', '/profile/', '/api/'];

  if (!searchBot.includes('Allow: /')) errors.push('OAI-SearchBot must be allowed to discover public pages.');
  for (const value of publicPaths) {
    if (!searchBot.includes(`Allow: ${value}`)) errors.push(`OAI-SearchBot block is missing Allow: ${value}`);
  }
  for (const value of privatePaths) {
    if (!searchBot.includes(`Disallow: ${value}`)) errors.push(`OAI-SearchBot block is missing Disallow: ${value}`);
    if (!googleBot.includes(`Disallow: ${value}`)) errors.push(`Googlebot block is missing Disallow: ${value}`);
  }
  if (!trainingBot.includes('Disallow: /')) errors.push('GPTBot training crawl policy must be explicit; Scholyn policy currently opts out.');
  if (/Allow:\s+\/(?:careers\/details|careers\/exam|universities\/details)\.html\?\*/.test(robots)) {
    errors.push('Query-driven entity templates must not be promoted as core crawl URLs.');
  }
  if (!robots.includes('Sitemap: https://scholyn.in/sitemap.xml')) errors.push('robots.txt is missing the canonical sitemap index reference.');
}

for (const file of ['sitemap.xml', 'sitemap_index.xml']) {
  if (!existsSync(path.join(rootDir, file))) errors.push(`${file} is missing.`);
}

// Phase 3 intentionally removes empty sitemap categories. Validate the child
// sitemaps that are actually advertised instead of requiring placeholder files.
const indexPath = path.join(rootDir, 'sitemap_index.xml');
if (existsSync(indexPath)) {
  const indexXml = readFileSync(indexPath, 'utf8');
  const childUrls = [...indexXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => decodeXml(match[1].trim()));
  if (!childUrls.length) errors.push('sitemap_index.xml does not advertise any child sitemaps.');
  for (const url of childUrls) {
    let pathname = '';
    try { pathname = new URL(url).pathname.replace(/^\//, ''); } catch { errors.push(`Invalid sitemap child URL: ${url}`); continue; }
    const full = path.join(rootDir, pathname);
    if (!existsSync(full)) {
      errors.push(`Advertised child sitemap is missing: ${pathname}`);
      continue;
    }
    const xml = readFileSync(full, 'utf8');
    if (!/<url>\s*[\s\S]*?<loc>/i.test(xml)) errors.push(`Advertised child sitemap is empty: ${pathname}`);
  }

  for (const required of ['sitemap-careers.xml', 'sitemap-exams.xml', 'sitemap-universities.xml']) {
    if (!childUrls.some(url => url.endsWith(`/${required}`))) errors.push(`Required public hub sitemap is not advertised: ${required}`);
  }
}

const privateDirs = ['auth', 'admin', 'dashboard', 'student', 'school', 'counselor', 'assessment', 'saved', 'university', 'university-connect', 'counselor-library', 'counselor-academy', 'school-connect', 'experts', 'faq'];
for (const dir of privateDirs) {
  for (const file of htmlFiles(path.join(rootDir, dir))) {
    const html = readFileSync(file, 'utf8');
    if (!/<meta\s+name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
      errors.push(`Private page is missing noindex: ${path.relative(rootDir, file)}`);
    }
  }
}

if (errors.length) {
  console.error('Crawl-access validation failed:');
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log('Crawl-access validation passed with non-empty sitemap discovery, separate search/training policy and private-page controls.');

function agentBlock(robots, userAgent) {
  const pattern = new RegExp(`User-agent:\\s*${escapeRegExp(userAgent)}\\s*([\\s\\S]*?)(?=\\nUser-agent:|\\nSitemap:|$)`, 'i');
  return pattern.exec(robots)?.[1] || '';
}

function htmlFiles(dir, output = []) {
  if (!existsSync(dir)) return output;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) htmlFiles(path.join(dir, entry.name), output);
    else if (entry.isFile() && entry.name.endsWith('.html')) output.push(path.join(dir, entry.name));
  }
  return output;
}

function decodeXml(value) {
  return String(value).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
