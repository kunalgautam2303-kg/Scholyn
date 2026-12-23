import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  careerContentIntegrityErrors,
  careerSemanticFingerprint
} from '../scripts/scholyn-seo/career-content-integrity.mjs';
import {
  courseContentIntegrityErrors,
  courseSemanticFingerprint
} from '../scripts/scholyn-seo/course-content-integrity.mjs';
import {
  examContentIntegrityErrors,
  examSemanticFingerprint
} from '../scripts/scholyn-seo/exam-content-integrity.mjs';
import {
  buildPublicationReports,
  duplicateCareerTemplateErrors,
  duplicateCourseTemplateErrors,
  duplicateExamTemplateErrors
} from '../scripts/scholyn-seo/publication-quality.mjs';
import { renderCollectionHub, renderEntityPage } from '../scripts/scholyn-seo/renderers.mjs';

const root = new URL('../', import.meta.url);
const read = (relative) => fs.readFileSync(new URL(relative, root), 'utf8');

test('teaching careers must contain actual teaching-role evidence', () => {
  const errors = careerContentIntegrityErrors({
    title: 'Computer Applications Teacher',
    overview: 'This professional builds software applications, maintains databases and works on enterprise technology projects.',
    skills: ['Programming', 'Databases', 'Software development'],
    employers: ['TCS', 'Infosys', 'Wipro'],
    faqs: [{
      question: 'What does this professional do?',
      answer: 'The role focuses on software delivery and enterprise technology projects.'
    }]
  });

  assert.ok(errors.some((error) => error.includes('teaching or education role family')));
});

test('teaching careers pass the role-family gate when teaching evidence is substantive', () => {
  const errors = careerContentIntegrityErrors({
    title: 'Computer Applications Teacher',
    overview: 'A computer applications teacher plans classroom lessons that help students learn programming, databases, digital tools and responsible technology use.',
    skills: ['Teaching', 'Programming', 'Assessment', 'Lesson planning'],
    workEnvironment: 'Schools, colleges and training institutes where teachers guide students through practical computer lab work.',
    faqs: [{
      question: 'What does a computer applications teacher do?',
      answer: 'They teach computing concepts, plan lessons, assess student work and supervise practical computer-lab activities.'
    }]
  });

  assert.deepEqual(errors, []);
});

test('generic default career FAQ copy is a semantic publication blocker', () => {
  const errors = careerContentIntegrityErrors({
    title: 'Risk Analyst',
    overview: 'A risk analyst identifies, measures and communicates financial and operational risk using data, controls and scenario analysis.',
    skills: ['Risk modelling', 'Statistics', 'Communication'],
    faqs: [{
      question: 'Which students should consider Risk Analyst?',
      answer: 'Students should compare their subjects, interests, skill fit, entrance exam options and long-term work environment before selecting this pathway.'
    }]
  });

  assert.ok(errors.some((error) => error.includes('generic template copy')));
});

test('exact long career overview reuse is classified as duplicated semantic template content', () => {
  const shared = 'Professionals in this specialist field analyse complex operational information, build structured recommendations, communicate decisions to stakeholders, document assumptions, monitor outcomes and continuously improve the systems used by their organisation.';
  const records = [
    { slug: 'alpha-analyst', title: 'Alpha Analyst', overview: shared },
    { slug: 'beta-analyst', title: 'Beta Analyst', overview: shared }
  ];

  assert.ok(careerSemanticFingerprint(records[0]).length >= 160);
  const errors = duplicateCareerTemplateErrors(records);
  assert.ok(errors.get('alpha-analyst')?.[0].includes('Beta Analyst'));
  assert.ok(errors.get('beta-analyst')?.[0].includes('Alpha Analyst'));
});


test('duplicate course overview reuse is blocked as semantic template content', () => {
  const shared = 'This undergraduate programme combines a structured academic foundation with applied learning, project work, discipline-specific study, practical assessment, professional preparation and progression routes that students should verify against the current official curriculum and regulator framework.';
  const records = [
    { slug: 'alpha-course', name: 'Alpha Course', overview: shared },
    { slug: 'beta-course', name: 'Beta Course', overview: shared }
  ];

  assert.ok(courseSemanticFingerprint(records[0]).length >= 160);
  const errors = duplicateCourseTemplateErrors(records);
  assert.ok(errors.get('alpha-course')?.[0].includes('Beta Course'));
  assert.ok(errors.get('beta-course')?.[0].includes('Alpha Course'));
});

test('duplicate Course FAQ answers are semantic publication blockers', () => {
  const errors = courseContentIntegrityErrors({
    name: 'Bachelor of Example Studies',
    overview: 'Bachelor of Example Studies is a structured undergraduate programme with discipline-specific coursework and applied learning.',
    faqs: [
      { question: 'What is the first eligibility rule?', answer: 'Students must verify the current official eligibility published for the programme before applying.' },
      { question: 'What is the second eligibility rule?', answer: 'Students must verify the current official eligibility published for the programme before applying.' }
    ]
  });

  assert.ok(errors.some((error) => error.includes('duplicates another answer')));
});

