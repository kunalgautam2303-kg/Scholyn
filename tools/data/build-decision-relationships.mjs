#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const courseDir = path.join(root, 'content', 'courses');

async function readJson(file, fallback = null) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; }
}
async function writeJson(file, value) {
  await writeJsonWithRetry(file, value);
}
function array(value) { return Array.isArray(value) ? value.filter(Boolean) : []; }
function clean(value) { return String(value ?? '').replace(/\s+/g, ' ').trim(); }
function normalize(value) { return clean(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function unique(values) { return [...new Set(array(values).map(clean).filter(Boolean))]; }
function includesPhrase(text, phrase) {
  const haystack = ` ${normalize(text)} `;
  const needle = ` ${normalize(phrase)} `;
  return needle.length > 2 && haystack.includes(needle);
}
function routeText(route) {
  if (typeof route === 'string') return route;
  if (!route || typeof route !== 'object') return '';
  return [route.name, route.exam, route.qualification, route.discipline, route.level, route.note, route.notes].filter(Boolean).join(' ');
}
function relationLink(type, entity) {
  if (type === 'exam') return `/careers/exam.html?exam=${encodeURIComponent(entity.id)}`;
  if (type === 'career') return `/careers/details.html?domain=${encodeURIComponent(entity.domainId)}&career=${encodeURIComponent(entity.id)}`;
  if (type === 'course') return `/courses/${encodeURIComponent(entity.slug || entity.id)}/`;
  return null;
}

const examRuntime = await readJson(path.join(dataDir, 'exam-profiles-v2.json'), { exams: [] });
const careerIndex = await readJson(path.join(dataDir, 'careers.json'), { domains: [] });
const courseFiles = (await fs.readdir(courseDir)).filter(name => name.endsWith('.json')).sort();
const courses = [];
for (const file of courseFiles) {
  const course = await readJson(path.join(courseDir, file), null);
  if (course?.id && course.profileComplete === true) courses.push(course);
}

const exams = array(examRuntime.exams).map(exam => ({
  ...exam,
  aliases: unique([exam.id, exam.name, exam.fullName, ...array(exam.aliases)])
}));
const examEntities = exams.map(exam => ({ id: exam.id, name: exam.name, aliases: exam.aliases, href: relationLink('exam', exam) }));
const courseEntities = courses.map(course => ({
  id: course.id,
  slug: course.slug || course.id,
  name: course.name,
  aliases: unique([course.id, course.slug, course.name, ...array(course.aliases)]),
  href: relationLink('course', course)
}));

const careers = [];
for (const domain of array(careerIndex.domains)) {
  const detailFile = clean(domain.file).replace(/\.json$/i, '-details.json');
  if (!detailFile) continue;
  const details = await readJson(path.join(dataDir, detailFile), { careers: [] });
  for (const career of array(details.careers)) {
    if (!career?.id || career.schemaVersion !== 2 || career.profileComplete !== true) continue;
    careers.push({ ...career, domainId: domain.id, domainName: domain.name });
  }
}

const careerByName = new Map();
for (const career of careers) {
  const key = normalize(career.name);
  if (!careerByName.has(key)) careerByName.set(key, []);
  careerByName.get(key).push(career);
}

function matchEntities(texts, entities) {
  const joined = unique(texts).join(' ');
  if (!joined) return [];
  return entities.filter(entity => entity.aliases.some(alias => includesPhrase(joined, alias)));
}

const careerRelations = {};
const courseRelations = Object.fromEntries(courseEntities.map(course => [course.id, { id: course.id, name: course.name, href: course.href, careers: [] }]));
const examRelations = {};

for (const career of careers) {
  const key = `${career.domainId}:${career.id}`;
  const entranceTexts = [
    ...array(career.education?.entranceRoutes).map(routeText),
    ...array(career.entranceExams).map(routeText)
  ];
  const courseTexts = [
    ...array(career.schoolPathway?.afterClass12Routes).map(routeText),
    ...array(career.education?.recommendedRoutes).map(routeText),
    ...array(career.studyRoutes).map(routeText)
  ];
  const matchedExams = matchEntities(entranceTexts, examEntities);
  const matchedCourses = matchEntities(courseTexts, courseEntities);

  careerRelations[key] = {
    id: career.id,
    domainId: career.domainId,
    name: career.name,
    href: relationLink('career', career),
    exams: matchedExams.map(({ id, name, href }) => ({ id, name, href, basis: 'explicit entrance-route match' })),
    courses: matchedCourses.map(({ id, name, href }) => ({ id, name, href, basis: 'explicit education-route match' }))
  };
  for (const course of matchedCourses) {
    const target = courseRelations[course.id];
    if (target && !target.careers.some(item => item.key === key)) {
      target.careers.push({ key, id: career.id, domainId: career.domainId, name: career.name, href: relationLink('career', career), basis: 'explicit education-route match' });
    }
  }
}

for (const exam of exams) {
  const outcomes = exam.admissionOrRecruitmentOutcomes || {};
  const relatedCareerNames = unique(array(exam.relatedCareers).map(item => typeof item === 'string' ? item : item?.name));
  const matchedCareers = [];
  for (const name of relatedCareerNames) {
    const exact = careerByName.get(normalize(name)) || [];
    for (const career of exact) {
      const key = `${career.domainId}:${career.id}`;
      if (matchedCareers.some(item => item.key === key)) continue;
      matchedCareers.push({ key, id: career.id, domainId: career.domainId, name: career.name, href: relationLink('career', career), basis: 'exact related-career name match' });
      const reverse = careerRelations[key];
      if (reverse && !reverse.exams.some(item => item.id === exam.id)) {
        reverse.exams.push({ id: exam.id, name: exam.name, href: relationLink('exam', exam), basis: 'exam related-career match' });
      }
    }
  }

  const outcomeTexts = array(outcomes.coursesOrPosts).map(routeText);
  const matchedCourses = matchEntities(outcomeTexts, courseEntities).map(({ id, name, href }) => ({ id, name, href, basis: 'explicit outcome/course match' }));
  const institutions = unique(outcomes.institutionsOrServices).map(name => ({
    name,
    href: `/universities/?search=${encodeURIComponent(name)}`,
    basis: 'exam outcome institution/service name'
  }));

  examRelations[exam.id] = {
    id: exam.id,
    name: exam.name,
    href: relationLink('exam', exam),
    careers: matchedCareers,
    courses: matchedCourses,
    unresolvedCourseOrPostNames: unique(outcomes.coursesOrPosts).filter(name => !matchedCourses.some(course => includesPhrase(name, course.name))),
    institutions
  };
}

for (const relation of Object.values(careerRelations)) {
  relation.exams.sort((a, b) => a.name.localeCompare(b.name));
  relation.courses.sort((a, b) => a.name.localeCompare(b.name));
}
for (const relation of Object.values(courseRelations)) relation.careers.sort((a, b) => a.name.localeCompare(b.name));

const generatedAt = [
  ...exams.map(item => clean(item.lastVerifiedAt)),
  ...careers.map(item => clean(item.lastVerifiedAt)),
  ...courses.map(item => clean(item.lastVerifiedAt))
].filter(Boolean).sort().at(-1) || null;

const output = {
  schemaVersion: 1,
  generatedAt,
  policy: 'Relations are created only from explicit profile fields plus exact/contained entity aliases. No semantic or probabilistic relationship is invented.',
  summary: {
    exams: Object.keys(examRelations).length,
    careers: Object.keys(careerRelations).length,
    courses: Object.keys(courseRelations).length,
    careerExamLinks: Object.values(careerRelations).reduce((sum, item) => sum + item.exams.length, 0),
    careerCourseLinks: Object.values(careerRelations).reduce((sum, item) => sum + item.courses.length, 0),
    examCareerLinks: Object.values(examRelations).reduce((sum, item) => sum + item.careers.length, 0),
    examCourseLinks: Object.values(examRelations).reduce((sum, item) => sum + item.courses.length, 0)
  },
  exams: examRelations,
  careers: careerRelations,
  courses: courseRelations
};

await writeJson(path.join(dataDir, 'decision-relationships.json'), output);
console.log(`Decision relationship index complete: ${output.summary.careerExamLinks} career→exam, ${output.summary.careerCourseLinks} career→course, ${output.summary.examCareerLinks} exam→career and ${output.summary.examCourseLinks} exam→course links.`);
