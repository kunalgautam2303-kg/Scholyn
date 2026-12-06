import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { renderEntityPage } from '../scripts/scholyn-seo/renderers.mjs';

const outputPath = 'data/generated/courses/government-institution-index.json';

test('government Course institution index is fail-closed and source-backed', async () => {
  const payload = JSON.parse(await fs.readFile(outputPath, 'utf8'));

  assert.equal(payload.meta.publicationScope, 'government-public-only');
  assert.equal(payload.meta.rules.privateInstitutionsAllowed, false);
  assert.equal(payload.meta.rules.inferredProgrammeOfferingAllowed, false);
  assert.equal(payload.meta.rules.exactProgrammeLabelOrApprovedAliasRequired, true);
  assert.equal(payload.meta.rules.verifiedGovernmentPublicProfileRequired, true);
  assert.equal(payload.meta.rules.currentOfficialSourceRequired, true);
  assert.equal(payload.meta.rules.publicTeachingCampusImplied, false);
  assert.equal(payload.meta.rules.sourceLimitedBoundaryCountsAsFactualCompletion, false);
  assert.equal(payload.meta.approvedCourseCount, 229);
  assert.equal(payload.courses.length, 229);

  let links = 0;
  for (const course of payload.courses) {
    assert.ok(course.courseId, 'courseId is required');
    assert.ok(course.name, `${course.courseId} name is required`);
    assert.equal(course.institutionCount, course.institutions.length, `${course.courseId} institution count must match`);

    for (const institution of course.institutions) {
      links += 1;
      assert.equal(institution.governmentPublicVerified, true, `${course.courseId}/${institution.id} must be government/public under the canonical public filter`);
      assert.equal(institution.verificationScope, 'programme-name-in-public-profile', `${course.courseId}/${institution.id} must not imply teaching-campus ownership`);
      assert.equal(institution.reviewStatus, 'official-source-enriched', `${course.courseId}/${institution.id} must be officially enriched`);
      assert.match(institution.officialProgrammeSource, /^https?:\/\//, `${course.courseId}/${institution.id} needs an official source URL`);
      assert.match(institution.lastVerifiedAt, /^\d{4}-\d{2}-\d{2}/, `${course.courseId}/${institution.id} needs a verification date`);
      assert.ok(institution.programme, `${course.courseId}/${institution.id} must name the explicit programme`);
      assert.ok(Array.isArray(institution.verifiedFields) && institution.verifiedFields.includes('programme'), `${course.courseId}/${institution.id} must mark programme evidence`);
      assert.ok(['exact-programme-official-source', 'verified-government-profile-programme-record'].includes(institution.evidenceLevel));
      assert.match(institution.detailUrl, /^\/institutions\/details\.html\?id=/);
    }
  }

  assert.equal(payload.meta.institutionLinkCount, links);
  assert.equal(payload.meta.matchedCourseCount, payload.courses.filter(course => course.institutionCount > 0).length);
  assert.equal(payload.meta.unmatchedCourseCount, payload.courses.filter(course => course.institutionCount === 0).length);
});

test('Course generation includes the government/public institution mapping build', async () => {
  const pkg = JSON.parse(await fs.readFile('package.json', 'utf8'));
  assert.equal(pkg.scripts['data:courses:government-index'], 'node scripts/build-government-course-institution-index.mjs && node scripts/validate-government-course-institution-index.mjs');
  assert.match(pkg.scripts['data:courses:candidates'], /data:courses:government-index/);
});

test('a university programme association cannot imply a public teaching campus or verified fees', async () => {
  const html = renderEntityPage('courses', { id: 'example', title: 'Example', name: 'Example' }, {});
  assert.match(html, /not proof of a government teaching campus/);
  assert.match(html, /affiliated college/);
  const nodes = await renderFixture([{
    id: 'public-university', name: 'Public University', programme: 'Example',
    officialProgrammeSource: 'https://example.edu/programmes',
    verifiedFields: ['programme', 'fees', 'placements'], lastVerifiedAt: '2026-10-21'
  }]);
  const gridText = textContent(nodes.courseGovernmentInstitutionGrid);
  assert.match(gridText, /Programme listed:/);
  assert.match(gridText, /Confirm the teaching campus and its ownership/);
  assert.match(gridText, /other profile fields require their own evidence/);
  assert.doesNotMatch(gridText, /Verified programme:|View college details|Verified: /);
  assert.match(nodes.courseGovernmentInstitutionStatus.textContent, /Teaching-campus ownership/);
});

test('an empty institution index does not claim that a real programme is unavailable', async () => {
  const nodes = await renderFixture([]);
  assert.equal(nodes.courseGovernmentInstitutionCount.textContent, '0');
  assert.match(textContent(nodes.courseGovernmentInstitutionGrid), /does not mean no public institution offers/);
  assert.match(nodes.courseGovernmentInstitutionStatus.textContent, /not evidence that a qualification is unavailable/);
});

async function renderFixture(institutions) {
  const element = () => ({
    children: [], textContent: '', dataset: {},
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; },
    addEventListener() {}
  });
  const ids = ['courseGovernmentInstitutions', 'courseGovernmentInstitutionCount', 'courseGovernmentInstitutionGrid', 'courseGovernmentInstitutionMore', 'courseGovernmentInstitutionStatus'];
  const nodes = Object.fromEntries(ids.map(id => [id, element()]));
  nodes.courseGovernmentInstitutions.dataset = { courseId: 'example', courseName: 'Example' };
  const document = {
    getElementById: id => nodes[id],
    createElement: element,
    createDocumentFragment: element,
    createTextNode: text => ({ textContent: text, children: [] })
  };
  vm.runInNewContext(await fs.readFile('assets/js/course-government-institutions.js', 'utf8'), {
    document, URL, Intl, console, window: { location: { origin: 'https://scholyn.in' } },
    fetch: async () => ({ ok: true, json: async () => ({ courses: [{ courseId: 'example', institutions }] }) })
  });
  await new Promise(resolve => setImmediate(resolve));
  return nodes;
}

function textContent(node) {
  return [node.textContent, ...(node.children || []).map(textContent)].join(' ');
}