test('Course renderer uses search-intent metadata and student-decision sections', () => {
  const entity = {
    slug: 'bachelor-of-example-studies',
    name: 'Bachelor of Example Studies',
    overview: 'A source-backed undergraduate programme used to verify Course rendering behavior.',
    eligibility: 'Class 12 subject to the current official admission criteria.',
    duration: 'Three years under the applicable current programme structure.',
    subjects: ['Foundations', 'Applied study'],
    admissionProcess: ['Verify eligibility', 'Follow the official admission notice'],
    entranceExams: ['University-specific route where applicable'],
    collegesOffering: ['Verify the exact programme on the institution website'],
    careerOptions: ['Entry-level discipline roles'],
    futureScope: 'Progression depends on specialisation, further study and applied experience.',
    regulation: 'Verify recognition and the exact awarding institution.',
    faqs: [{ question: 'How should I verify this course?', answer: 'Use the current official programme, admission and recognition sources before making a decision.' }],
    sources: [{ name: 'Official source', url: 'https://example.edu/course', sourceType: 'official-page' }],
    lastVerifiedAt: '2026-09-04'
  };
  const collections = { careers: [], exams: [], courses: [entity], questions: [], universities: [], colleges: [] };
  const html = renderEntityPage('courses', entity, collections);
  const hub = renderCollectionHub('courses', [entity]);

  assert.match(html, /<title>Bachelor of Example Studies Course in India \| Scholyn<\/title>/);
  assert.match(html, /What eligibility do I need for Bachelor of Example Studies, and how long does it take\?/);
  assert.match(html, /What will I actually study in Bachelor of Example Studies\?/);
  assert.match(html, /How can I get admission to Bachelor of Example Studies through government\/public routes\?/);
  assert.match(html, /What else do students ask about this course\?/);
  assert.match(hub, /<title>Course Guides in India \| Scholyn<\/title>/);
  assert.match(hub, /Explore courses through the questions students actually ask/);
});


test('Exam semantic integrity blocks duplicated pattern narrative', () => {
  const repeated = 'The test contains objective and numerical questions under the current official scheme.';
  const errors = examContentIntegrityErrors({
    name: 'Example Entrance Test',
    overview: 'Example Entrance Test is an official admission examination with source-backed eligibility, assessment and post-result guidance for participating programmes.',
    patternFramework: { markingNotes: repeated, stages: [repeated] },
    faqs: [
      { question: 'What is the exam pattern of Example Entrance Test?', answer: repeated + ' The recorded stages are ' + repeated }
    ]
  });

  assert.ok(errors.some(error => error.includes('pattern stages duplicate')));
  assert.ok(errors.some(error => error.includes('pattern FAQ repeats')));
});

test('exact long Exam overview reuse is blocked as semantic template content', () => {
  const shared = 'This official examination route uses a published eligibility framework, an authority-defined syllabus, a staged assessment process, result-based progression and current-cycle notices that applicants must verify before applying to participating programmes or posts.';
  const records = [
    { slug: 'alpha-exam', name: 'Alpha Exam', overview: shared },
    { slug: 'beta-exam', name: 'Beta Exam', overview: shared }
  ];
  assert.ok(examSemanticFingerprint(records[0]).length >= 160);
  const errors = duplicateExamTemplateErrors(records);
  assert.ok(errors.get('alpha-exam')?.[0].includes('Beta Exam'));
  assert.ok(errors.get('beta-exam')?.[0].includes('Alpha Exam'));
});

