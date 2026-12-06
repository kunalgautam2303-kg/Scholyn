import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

test('Career integrity separates flat study-area routes from career profiles', () => {
  const index = readJson('data/careers.json');
  const canonical = new Set();

  for (const domain of index.domains || []) {
    const doc = readJson(path.join('data', domain.file));
    for (const career of doc.careers || []) {
      if (career?.id) canonical.add(String(career.id).trim());
    }
  }

  const studyAreas = readJson('data/generated/study-areas/pages.json');
  const flatStudyAreaIds = new Set(
    (studyAreas.pages || [])
      .map((page) => String(page?.pathname || '').match(/^\/careers\/([^/]+)\/$/)?.[1] || '')
      .filter(Boolean)
  );

  const sitemap = fs.readFileSync('sitemap-careers.xml', 'utf8');
  const flatSitemapIds = [...sitemap.matchAll(/<loc>https:\/\/scholyn\.in\/careers\/([^/]+)\/<\/loc>/g)]
    .map((match) => match[1])
    .filter((id) => !flatStudyAreaIds.has(id));

  assert(flatStudyAreaIds.has('design'), 'Design domain must be recognized as a study-area route.');
  assert(!canonical.has('design'), 'Design domain route must not be counted as an individual career profile.');
  assert.equal(new Set(flatSitemapIds).size, canonical.size);
  assert.deepEqual(new Set(flatSitemapIds), canonical);
});
