#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { buildReviewedCourseExpansion } from './course-coverage-200.mjs';
import { writeJsonSyncWithRetry } from './write-file-retry.mjs';
import { buildCourseEvidenceAudit } from './course-evidence-audit.mjs';

const sourceDir = 'content/courses';
const outputFile = 'data/courses.json';
const files = fs.readdirSync(sourceDir).filter((name) => name.endsWith('.json')).sort();
const sourceCourses = files.map((name) => JSON.parse(fs.readFileSync(path.join(sourceDir, name), 'utf8')));
const expansion = buildReviewedCourseExpansion();
const courses = [...sourceCourses, ...expansion]
  .map(completeCounselorProfile)
  .sort((first, second) => String(first.id).localeCompare(String(second.id)));

const ids = new Set();
for (const course of courses) {
  if (!course?.id) throw new Error(`Course source ${course?.name || '(unknown)'} is missing id.`);
  if (ids.has(course.id)) throw new Error(`Duplicate course id ${course.id}.`);
  ids.add(course.id);
}

const payload = {
  meta: {
    status: 'approved-public-catalogue',
    schemaVersion: 2,
    approvedCourseCount: courses.length,
    productionTarget: 229,
    lastReviewed: courses.map((item) => item.lastVerifiedAt).filter(Boolean).sort().at(-1) || null,
    note: 'Retained public course guides pass the structural publication gate, but their evidence depth differs: programme examples and framework-only profiles are explicitly distinguished. Publication does not certify every guide as individually reviewed. Institution-specific fees, seats, cutoffs and annual dates must be rechecked.',
    sourceDirectory: sourceDir,
    generatedCoverageSource: 'scripts/course-coverage-200.mjs'
  },
  courses
};

writeJsonSyncWithRetry(outputFile, payload);
writeJsonSyncWithRetry('data/generated/courses/evidence-audit.json', buildCourseEvidenceAudit(expansion), { makeDirectory: true });
console.log(`Phase 2 Course Library build complete: ${courses.length} approved public course profiles (production target: ${payload.meta.productionTarget}).`);


