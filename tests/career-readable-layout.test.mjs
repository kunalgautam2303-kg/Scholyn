import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const read = relative => fs.readFile(path.join(root, relative), 'utf8');

test('career detail presentation sources remain mirrored and load in final override order', async () => {
  const [template, sourceTemplate, css, sourceCss, readableJs, sourceReadableJs, v2Js, sourceV2Js] = await Promise.all([
    read('careers/details.html'),
    read('src/pages/careers/detail/careers/details.source.html'),
    read('assets/css/career-readable-layout.css'),
    read('src/styles/pages/career-readable-layout.css'),
    read('assets/js/career-readable-layout.js'),
    read('src/pages/careers/career-readable-layout.js'),
    read('assets/js/career-v2-sections.js'),
    read('src/pages/careers/career-v2-sections.js')
  ]);

  assert.equal(template, sourceTemplate, 'career detail HTML mirror must be byte-identical');
  assert.equal(css, sourceCss, 'career readable CSS mirror must be byte-identical');
  assert.equal(readableJs, sourceReadableJs, 'career readable JS mirror must be byte-identical');
  assert.equal(v2Js, sourceV2Js, 'career V2 renderer mirror must be byte-identical');

  assert.match(template, /career-premium-details\.css[\s\S]*career-library-completion\.css[\s\S]*responsive\.css[\s\S]*career-readable-layout\.css/);
  assert.match(template, /career-v2-sections\.js[\s\S]*career-library-completion\.js[\s\S]*career-readable-layout\.js/);
});

test('V2 dossier uses semantic components instead of timeline or masonry components', async () => {
  const v2Js = await read('assets/js/career-v2-sections.js');

  assert.match(v2Js, /class="career-requirement-grid"/);
  assert.match(v2Js, /class="career-requirement-item"/);
  assert.match(v2Js, /career-requirement-badge/);
  assert.match(v2Js, /career-work-primary-grid/);
  assert.match(v2Js, /career-inline-facts/);
  assert.match(v2Js, /career-progression-ladder/);
  assert.match(v2Js, /career-employment-grid/);
  assert.match(v2Js, /career-future-primary-grid/);
  assert.match(v2Js, /career-reality-support-grid/);
  assert.doesNotMatch(v2Js, /class="timeline"/);
  assert.doesNotMatch(v2Js, /class="timeline-item"/);
  assert.doesNotMatch(v2Js, /class="card-grid"/);
});

test('subject requirements are compact auto-height cards with 3/2/1 responsive columns', async () => {
  const css = await read('assets/css/career-readable-layout.css');

  assert.match(css, /\.career-requirement-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\);gap:10px;align-items:start\}/);
  assert.match(css, /\.career-requirement-item\{[^}]*min-height:0!important;[^}]*height:auto!important;[^}]*align-self:start!important/);
  assert.match(css, /@media\(max-width:1100px\)[\s\S]*\.career-requirement-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(css, /@media\(max-width:620px\)[\s\S]*\.career-requirement-grid[^}]*grid-template-columns:1fr/);
  assert.doesNotMatch(css, /career-fit-summary \.content-card\{height:100%/);
});

test('V2 page removes duplicated base content and moves the dossier directly after salary and outlook', async () => {
  const js = await read('assets/js/career-readable-layout.js');

  assert.match(js, /\["careerWorkSection", "careerEducationSection", "careerSkillsSection"\]/);
  assert.match(js, /\["Employer Types", "Career Progression & Adjacent Roles"\]/);
  assert.match(js, /pros-cons-grid/);
  assert.match(js, /classList\.add\("career-v2-redundant"\)/);
  assert.match(js, /glance\.insertAdjacentElement\("afterend", dossier\)/);
  assert.doesNotMatch(js, /polishDecisionDossier/);
});

test('V2 quick navigation points to the authoritative dossier sections', async () => {
  const js = await read('assets/js/career-readable-layout.js');

  for (const anchor of ['#careerV2Fit', '#careerV2Pathway', '#careerV2Work', '#careerV2Skills', '#careerV2Future', '#careerStudyRoutesSection']) {
    assert.match(js, new RegExp(anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('study routes are object-safe and never render JavaScript object strings', async () => {
  const readableJs = await read('assets/js/career-readable-layout.js');
  const v2Js = await read('assets/js/career-v2-sections.js');

  assert.match(readableJs, /repairStudyRoutes\(career\)/);
  assert.match(readableJs, /item\.institutionName/);
  assert.match(readableJs, /item\.qualification/);
  assert.match(readableJs, /replace\(\/\\\[object Object\\\]\/gi, ""\)/);
  assert.match(v2Js, /value\.institutionName/);
  assert.match(v2Js, /value\.qualification/);
  assert.match(v2Js, /replace\(\/\\\[object Object\\\]\/gi, ""\)/);
});

test('all V2 content grids use natural content height rather than equal-height stretching', async () => {
  const css = await read('assets/css/career-readable-layout.css');
  const cssWithoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...cssWithoutComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, declarations]) => ({
    selectors: selectors.split(',').map(selector => selector.trim()),
    declarations
  }));

  for (const selector of [
    'career-fit-summary-grid',
    'career-requirement-grid',
    'career-pathway-top-grid',
    'career-school-grid',
    'career-work-primary-grid',
    'career-work-support-grid',
    'career-skill-grid',
    'career-progression-ladder',
    'career-employment-grid',
    'career-future-primary-grid',
    'career-reality-support-grid',
    'career-comparison-layout'
  ]) {
    const matchingRule = rules.find(
      rule => rule.selectors.includes(`.${selector}`) && /align-items:start/.test(rule.declarations)
    );
    assert.ok(matchingRule, `${selector} should align cards to content height`);
  }
  assert.match(css, /\.career-dossier-card\{[^}]*min-height:0;[^}]*height:auto;[^}]*align-self:start/);
});

test('generic single entrance guidance is rendered as one compact note, not an oversized card section', async () => {
  const [js, css] = await Promise.all([
    read('assets/js/career-readable-layout.js'),
    read('assets/css/career-readable-layout.css')
  ]);

  assert.match(js, /GENERIC_ROUTE/);
  assert.match(js, /career-route-note-wrap/);
  assert.match(js, /career-route-note/);
  assert.match(css, /\.career-route-note\{display:flex;[^}]*width:min\(760px,100%\)/);
});
