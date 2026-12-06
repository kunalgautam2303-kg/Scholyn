import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const placeholderPattern = /not published until verified|check programme rules|varies by employer|depends on the selected programme or employer|depends on selected programme\/employer|check the exact course or employer requirement/i;

const index = JSON.parse(await fs.readFile(path.join(dataDir, 'careers.json'), 'utf8'));
let refined = 0;

for (const domain of index.domains || []) {
  const detailFile = path.join(dataDir, String(domain.file || '').replace(/\.json$/i, '-details.json'));
  const details = JSON.parse(await fs.readFile(detailFile, 'utf8'));
  let changed = false;

  for (const career of details.careers || []) {
    if (!placeholderPattern.test(String(career.workEnvironment || ''))) continue;

    const employerTypes = array(career.employment?.employerTypes || career.employerTypes).slice(0, 4);
    const work = career.work || {};
    const setting = employerTypes.length
      ? employerTypes.join(', ')
      : `${domain.name || domain.id || 'specialist'} organisations and project teams`;

    const parts = [
      `${career.name} work commonly takes place in ${setting}.`,
      work.fieldwork,
      work.travel,
      work.shiftWork,
      work.remoteWork
    ].map(value => String(value || '').trim()).filter(Boolean);

    career.workEnvironment = parts.join(' ');
    changed = true;
    refined += 1;
  }

  if (changed) {
    await writeJsonWithRetry(detailFile, details);
  }
}

console.log(`Career work-environment refinement complete: ${refined} profile(s) rewritten.`);

function array(value) {
  return Array.isArray(value) ? value.map(item => String(item || '').trim()).filter(Boolean) : [];
}
