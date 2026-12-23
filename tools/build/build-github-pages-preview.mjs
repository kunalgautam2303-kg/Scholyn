#!/usr/bin/env node
import { publishDirectory } from "./public-directory.mjs";
// A review artifact, not a production build. Never alters the checked-in application.
import { removeRetiredAssessmentLinks } from "./retired-assessment.mjs";
import { campusProfiles, legacyCampusPage } from './campus-pages.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { assertNoPrivateSchoolDemo } from '../../scripts/verify-private-school-demo-output.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEST = path.join(ROOT, 'artifacts', 'github-pages');
const BASE = '/Scholyn/';
const EXCLUDED = new Set(['.github', 'config', 'content', 'docs', 'ops', 'schemas', 'scripts', 'src', 'tests', 'tools', 'artifacts', '_site', 'school-dashboard', 'admin-school-demo']);
const ROOT_ASSET = /^(?:index\.html|[^/]+\.html|site\.webmanifest|favicon\.ico|image\.png)$/i;
const PUBLIC_DOWNLOADS = new Set(['docs/course-review-queue.csv']);
const TYPE = /\.(?:html?|css|js|mjs|json|webmanifest)$/i;
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function createRewriter(roots) {
  const prefix = new RegExp(`(["'\x60])/(?!/)(?=(?:${roots.map(escapeRegex).join('|')})(?:[/#?"'\x60]|$))`, 'g');
  const cssPrefix = new RegExp(`(url\\(\\s*)/(?!/)(?=(?:${roots.map(escapeRegex).join('|')})(?:[/#?)]|$))`, 'g');
  return (text) => text.replace(prefix, (_, quote) => quote + BASE)
    .replace(/((?:href|src|action)\s*=\s*["'])\/(?=["'])/gi, '$1' + BASE)
    .replace(cssPrefix, '$1' + BASE);
}

// Keep route comparisons app-relative, while resolving dynamic redirects inside Pages.
export function prepareAuthGate(text) {
  const source = 'new URL(`/${String(path).replace(';
  const clean = 'String(pathname || "/").toLowerCase()';
  if (!text.includes(source) || !text.includes(clean)) throw new Error('Review preview routing for the updated auth gate');
  return text.replace(source, 'new URL(`' + BASE + '${String(path).replace(')
    .replace(clean, clean + '.replace(/^' + BASE.toLowerCase().replaceAll('/', '\\/') + '/, "/")');
}

// Route old navigation and bookmarks to the new directory on Pages only.
// Keep individual guides and links with legacy-only filters or anchors intact.
const directoryRoots = new Map([
  ['careers/index.html', 'Career'], ['courses/index.html', 'Course'],
  ['exams/index.html', 'Exam']
]);

export function prepareHtml(text, rewrite, file) {
  // Account privacy actions belong on production, never the disconnected preview.
  if (file === 'study-abroad/index.html') {
    text = text.replace('href="../auth/student-guide-privacy.html">Privacy</a>', 'href="https://scholyn.in/auth/student-guide-privacy.html">Privacy (live site)</a>');
  }
  const type = directoryRoots.get(file);
  const redirect = type ? `<script>
(() => {
  const from = new URLSearchParams(location.search);
  const supported = ['q','search','field','level','degree','stage','state','kind','saved','show'];
  if (location.hash || [...from.keys()].some(key => !supported.includes(key) && !key.startsWith('utm_'))) return;
  const to = new URL('${BASE}discover/', location.origin);
  to.searchParams.set('type', '${type}');
  for (const [key, value] of from) to.searchParams.set(key === 'search' ? 'q' : key, value);
  location.replace(to.href);
})();
</script>` : '';
  // Include a tab icon on generated pages, while preserving the homepage's existing icons.
  const icon = /<link\b[^>]*\brel\s*=\s*["'](?:shortcut\s+)?icon["']/i.test(text)
    ? '' : '<link rel="icon" type="image/png" href="/assets/images/logo.png">';
  return rewrite(removeRetiredAssessmentLinks(text, file).replace(/<head(?:\s[^>]*)?>/i, '$&' + icon))
    .replace(/<meta\b[^>]*\bname\s*=\s*["'](?:robots|googlebot)["'][^>]*>/gi, '')
    .replace(/<head(?:\s[^>]*)?>/i, '$&\n<meta name="robots" content="noindex,nofollow,noarchive"><meta name="googlebot" content="noindex,nofollow,noarchive">\n<meta http-equiv="Content-Security-Policy" content="connect-src \'self\'; form-action \'self\'; object-src \'none\'">' + redirect);
}

export async function build() {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 }).toString().split('\0').filter(Boolean);
  const dirs = new Set(['assets', 'data', 'public']);
  for (const file of tracked) {
    const first = file.split('/')[0];
    if (file.includes('/') && /\.html?$/i.test(file) && !EXCLUDED.has(first) && !first.startsWith('.')) dirs.add(first);
  }
  const rootFiles = tracked.filter((file) => !file.includes('/') && ROOT_ASSET.test(file));
  const rewrite = createRewriter([...dirs, ...rootFiles, ...PUBLIC_DOWNLOADS]);
  // Publish only browser-facing directories. Do not publish backups, tooling, credentials, or the repository itself.
  const allowed = (file) => rootFiles.includes(file) || PUBLIC_DOWNLOADS.has(file) || (dirs.has(file.split('/')[0]) && !file.split('/').some((part) => part.startsWith('.')) && !file.startsWith('data/archive/'));
  await fs.rm(DEST, { recursive: true, force: true });
  await fs.mkdir(DEST, { recursive: true });
  const staged = new Map();
  let html = 0;
  let bytes = 0;
  async function copy(source, file, rendered) {
    if (rendered === undefined && !(await fs.lstat(source)).isFile()) throw new Error(`Unsupported preview file: ${file}`);
    const destination = path.join(DEST, file);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    let size;
    if (TYPE.test(file)) {
      let content = rendered ?? await fs.readFile(source, 'utf8');
      if (file === 'assets/js/firebase-config.js') {
        // Hard-disable Firebase in the review artifact, regardless of hostname.
        content = 'window.SCHOLYN_PAGES_PREVIEW = true;\nwindow.SCHOLYN_FIREBASE_CONFIG = null;\nwindow.SCHOLYN_FIREBASE_COLLECTIONS = {};\nwindow.SCHOLYN_REGISTRATION_WEBHOOK_URL = "";\n';
      } else if (file === 'assets/js/auth-gate.js') {
        content = prepareAuthGate(content);
      } else if (/\.html?$/i.test(file)) {
        if (file === 'index.html') content = content.replaceAll('href="./school-dashboard/"', 'href="./schools/"');
        content = prepareHtml(content, rewrite, file);
      } else {
        content = rewrite(content);
        if (/\.js$/i.test(file)) content = content.replace(/(["'])index,follow(?:,[^"'\n]*)?\1/g, '$1noindex,nofollow,noarchive$1');
      }
      await fs.writeFile(destination, content);
      size = Buffer.byteLength(content);
    } else {
      await fs.copyFile(source, destination);
      size = (await fs.stat(destination)).size;
    }
    bytes += size - (staged.get(file) || 0);
    if (!staged.has(file) && /\.html?$/i.test(file)) html++;
    staged.set(file, size);
  }
  const profiles = await campusProfiles(ROOT);
  for (const file of tracked.filter(allowed)) {
    if (profiles.has(file)) continue;
    const legacy = /^universities\/[^/]+\/index\.html$/.test(file);
    await copy(path.join(ROOT, file), file, legacy ? legacyCampusPage(file,'') : undefined);
  }
  for (const [file, content] of profiles) await copy(null,file,content);
  // Add the institution pages generated by the existing public-only build, when requested.
  // The source homepage and all other tracked routes remain the exact development snapshot.
  let generatedInstitutionPages = 0;
  if (process.argv.includes('--with-institutions')) {
    const sourceRoot = path.join(ROOT, '_site', 'institutions');
    async function walk(directory) {
      for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
        const source = path.join(directory, entry.name);
        if (entry.isDirectory()) await walk(source);
        else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
          const file = path.relative(path.join(ROOT, '_site'), source);
          if (file === 'institutions/index.html') continue;
          await copy(source, file, legacyCampusPage(file,await fs.readFile(source,'utf8')));
          generatedInstitutionPages++;
        }
      }
    }
    await walk(sourceRoot);
    if (!generatedInstitutionPages) throw new Error('Institution generation produced no HTML.');
    await copy(path.join(ROOT, '_site', 'data', 'phase1-institution-coverage.json'), 'data/phase1-institution-coverage.json');
  }
  await publishDirectory(DEST);
  await fs.writeFile(path.join(DEST, '.nojekyll'), '');
  await fs.writeFile(path.join(DEST, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  // The branch-only review link follows the exact commit that was checked out, not the production manifest.
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT }).toString().trim();
  const manifest = { branch: process.env.GITHUB_REF_NAME || execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT }).toString().trim(), commit, basePath: BASE, mode: 'static-review-only', firebase: 'disabled', htmlFiles: html, generatedInstitutionPages, files: staged.size, bytes, generatedAt: new Date().toISOString() };
  if (bytes > 950_000_000) throw new Error(`Preview exceeds the Pages size safety limit: ${bytes}`);
  await fs.writeFile(path.join(DEST, 'preview-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  await assertNoPrivateSchoolDemo(DEST);
  console.log(JSON.stringify(manifest, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build();
