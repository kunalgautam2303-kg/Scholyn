#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadCollections } from './scholyn-seo/data-loader.mjs';
import { extractSources } from './scholyn-seo/content-quality.mjs';
import { isGovernmentPublicExam } from './public-education-policy.mjs';
import { writeJsonWithRetry } from './write-file-retry.mjs';

const root = process.cwd();
const outputFile = path.join(root, 'data', 'questions.json');
const TARGET = 250;
const GENERATED_TARGET = 249;
const VERIFIED_AT = '2026-09-04';
const NEXT_REVIEW_AT = '2027-03-03';

const current = JSON.parse(await fs.readFile(outputFile, 'utf8'));
const curated = (current.questions || []).filter((question) => question.generatedBy !== 'question-library-250');
if (curated.length !== 1) {
  throw new Error('Question build expects exactly one curated seed question before generated expansion; found ' + curated.length + '.');
}

const collections = await loadCollections();
const pools = {
  careers: eligible(collections.careers || []),
  exams: eligible(collections.exams || []).filter(isGovernmentPublicExam),
  courses: eligible(collections.courses || [])
};

const careerCount = Math.min(83, pools.careers.length);
const examCount = Math.min(83, pools.exams.length);
const courseCount = GENERATED_TARGET - careerCount - examCount;
if (careerCount < 60) throw new Error('Question build needs at least 60 source-backed career records.');
if (examCount < 25) throw new Error('Government/public Question build needs at least 25 source-backed exam records; found ' + pools.exams.length + '.');
if (courseCount < 1 || pools.courses.length < courseCount) throw new Error('Question build does not have enough source-backed course records to complete the 249-profile expansion.');

const generated = [
  ...evenlySample(pools.careers, careerCount).map((entity) => buildQuestion('careers', entity)),
  ...evenlySample(pools.exams, examCount).map((entity) => buildQuestion('exams', entity)),
  ...evenlySample(pools.courses, courseCount).map((entity) => buildQuestion('courses', entity))
];

if (generated.length !== GENERATED_TARGET) throw new Error('Question expansion must contain 249 generated profiles.');

const uniqueIds = new Set(generated.map((item) => item.id));
const uniqueTitles = new Set(generated.map((item) => normalize(item.title)));
if (uniqueIds.size !== generated.length) throw new Error('Generated Question Library contains duplicate ids.');
if (uniqueTitles.size !== generated.length) throw new Error('Generated Question Library contains duplicate titles.');

const questions = [...curated, ...generated].sort((a, b) => String(a.title || a.question).localeCompare(String(b.title || b.question)));

for (let index = 0; index < questions.length; index += 1) {
  const question = questions[index];
  question.relatedQuestions = [1, 2, 3, 4].map((offset) => questions[(index + offset) % questions.length].title || questions[(index + offset) % questions.length].question);
}

if (questions.length !== TARGET) throw new Error('Question Library must contain exactly 250 profiles; found ' + questions.length + '.');

await writeJsonWithRetry(outputFile, {
  schemaVersion: 1,
  productionTarget: TARGET,
  approvedQuestionCount: questions.filter((item) => item.reviewStatus === 'approved' && item.indexable !== false).length,
  generatedQuestionCount: generated.length,
  generatedAt: VERIFIED_AT,
  policy: 'Public Question pages are evidence-backed student decision guides. Exam-linked questions use government/public examination routes only; private-university entrance tests are excluded from public discovery. Generated profiles inherit official evidence routes from reviewed Career, Exam and Course records, avoid volatile claims, and are reviewed on a 180-day freshness cycle.',
  questions
});

console.log('Question Library build complete: ' + questions.length + '/' + TARGET + ' approved profiles (' + generated.length + ' generated from reviewed entity evidence).');

function eligible(records) {
  return [...records]
    .filter((entity) => entity && entity.slug && entity.title && officialSources(entity).length)
    .sort((a, b) => String(a.title).localeCompare(String(b.title)) || String(a.slug).localeCompare(String(b.slug)));
}

function evenlySample(records, count) {
  if (count === 1) return [records[0]];
  const picked = [];
  const seen = new Set();
  for (let i = 0; i < count; i += 1) {
    let index = Math.round((i * (records.length - 1)) / (count - 1));
    while (seen.has(index) && index + 1 < records.length) index += 1;
    while (seen.has(index) && index - 1 >= 0) index -= 1;
    seen.add(index);
    picked.push(records[index]);
  }
  return picked;
}

