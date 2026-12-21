#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const OUTPUT_DIR = path.resolve(process.env.SCHOLYN_OUTPUT_DIR || ROOT);
const SOURCE_FILE = path.join(ROOT, 'content', 'study-areas', 'design.json');

const source = JSON.parse(await fs.readFile(SOURCE_FILE, 'utf8'));
let updated = 0;

for (const area of source.studyAreas || []) {
  const file = path.join(OUTPUT_DIR, 'careers', 'design', area.id, 'index.html');
  let html;
  try {
    html = await fs.readFile(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') continue;
    throw error;
  }

  const description = `Explore ${area.name} courses in India, including pathways, eligibility, entrance exams and institutions matched to exact programme titles.`;
  if (description.length < 40 || description.length > 180) {
    throw new Error(`Generated meta description is outside the 40-180 character policy for ${area.id}: ${description.length}`);
  }

  const metaDescription = /<meta name="description" content="[^"]*">/i;
  if (!metaDescription.test(html)) throw new Error(`Could not locate meta description for ${area.id}.`);
  const next = html.replace(metaDescription, `<meta name="description" content="${escapeAttribute(description)}">`);
  if (next !== html) {
    await fs.writeFile(file, next, 'utf8');
    updated += 1;
  }
}

console.log(`Study-area meta descriptions normalized for ${updated} page(s).`);

function escapeAttribute(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