test('Exam renderer uses search-intent metadata and decision sections', () => {
  const entity = {
    slug: 'example-entrance-test',
    name: 'Example Entrance Test',
    overview: 'A source-backed examination profile used to verify Exam rendering behavior and student decision structure.',
    eligibilityFramework: { academicQualification: 'Use the current official eligibility notice.' },
    patternFramework: { mode: 'Computer-based test', markingNotes: 'Follow the current official marking scheme.', stages: ['Assessment stage'] },
    syllabusFramework: [{ subject: 'Aptitude', topics: ['Current official syllabus'] }],
    selectionProcess: ['Apply', 'Take the test', 'Follow the result process'],
    admissionOrRecruitmentOutcomes: { coursesOrPosts: ['Participating programme'], nextStepAfterResult: 'Follow official counselling.' },
    preparation: { coreStrategy: ['Use the current syllabus'], commonMistakes: ['Using an old pattern'] },
    cyclePolicy: { summary: 'Use the live official authority for changing dates and fees.' },
    faqs: [{ question: 'How should I verify this exam?', answer: 'Use the responsible official examination authority and current information bulletin before applying.' }],
    sources: [{ name: 'Official exam source', url: 'https://example.edu/exam', sourceType: 'official-exam-authority' }],
    lastVerifiedAt: '2026-09-04'
  };
  const collections = { careers: [], exams: [entity], courses: [], questions: [], universities: [], colleges: [] };
  const html = renderEntityPage('exams', entity, collections);
  const hub = renderCollectionHub('exams', [entity]);

  assert.match(html, /<title>Example Entrance Test Exam: Eligibility, Pattern &amp; Syllabus \| Scholyn<\/title>/);
  assert.match(html, /Eligibility: who can apply/);
  assert.match(html, /Exam pattern and stages/);
  assert.match(html, /Syllabus and subjects/);
  assert.match(html, /What happens after the result/);
  assert.match(html, /Current cycle and changing information/);
  assert.match(html, /Student questions about this exam/);
  assert.match(hub, /<title>Entrance Exam Guides in India \| Scholyn<\/title>/);
  assert.match(hub, /Compare what each government\/public exam is for, who can apply, how the assessment works, and what happens after the result/);
});

test('publication reports combine base quality and semantic integrity into one binary decision', () => {
  const collectionConfig = {
    minWordCount: 0,
    requiredSections: []
  };
  const entity = {
    slug: 'computer-applications-teacher',
    title: 'Computer Applications Teacher',
    overview: 'A software engineering professional develops enterprise applications and maintains databases for technology companies.',
    sourceUrl: 'https://example.edu/careers/computing',
    sourceType: 'official-page',
    reviewStatus: 'approved',
    lastVerifiedAt: '2026-08-01',
    nextReviewAt: '2027-08-01',
    faqs: [{ question: 'What does this role do?', answer: 'The role develops software systems.' }]
  };

  const [report] = buildPublicationReports('careers', [entity], collectionConfig);
  assert.equal(report.publishable, false);
  assert.ok(report.semanticErrors.some((error) => error.includes('teaching or education role family')));
});

test('semantic generator writes a binary career/exam/course/question audit and uses publication reports', () => {
  const generator = read('scripts/scholyn-seo/generate-pages.mjs');
  assert.match(generator, /buildPublicationReports/);
  assert.match(generator, /phase2-binary-publication/);
  assert.match(generator, /semantic-publication-audit\.json/);
  assert.match(generator, /Career, exam, course and Question entity pages are indexable only when/);
});

test('Phase 2 validator prevents excluded records from manifest, sitemap and legacy indexability', () => {
  const validator = read('scripts/validate-phase2-semantic-publication.mjs');
  assert.match(validator, /leaked into the indexable manifest/);
  assert.match(validator, /leaked into sitemap/);
  assert.match(validator, /legacy page remains indexable/);
  assert.match(validator, /phase2-binary-publication/);
});

test('canonical validation includes Phase 2 semantic publication evidence while local QA reports remain ignored', () => {
  const packageJson = JSON.parse(read('package.json'));
  const staging = read('scripts/stage-generated-output.sh');
  const ignore = read('.gitignore');
  assert.equal(packageJson.scripts['seo:phase2-publication'], 'node scripts/validate-phase2-semantic-publication.mjs');
  assert.match(packageJson.scripts['seo:validate'], /seo:phase2-publication/);
  assert.doesNotMatch(staging, /\.seo\/semantic-publication-audit\.json/);
  assert.match(ignore, /^\.seo\/$/m);
});

test('Exam cycles show dated notices and fees without leaking object strings or markup', async()=>{
  const {renderExamCycle}=await import('../scripts/scholyn-seo/renderers.mjs');
  const html=renderExamCycle({currentCycleRecord:{
    cycle:'Recorded session',lastVerifiedAt:'2026-08-23',
    dates:{examDates:[{value:'First sitting'},{value:'Second sitting'}]},
    application:{fees:[{category:'Standard',amount:'₹500'}],documents:['<script>']},
    sources:[{name:'Unsafe',url:'javascript:alert(1)'}]
  }});
  for(const value of ['First sitting','Second sitting','₹500','2026-08-23','&lt;script&gt;'])assert.ok(html.includes(value));
  assert.doesNotMatch(html,/\[object Object\]|<script>|javascript:/);
  const entries=JSON.parse(fs.readFileSync('assets/directory-exams.json','utf8'));
  const {examGuide}=await import('../assets/js/exam-guide.js');
  for(const entry of entries){
    const rendered=entry.supplement ? JSON.stringify(examGuide(entry))
      : fs.readFileSync('exams/'+entry.id+'/index.html','utf8');
    assert.doesNotMatch(rendered,/\[object Object\]/,entry.id);
  }
});