function officialSources(entity) {
  return extractSources(entity)
    .filter((source) => source.isOfficial && /^https?:\/\//i.test(String(source.url || '')))
    .slice(0, 3)
    .map((source) => ({
      name: source.name || 'Official source',
      url: source.url,
      sourceType: allowedSourceType(source.sourceType),
      isOfficial: true
    }));
}

function allowedSourceType(value) {
  const type = String(value || '').toLowerCase();
  if (['official', 'official-page', 'official-pdf', 'college-official', 'university-official', 'exam-authority', 'regulator'].includes(type)) return type;
  return 'official';
}

function buildQuestion(type, entity) {
  const title = String(entity.title).trim();
  const slug = String(entity.slug).trim();
  const sources = officialSources(entity);
  if (!sources.length) throw new Error('No official evidence route for ' + type + ':' + slug);

  if (type === 'careers') return careerQuestion(entity, title, slug, sources);
  if (type === 'exams') return examQuestion(entity, title, slug, sources);
  return courseQuestion(entity, title, slug, sources);
}

function commonBase(id, title, category, sources, relatedLinks) {
  return {
    id,
    slug: id,
    title,
    question: title,
    category,
    reviewStatus: 'approved',
    indexable: true,
    generatedBy: 'question-library-250',
    lastVerifiedAt: VERIFIED_AT,
    lastReviewedAt: VERIFIED_AT,
    nextReviewAt: NEXT_REVIEW_AT,
    relatedLinks,
    sources
  };
}

function careerQuestion(entity, title, slug, sources) {
  const questionTitle = 'How should I prepare for a ' + title + ' career after Class 12?';
  return {
    ...commonBase('prepare-for-' + slug + '-career-after-class-12', questionTitle, 'career-planning', sources, [
      { label: title + ' career guide', url: '/careers/' + slug + '/' },
      { label: 'Career Library', url: '/careers/' },
      { label: 'Course Library', url: '/courses/' },
      { label: 'Entrance Exam Library', url: '/exams/' }
    ]),
    metaDescription: 'A source-backed India-focused checklist for preparing for a ' + title + ' career after Class 12, including study routes, skills, evidence checks and alternatives.',
    directAnswer: 'Start by checking the school subjects, education routes, entrance requirements and training or licensing described in the current ' + title + ' career guide. Then compare the actual work, skills, work environment and future scope with your interests and constraints. Use the cited official sources for regulated qualifications or exams, and treat salary or hiring examples as context rather than a guaranteed outcome.',
    appliesTo: [
      'Class 11 and 12 students in India exploring ' + title + ' as a possible long-term career.',
      'Students comparing degree, diploma, certification or entrance-exam routes that may lead toward ' + title + '.',
      'Parents and school counsellors checking whether the education route is realistic for the student\'s subjects, budget and location.',
      'Students who want a backup plan before committing to one course or institution.'
    ],
    steps: [
      'Read the current ' + title + ' career profile and separate stable role information from changing admission, salary or hiring details.',
      'Check the minimum and typical education routes, required school subjects and any professional registration or licensing conditions that apply.',
      'Map the relevant entrance exams or selection routes and confirm their current rules on the responsible official authority websites.',
      'Compare at least two education routes on curriculum, duration, total cost, practical exposure, internships and the type of qualification awarded.',
      'Build the core skills named in the career profile through school projects, competitions, portfolios, labs, volunteering or supervised practice where appropriate.',
      'Review real work tasks and work environments so the decision is based on daily responsibilities, not only the job title.',
      'Keep one alternative career or course route that uses similar strengths in case admission, finances or interests change.'
    ],
    exceptions: [
      'Some ' + title + ' routes are regulated and may require a specific recognised qualification, licence, registration, internship or supervised training.',
      'A broad degree title does not automatically qualify a student for every role using the ' + title + ' label; employers and regulators may define narrower requirements.',
      'Private certificates can support skill development but should not be treated as replacements for a mandatory recognised qualification.',
      'Admission rules, entrance exams and programme availability can change each cycle, so the current official notice takes priority over an older guide.'
    ],
    indiaContext: [
      'In India, the correct pathway can depend on the regulator, awarding university, entrance route and recognition status of the exact programme.',
      'Students should verify the exact course and campus rather than assuming that recognition of an institution covers every programme it offers.',
      'Government, university and regulator sources are the final reference for changing eligibility, admission and professional-practice rules.',
      'Cost planning should include tuition, hostel or commute, equipment, examination charges and the time required before full-time employment.'
    ],
    examples: [
      'A student interested in ' + title + ' can shortlist one direct education route and one adjacent route, then compare the subjects and practical training in both.',
      'If an entrance exam is part of the route, the student can build a calendar from the official exam notice instead of relying on a coaching timetable.',
      'If the career values a portfolio or practical evidence, school projects can be documented with the problem, process, output and reflection rather than only final images.',
      'If the preferred programme is unaffordable or unavailable locally, an adjacent recognised course can be compared before giving up the career goal entirely.'
    ],
    mistakes: [
      'Choosing a course only because its title sounds similar to ' + title + '.',
      'Ignoring subject eligibility or licensing rules until the application stage.',
      'Treating one salary figure or placement advertisement as a guaranteed career outcome.',
      'Assuming every institution offering a similar course has the same recognition, curriculum or practical exposure.',
      'Preparing only for an entrance test without checking what happens after the result.',
      'Having no backup route if the first-choice exam, college or programme does not work out.'
    ],
    relatedCareers: [title],
    relatedQuestions: []
  };
}

function examQuestion(entity, title, slug, sources) {
  const questionTitle = 'How should I decide whether ' + title + ' is the right exam for me?';
  return {
    ...commonBase('decide-if-' + slug + '-is-right-exam', questionTitle, 'exam-choice', sources, [
      { label: title + ' exam guide', url: '/exams/' + slug + '/' },
      { label: 'Entrance Exam Library', url: '/exams/' },
      { label: 'Course Library', url: '/courses/' },
      { label: 'Career Library', url: '/careers/' }
    ]),
    metaDescription: 'A source-backed checklist for deciding whether ' + title + ' fits your eligibility, target course or post, exam pattern, preparation time and backup plan.',
    directAnswer: 'Choose ' + title + ' only after confirming that its current eligibility and result route lead to a course, institution, post or qualification you actually want. Compare the official syllabus and pattern with your strengths, available preparation time and backup options. Check changing dates, fees, documents and counselling or recruitment stages only on the responsible official authority website for the active cycle.',
    appliesTo: [
      'Students or graduates considering ' + title + ' as an entrance, recruitment or professional examination route.',
      'Candidates comparing ' + title + ' with another exam that can lead to a similar programme, institution, service or qualification.',
      'Parents and counsellors checking whether the exam fits the candidate\'s education level, subjects, age or category conditions.',
      'Candidates who need to understand the post-result process before investing substantial preparation time.'
    ],
    steps: [
      'Start with the current official ' + title + ' notice and confirm the exact eligibility conditions before making a preparation plan.',
      'List the courses, posts, services or qualifications that the result can actually unlock and remove options that do not match your goal.',
      'Read the official syllabus and pattern, including stages, paper structure and marking rules, instead of assuming last year\'s format is unchanged.',
      'Estimate preparation time by comparing your current level with the tested subjects and the score, rank or qualifying standard required for your target outcome.',
      'Check what happens after the result, including counselling, interviews, document verification, medical or physical stages, seat allocation or professional progression where applicable.',
      'Create one alternative exam or route that reaches a similar outcome in case the first choice is missed.',
      'Track all changing dates, fees, admit-card instructions and result notices from the official authority rather than a static evergreen page.'
    ],
    exceptions: [
      title + ' may have different eligibility, paper or selection rules for different programmes, posts, categories or stages.',
      'Qualifying the examination may not itself guarantee admission, appointment or professional registration; later stages can still apply.',
      'Some institutions or services can use additional eligibility rules even when they accept the same examination result.',
      'Annual dates, application fees, cut-offs and seat or vacancy counts are cycle-specific and should not be assumed from a previous year.'
    ],
    indiaContext: [
      'Many Indian entrance and recruitment systems separate the examination authority from the counselling, admitting or appointing authority.',
      'Reservation, domicile, category certificates and document formats can affect eligibility or allocation even when the core exam is national.',
      'Candidates should keep scorecards and official notices because later counselling or recruitment stages can require evidence from the examination cycle.',
      'A high score is useful only if the candidate has also met the programme, institution, service or professional eligibility conditions.'
    ],
    examples: [
      'A candidate can compare ' + title + ' with one related exam by listing eligibility, syllabus overlap, target outcomes and the post-result process side by side.',
      'If a student is strong in the tested subjects but does not want the programmes or posts reached through the exam, preparation effort may be better spent elsewhere.',
      'If two exams share substantial syllabus, a combined study plan can be built while keeping separate mock tests for their different patterns.',
      'If the official authority changes a paper or counselling rule, the active notice should replace any plan based on an older coaching summary.'
    ],
    mistakes: [
      'Preparing for ' + title + ' without checking whether the result leads to the desired course, post or institution.',
      'Using an outdated syllabus, pattern, eligibility rule or application calendar.',
      'Ignoring post-result counselling, interviews, medical checks or document verification.',
      'Assuming that qualifying means guaranteed admission or appointment.',
      'Choosing an exam because it is popular rather than because its outcomes fit the candidate.',
      'Depending on one examination without a realistic alternative route.'
    ],
    relatedExams: [title],
    relatedQuestions: []
  };
}

function courseQuestion(entity, title, slug, sources) {
  const questionTitle = 'How should I evaluate ' + title + ' before applying?';
  return {
    ...commonBase('evaluate-' + slug + '-before-applying', questionTitle, 'course-choice', sources, [
      { label: title + ' course guide', url: '/courses/' + slug + '/' },
      { label: 'Course Library', url: '/courses/' },
      { label: 'Career Library', url: '/careers/' },
      { label: 'Entrance Exam Library', url: '/exams/' }
    ]),
    metaDescription: 'A source-backed India-focused checklist for evaluating ' + title + ' before applying, including eligibility, curriculum, admission, recognition and career fit.',
    directAnswer: 'Evaluate ' + title + ' by checking eligibility, duration, core subjects, admission route, recognition or regulation, practical training and the careers it can reasonably support. Then compare the exact programme at shortlisted institutions for curriculum, cost and facilities. Use regulator, university and institution sources for recognition and current admission facts, and do not treat a course title alone as proof of professional eligibility or placement outcomes.',
    appliesTo: [
      'Class 12 students or graduates in India considering ' + title + ' as a study option.',
      'Students comparing ' + title + ' with a related degree, diploma or professional programme.',
      'Parents and counsellors checking whether the exact programme fits the student\'s subjects, budget and career direction.',
      'Applicants who need to verify recognition, entrance requirements or practical training before paying a fee.'
    ],
    steps: [
      'Confirm the exact qualification name, level and duration of ' + title + ' and check whether the student meets the current eligibility conditions.',
      'Review the core subjects and practical components so the decision reflects what will actually be studied rather than only the course title.',
      'Identify the admission route, including entrance examinations, university applications, counselling or other selection stages where applicable.',
      'Check the recognition or regulatory framework for the exact programme, especially when it leads to a licensed or regulated profession.',
      'Compare shortlisted institutions on curriculum, laboratories or studios, internships, faculty, location, total cost and the official programme source.',
      'Map the career options to actual entry requirements and identify whether further study, licensing, portfolio work or supervised practice is normally needed.',
      'Keep at least one related course as a backup and compare how its subjects, cost, duration and career options differ.'
    ],
    exceptions: [
      'The same ' + title + ' label can hide different curricula, specialisations or awarding arrangements across institutions.',
      'Professional eligibility may depend on regulator recognition, approved intake, internship or registration requirements beyond simply completing the course.',
      'Institution-specific fees, seats, cut-offs and application dates change and should be verified from the current official source.',
      'A course can be academically valid without being the best route for a particular career, so career fit should be checked separately.'
    ],
    indiaContext: [
      'Indian higher education uses different regulators and recognition routes depending on the discipline and type of institution.',
      'Students should verify the exact programme and campus, not only the university or college brand name.',
      'Central, state, university and institution admission systems can use different entrance or counselling processes for similar courses.',
      'Total cost can include materials, equipment, hostel, travel, examinations, internships and professional registration in addition to tuition.'
    ],
    examples: [
      'A student comparing ' + title + ' at two institutions can place the official curriculum, recognition source and total cost side by side before looking at marketing claims.',
      'If the course leads to a regulated profession, the student can first verify the regulator route and only then shortlist institutions.',
      'If two related courses share first-year subjects but lead to different professional options, the later curriculum and entry rules should decide the choice.',
      'If an institution advertises strong placements, the student can ask for programme-specific evidence and compare it with the actual skills and internship structure.'
    ],
    mistakes: [
      'Choosing ' + title + ' only because the course name sounds modern or popular.',
      'Checking institution recognition but not recognition of the exact programme or campus where required.',
      'Ignoring the syllabus and discovering after admission that the subjects do not fit the student\'s interests.',
      'Comparing only tuition and forgetting living, equipment, material or examination costs.',
      'Treating campus-wide placement claims as guaranteed outcomes for the specific programme.',
      'Applying without understanding the entrance, counselling or document-verification process.'
    ],
    relatedCourses: [title],
    relatedQuestions: []
  };
}

function normalize(value) {
  return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}
