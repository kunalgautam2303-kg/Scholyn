#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_PHASE1_OUTPUT || '_site');
const STYLESHEET = '/assets/css/institution-public-polish.css';
const roots = ['institutions', 'universities'];

let updatedFiles = 0;

for (const root of roots) {
  const directory = path.join(OUTPUT_DIR, root);
  if (!(await exists(directory))) continue;
  for (const file of await listHtmlFiles(directory)) {
    const original = await fs.readFile(file, 'utf8');
    const polished = polishHtml(original);
    if (polished === original) continue;
    await fs.writeFile(file, polished, 'utf8');
    updatedFiles += 1;
  }
}

console.log(`Public institution presentation polished in ${updatedFiles} HTML files.`);

function polishHtml(html) {
  let output = html;

  output = output
    .replace(/<div class="library-source-note">[\s\S]*?<\/div>/gi, '')
    .replace(/<aside class="uni-detail-card">[\s\S]*?<\/aside>/gi, '')
    .replace(/<section class="library-section"><div class="library-safeguard">[\s\S]*?<\/div><\/section>/gi, '')
    .replace(/<p>Registry-only profiles are clearly labelled and never create unsupported claims\.<\/p>/gi, '')
    .replace(/<span class="library-status pending">[\s\S]*?<\/span>/gi, '')
    .replace(/\s{3,}/g, match => match.includes('\n') ? '\n' : ' ');

  if (!output.includes(STYLESHEET) && output.includes('</head>')) {
    output = output.replace('</head>', `  <link rel="stylesheet" href="${STYLESHEET}">\n</head>`);
  }

  return output;
}

async function listHtmlFiles(directory) {
  const files = [];
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listHtmlFiles(target));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(target);
  }
  return files;
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}
