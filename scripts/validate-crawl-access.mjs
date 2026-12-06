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
  const googleBot = agentBlock(robots, 'Googlebot');
  const chatgptUser = agentBlock(robots, 'ChatGPT-User');
  const publicPaths = ['/careers/', '/exams/', '/universities/', '/colleges/', '/courses/', '/questions/', '/compare/'];
  const privatePaths = ['/auth/', '/dashboard/', '/student/', '/assessment/', '/saved/', '/profile/', '/api/'];
  const bandwidthProtectedPaths = ['/institutions/', '/data/registry/', '/data/staging/'];
  const fullyBlockedAiAgents = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Bytespider', 'Google-Extended', 'Applebot-Extended', 'cohere-ai', 'Diffbot'];
  const homepageOnlyAiAgents = ['OAI-SearchBot', 'PerplexityBot'];

  for (const userAgent of fullyBlockedAiAgents) {
    const block = agentBlock(robots, userAgent);
    if (!hasDirective(block, 'Disallow', '/') || /^\s*Allow:/im.test(block)) {
      errors.push(`${userAgent} must remain fully blocked from automated crawling.`);
    }
  }

  for (const userAgent of homepageOnlyAiAgents) {
    const block = agentBlock(robots, userAgent);
    if (!hasDirective(block, 'Allow', '/$') || !hasDirective(block, 'Disallow', '/')) {
      errors.push(`${userAgent} must be limited to the homepage with Allow: /$ and Disallow: /.`);
    }
    for (const line of directiveValues(block, 'Allow')) {
      if (line !== '/$') errors.push(`${userAgent} has an extra Allow directive outside the homepage: ${line}`);
    }
  }

  const mirror = path.join(rootDir, 'public/robots.txt');
  if (!existsSync(mirror) || readFileSync(mirror, 'utf8') !== robots) {
    errors.push('public/robots.txt must match the canonical robots.txt policy.');
  }

  if (!chatgptUser.includes('Allow: /')) errors.push('ChatGPT-User should remain available for user-initiated public-page fetches.');

  for (const value of publicPaths) {
    if (!googleBot.includes(`Allow: ${value}`)) errors.push(`Googlebot block is missing Allow: ${value}`);
  }
  for (const value of [...privatePaths, ...bandwidthProtectedPaths]) {
    if (!googleBot.includes(`Disallow: ${value}`)) errors.push(`Googlebot block is missing Disallow: ${value}`);
  }
  for (const value of bandwidthProtectedPaths) {
    if (!robots.includes(`Disallow: ${value}`)) errors.push(`robots.txt is missing bandwidth protection for ${value}`);
  }

  if (/Allow:\s+\/(?:careers\/details|careers\/exam|universities\/details)\.html\?\*/.test(robots)) {
    errors.push('Query-driven entity templates must not be promoted as core crawl URLs.');
  }
  if (!robots.includes('Sitemap: https://scholyn.in/sitemap.xml')) errors.push('robots.txt is missing the canonical sitemap index reference.');
}

for (const file of ['sitemap.xml', 'sitemap_index.xml']) {
  if (!existsSync(path.join(rootDir, file))) errors.push(`${file} is missing.`);
}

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

console.log('Crawl-access validation passed with public search-engine discovery, homepage-only AI search crawling, training-crawler blocking and protected raw/private paths.');

function agentBlock(robots, userAgent) {
  const pattern = new RegExp(`User-agent:\\s*${escapeRegExp(userAgent)}\\s*([\\s\\S]*?)(?=\\nUser-agent:|\\nSitemap:|$)`, 'i');
  return pattern.exec(robots)?.[1] || '';
}

function hasDirective(block, name, value) {
  return directiveValues(block, name).includes(value);
}

function directiveValues(block, name) {
  return block.split(/\r?\n/).flatMap((line) => {
    const clean = line.split('#')[0].trim();
    const separator = clean.indexOf(':');
    if (separator < 0) return [];
    const key = clean.slice(0, separator).trim();
    const value = clean.slice(separator + 1).trim();
    return key.toLowerCase() === name.toLowerCase() ? [value] : [];
  });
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
  return String(value).replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
}