function completeCounselorProfile(course) {
  const title = String(course.name || course.title || course.id || 'this course').trim();
  const eligibility = String(course.eligibility || '').trim();
  const subjects = cleanList(course.subjects);
  const careers = cleanList(course.careerOptions);
  const alternatives = cleanList(course.alternatives || course.relatedCourses);
  const focus = courseFocus(title);
  const existingSchoolPathway = course.schoolPathway && typeof course.schoolPathway === 'object'
    ? course.schoolPathway
    : {};

  const fitGuidance = String(course.fitGuidance || '').trim() ||
    `Consider ${title} when its subjects, learning style and likely work environments match what you want to practise repeatedly. Read the actual curriculum and compare the day-to-day work linked to ${focus} before deciding.`;

  const reconsiderGuidance = String(course.reconsiderGuidance || '').trim() ||
    `Compare alternatives before choosing ${title} if you are selecting it mainly for the degree name, social pressure or a general idea of job prospects rather than interest in ${focus}. Also reconsider if the core subjects, practical workload or professional environment do not suit how you prefer to learn and work.`;

  const mathematicsRequirement = String(course.mathematicsRequirement || '').trim() ||
    (/(?:mathematics|maths|math\b)/i.test(eligibility)
      ? `The current eligibility guidance recorded for ${title} includes Mathematics or a mathematics-related subject condition. Verify the exact Class 12 subject combination and minimum requirement in the official admission notice for the institution and admission year.`
      : `Do not assume Mathematics is either required or not required for ${title} from the course title alone. Check the exact Class 12 subject combination in the current official university, regulator or admission-authority notice before dropping or choosing Mathematics.`);

  const biologyRequirement = String(course.biologyRequirement || '').trim() ||
    (/(?:biology|biological|pcb|life science)/i.test(eligibility)
      ? `The current eligibility guidance recorded for ${title} includes Biology or a biology-related condition. Verify the exact Class 12 subjects and any practical or aggregate requirements from the current official notice.`
      : `Biology requirements vary by programme and institution. Do not infer a Biology requirement from the broad field name; verify the exact Class 12 eligibility published for ${title} by the relevant official authority.`);

  const skills = cleanList(course.skills);
  const higherStudies = cleanList(course.higherStudies || course.higherStudyOptions);
  const specialisations = cleanList(course.specialisations || course.specializations);
  const counselorPrompts = cleanList(course.counselorPrompts || course.counsellorPrompts);

  return {
    ...course,
    fitGuidance,
    reconsiderGuidance,
    schoolPathway: {
      ...existingSchoolPathway,
      afterClass10: cleanList(existingSchoolPathway.afterClass10).length
        ? cleanList(existingSchoolPathway.afterClass10)
        : [
            `After Class 10, check whether ${title} has compulsory Class 11–12 subjects before finalising your stream. Keep any subject that the current official eligibility rules require.`,
            `Use Classes 10–12 to test your interest in ${focus} through reading, projects, competitions, practical exposure or introductory learning where appropriate; this helps separate real interest from attraction to the course name.`
          ],
      class11And12Subjects: cleanList(existingSchoolPathway.class11And12Subjects).length
        ? cleanList(existingSchoolPathway.class11And12Subjects)
        : [eligibility || `Verify the exact Class 11–12 subject eligibility for ${title} from the current official admission source.`],
      afterClass12Routes: cleanList(existingSchoolPathway.afterClass12Routes).length
        ? cleanList(existingSchoolPathway.afterClass12Routes)
        : [
            `Use the current government/public admission, merit, entrance or counselling route applicable to ${title}; the exact route must be verified for the target institution and admission cycle.`
          ]
    },
    mathematicsRequirement,
    biologyRequirement,
    skills: skills.length >= 4 ? skills : counselorSkills(title, focus, subjects),
    higherStudies: higherStudies.length >= 2 ? higherStudies : [
      `Advanced study in ${focus} or a closely related discipline where ${title} satisfies the published eligibility.`,
      `Interdisciplinary postgraduate or professional study that officially accepts ${title} or an equivalent qualification.`,
      `Research, specialist training or professional certification where the target field recognises the qualification and any required experience.`
    ],
    specialisations,
    specialisationGuidance: String(course.specialisationGuidance || course.specializationGuidance || '').trim() ||
      `Specialisation and track names for ${title} are not nationally identical. Some institutions may offer formal specialisations, electives or concentration pathways while others may not. Use the exact official curriculum of each target institution and do not treat a subject, elective or similarly named course as a verified specialisation unless the institution publishes it as one.`,
    alternatives: alternatives.length >= 2 ? alternatives : [
      `A broader programme in the same study area if you want more flexibility before specialising in ${focus}.`,
      `An adjacent course that uses similar interests but has a different subject mix, learning style or professional environment.`
    ],
    counselorPrompts: counselorPrompts.length >= 5 ? counselorPrompts : [
      `Which part of ${title} interests me enough to study and practise repeatedly?`,
      `Which Class 11–12 subjects and eligibility rules must I preserve for ${title}?`,
      `Do I like the actual subjects and practical work, or mainly the course name and perceived career outcome?`,
      `Which government/public admission routes and institutions can I verify from current official sources?`,
      `What would I choose instead if the core subjects or day-to-day careers linked to ${title} do not suit me?`,
      `Which official curriculum, regulator and institution pages should I re-check before making the final decision?`
    ]
  };
}

function counselorSkills(title, focus, subjects) {
  const subjectSkills = subjects
    .slice(0, 2)
    .map((subject) => `Working knowledge of ${String(subject).replace(/\s+/g, ' ').trim()}`)
    .filter((value) => value.length <= 180);
  return unique([
    ...subjectSkills,
    `Applied problem-solving in ${focus}`,
    'Evidence, research and information literacy',
    'Clear written and verbal communication',
    'Project, practical or professional execution appropriate to the discipline',
    'Ethical judgement and responsible use of digital/AI tools'
  ]).slice(0, 7);
}

function courseFocus(title) {
  return String(title || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(?:bachelor|master|doctor|diploma|certificate|postgraduate|undergraduate|b\.?\s*tech|m\.?\s*tech|b\.?\s*sc|m\.?\s*sc|b\.?\s*com|m\.?\s*com|bba|mba|bca|mca|bdes|mdes|barch|march|llb|llm|phd|md|ms|mds)\b/gi, ' ')
    .replace(/[—–/&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase() || 'the selected discipline';
}

function cleanList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => typeof item === 'string' ? item : item?.name || item?.title || item?.question || '')
    .map((item) => String(item || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}
