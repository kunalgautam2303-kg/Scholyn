#!/usr/bin/env node
import fs from 'node:fs';

const coursePayload = JSON.parse(fs.readFileSync('data/courses.json', 'utf8'));
const index = JSON.parse(fs.readFileSync('data/generated/courses/government-institution-index.json', 'utf8'));
const courses = Array.isArray(coursePayload) ? coursePayload : coursePayload.courses || [];
const rows = Array.isArray(index.courses) ? index.courses : [];
const errors = [];

const courseIds = new Set(courses.map((course) => course.id));
const rowIds = new Set();
let matched = 0;
let links = 0;

if (index.meta?.publicationScope !== 'government-public-only') errors.push('Government Course index publicationScope must be government-public-only.');
if (index.meta?.approvedCourseCount !== courses.length) errors.push(`Government Course index approvedCourseCount must equal Course catalogue (${courses.length}).`);
if (index.meta?.rules?.privateInstitutionsAllowed !== false) errors.push('Private institutions must remain disallowed.');
if (index.meta?.rules?.inferredProgrammeOfferingAllowed !== false) errors.push('Inferred programme offerings must remain disallowed.');
if (index.meta?.rules?.exactProgrammeLabelOrApprovedAliasRequired !== true) errors.push('Exact programme label or approved alias matching must remain required.');
if (index.meta?.rules?.verifiedGovernmentPublicProfileRequired !== true) errors.push('Verified government/public institution profiles must remain required.');
if (index.meta?.rules?.currentOfficialSourceRequired !== true) errors.push('Current official source evidence must remain required.');
if (index.meta?.rules?.publicTeachingCampusImplied !== false) errors.push('A public-profile programme association must not imply a verified public teaching campus.');

if (rows.length !== courses.length) errors.push(`Every approved Course must have one mapping row, including explicit zero-match rows: expected ${courses.length}, found ${rows.length}.`);

for (const row of rows) {
  if (!row?.courseId) {
    errors.push('Government Course index contains a row without courseId.');
    continue;
  }
  if (rowIds.has(row.courseId)) errors.push(`Duplicate Government Course mapping row: ${row.courseId}.`);
  rowIds.add(row.courseId);
  if (!courseIds.has(row.courseId)) errors.push(`Government Course index contains non-approved course: ${row.courseId}.`);

  const institutions = Array.isArray(row.institutions) ? row.institutions : [];
  if (row.institutionCount !== institutions.length) errors.push(`${row.courseId}: institutionCount does not match institutions length.`);
  if (institutions.length) matched += 1;
  links += institutions.length;

  const institutionIds = new Set();
  for (const institution of institutions) {
    if (!institution?.id || !institution?.name) errors.push(`${row.courseId}: institution match requires id and name.`);
    if (institutionIds.has(institution.id)) errors.push(`${row.courseId}: duplicate institution match ${institution.id}.`);
    institutionIds.add(institution.id);

    if (institution.governmentPublicVerified !== true) errors.push(`${row.courseId}/${institution.id}: governmentPublicVerified must be true.`);
    if (institution.verificationScope !== 'programme-name-in-public-profile') errors.push(`${row.courseId}/${institution.id}: programme association scope must be explicit.`);
    if (!['exact-programme-official-source','verified-government-profile-programme-record'].includes(institution.evidenceLevel)) {
      errors.push(`${row.courseId}/${institution.id}: unsupported evidenceLevel ${institution.evidenceLevel || '(blank)'}.`);
    }
    if (!/^https?:\/\//i.test(String(institution.officialProgrammeSource || ''))) {
      errors.push(`${row.courseId}/${institution.id}: officialProgrammeSource is required.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(institution.lastVerifiedAt || ''))) {
      errors.push(`${row.courseId}/${institution.id}: lastVerifiedAt is required.`);
    }
  }
}

for (const course of courses) {
  if (!rowIds.has(course.id)) errors.push(`Approved Course missing Government Course mapping row: ${course.id}.`);
}

if (index.meta?.matchedCourseCount !== matched) errors.push(`matchedCourseCount drift: meta=${index.meta?.matchedCourseCount}, actual=${matched}.`);
if (index.meta?.unmatchedCourseCount !== courses.length - matched) errors.push(`unmatchedCourseCount drift: meta=${index.meta?.unmatchedCourseCount}, actual=${courses.length - matched}.`);
if (index.meta?.institutionLinkCount !== links) errors.push(`institutionLinkCount drift: meta=${index.meta?.institutionLinkCount}, actual=${links}.`);
if (!['verified-government-course-mapping-complete','verified-government-course-mapping-partial'].includes(index.meta?.status)) {
  errors.push(`Unsupported Government Course index status: ${index.meta?.status || '(blank)'}.`);
}

if (errors.length) {
  console.error(`Government/public Course institution validation failed with ${errors.length} issue(s):`);
  for (const error of errors.slice(0, 200)) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Government/public Course institution validation passed: ${rows.length} Course rows, ${matched} with exact verified matches, ${courses.length - matched} explicitly unmatched, ${links} verified links.`);
