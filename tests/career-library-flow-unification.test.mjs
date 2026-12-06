import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const read = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

const flow = read('assets/js/career-flow-unification.js');
const sourceFlow = read('src/pages/careers/career-flow-unification.js');
const libraryHtml = read('careers/index.html');
const detailHtml = read('careers/details.html');
const studyAreaRuntime = read('assets/js/study-area-directory.js');
const universityDirectory = read('assets/js/university-directory.js');
const universityDirectorySource = read('src/pages/institutions/university-directory.js');

test('runtime and source copies of the Career Library flow layer stay identical', () => {
  assert.equal(flow, sourceFlow);
});

test('runtime and source copies of the university directory stay identical', () => {
  assert.equal(universityDirectory, universityDirectorySource);
});

test('Career Library loads comparison before the flow layer so comparison can be wrapped safely', () => {
  const comparisonIndex = libraryHtml.indexOf('career-comparison.js');
  const flowIndex = libraryHtml.indexOf('career-flow-unification.js');
  assert.ok(comparisonIndex >= 0);
  assert.ok(flowIndex > comparisonIndex);
});

test('Career Detail loads the flow layer and exposes stable Save, Share and Compare hooks', () => {
  assert.match(detailHtml, /id="saveCareerBtn"/);
  assert.match(detailHtml, /id="shareCareerBtn"/);
  assert.match(detailHtml, /id="compareCareerBtn"/);
  assert.match(detailHtml, /career-flow-unification\.js/);
});

test('Save Career uses the supported login return contract and Firebase persistence', () => {
  assert.match(flow, /auth\/login\.html\?next=/);
  assert.match(flow, /backend\.saveCareer\(/);
  assert.match(flow, /PENDING_SAVE_PARAM/);
  assert.doesNotMatch(flow, /usscConnectDashboardStore\.v1/);
  assert.doesNotMatch(flow, /auth\/login\.html\?redirect=/);
});

test('Compare carries the current career and persists comparison state in the URL', () => {
  assert.match(flow, /COMPARE_PARAM = "compare"/);
  assert.match(flow, /url\.searchParams\.set\(COMPARE_PARAM, key\)/);
  assert.match(flow, /syncCompareUrl/);
  assert.match(flow, /data-compare-career/);
});

test('search remains scoped to the selected domain instead of silently becoming global', () => {
  assert.match(flow, /renderCareers\(selectedDomainId, query\)/);
  assert.match(flow, /if \(selectedDomainId\) url\.searchParams\.set\("domain", selectedDomainId\)/);
  assert.match(flow, /filterRenderedCardsToDomain/);
});

test('every career domain exposes a career path and a College Library path', () => {
  assert.match(flow, /enhanceCareerCategories/);
  assert.match(flow, /domain-study-route/);
  assert.match(flow, /Course Library/);
  assert.match(flow, /careerDomain/);
  assert.match(flow, /domainName/);
  assert.match(flow, /new URL\("\/courses\/", window\.location\.origin\)/);
  assert.match(flow, /url\.searchParams\.set\("from", "career-library"\)/);
});

test('career cards and career details expose career-specific College Library actions', () => {
  assert.match(flow, /career-course-route/);
  assert.match(flow, /careerCourseLibraryBtn/);
  assert.match(flow, /Study Routes & Course Library/);
  assert.match(flow, /careerName/);
});

test('Design study pages clearly identify themselves as the College Library', () => {
  assert.match(studyAreaRuntime, /normalizeCollegeLibraryLanguage/);
  assert.match(studyAreaRuntime, /Design Courses & College Library/);
  assert.match(studyAreaRuntime, /Design College Library/);
  assert.match(studyAreaRuntime, /colleges & related programmes/);
});

test('career-linked College Library search includes verified programme titles and specialisations', () => {
  assert.match(universityDirectory, /applyCareerLibraryContext/);
  assert.match(universityDirectory, /getUniversityProgrammeSearchValues/);
  assert.match(universityDirectory, /record\.specializations/);
  assert.match(universityDirectory, /Career-linked College Library/);
  assert.match(universityDirectory, /programmeText\.includes/);
});

test('career-related directory navigation uses one college and university destination', () => {
  assert.match(libraryHtml, />Explore courses </);
  assert.match(detailHtml, />College & University Library</);
  assert.match(studyAreaRuntime, /link\.href = '\/universities\/'/);
  assert.match(studyAreaRuntime, /College & University Library/);
});

test('interactive details do not assume canonical SEO guide publication', () => {
  assert.doesNotMatch(flow, /addCanonicalGuideBridge/);
  assert.doesNotMatch(flow, /data-canonical-career-guide/);
  assert.doesNotMatch(flow, /Public Guide/);
});
