import fs from 'node:fs';

const directory = new URL('../content/courses/reviews/', import.meta.url);
const protectedFields = new Set(['id', 'slug', 'name', 'normalizedKey', 'aliases', 'indexable', 'reviewStatus', 'profileComplete', 'schemaVersion']);
const requiredText = { overview: 80, eligibility: 80, duration: 30, fitGuidance: 80, reconsiderGuidance: 80, mathematicsRequirement: 80, biologyRequirement: 80, practicalTraining: 80, specialisationGuidance: 80, regulation: 80, futureScope: 80 };
const requiredLists = { subjects: 4, skills: 4, careerOptions: 2, higherStudies: 2, alternatives: 2, counselorPrompts: 5, entranceExams: 1, admissionProcess: 2, collegesOffering: 1 };
const publishedSourceTypes = new Set(['regulator', 'official', 'official-page', 'official-pdf', 'exam-authority']);

export function validateCourseEvidenceReview(review) {
  const fail = message => { throw new Error(`${review?.courseId || 'Course review'}: ${message}`); };
  if (!review?.courseId || !Array.isArray(review.sourcesChecked) || !Array.isArray(review.missingEvidence)) fail('research record is incomplete');
  if (!['research-in-progress', 'framework-only', 'programme-reviewed'].includes(review.status)) fail('unknown evidence-review status');
  if (!review.attemptedAt || !review.sourcesChecked.length) fail('research needs an attempt date and a checked source');
  for (const source of review.sourcesChecked) {
    let url;
    try { url = new URL(source.url); } catch { fail('source URL is invalid'); }
    if (url.protocol !== 'https:' || !source.id || !source.name || !source.checkedAt || !source.scope || !source.claims?.length) fail('source needs its identity, check date, scope and supported claims');
  }
  if (Object.keys(review.fields || {}).some(field => protectedFields.has(field))) fail('review cannot replace a protected course identity or publication field');
  if (review.status !== 'programme-reviewed') {
    if (!review.evidenceScope || !review.missingEvidence.length || review.missingEvidence.some(gap => typeof gap !== 'string' || !gap.trim())) fail('incomplete research needs its scope and specific evidence gaps');
    return;
  }
  if (review.missingEvidence.length) fail('unresolved evidence cannot be marked programme-reviewed');
  if (review.sourcesChecked.some(source => !publishedSourceTypes.has(source.sourceType))) fail('programme sources need a supported published source type');
  if (!review.reviewedAt || !review.nextReviewAt || !review.evidenceScope || !review.institution?.name || !review.institution?.programmeSourceId) fail('review dates, scope and public-institution example are required');
  const sourceIds = new Set(review.sourcesChecked.map(source => source.id));
  if (sourceIds.size !== review.sourcesChecked.length || sourceIds.size < 2) fail('at least two distinct evidence sources are required');
  if (!sourceIds.has(review.institution.programmeSourceId)) fail('institution example has no programme source');
  if (!review.institution.publicStatusEvidence) fail('public-institution status needs evidence');
  for (const [field, minimum] of Object.entries(requiredText)) if (typeof review.fields?.[field] !== 'string' || review.fields[field].trim().length < minimum) fail(`${field} needs substantive reviewed text (${minimum} characters)`);
  for (const [field, minimum] of Object.entries(requiredLists)) {
    if (!Array.isArray(review.fields?.[field]) || review.fields[field].length < minimum || review.fields[field].some(value => typeof value !== 'string' || !value.trim())) fail(`${field} needs at least ${minimum} reviewed entries`);
  }
  for (const [stage, minimum] of Object.entries({ afterClass10: 2, class11And12Subjects: 1, afterClass12Routes: 1 })) {
    if (!Array.isArray(review.fields?.schoolPathway?.[stage]) || review.fields.schoolPathway[stage].length < minimum) fail(`schoolPathway.${stage} needs ${minimum} reviewed entries`);
  }
  const questions = review.fields?.faqs?.map(faq => faq.question) || [];
  if (questions.length !== 12 || new Set(questions).size !== 12 || review.fields.faqs.some(faq => !faq.question?.endsWith('?') || faq.answer?.length < 45)) fail('twelve distinct substantive course-specific FAQs are required');
  if (review.fields.counselorPrompts.some(prompt => prompt.length < 30 || !prompt.endsWith('?'))) fail('counselor prompts need substantive questions');
  for (const claim of ['qualification', 'curriculum', 'eligibility', 'duration', 'practicalTraining', 'entranceExams', 'institutionOffering', 'careerRoutes']) {
    const evidence = review.claimEvidence?.[claim];
    if (!Array.isArray(evidence) || !evidence.length || evidence.some(id => !sourceIds.has(id))) fail(`${claim} needs an explicit evidence-source mapping`);
  }
}

export function readCourseEvidenceReviews() {
  const reviews = [];
  for (const file of fs.readdirSync(directory).filter(name => name.endsWith('.json')).sort()) {
    const payload = JSON.parse(fs.readFileSync(new URL(file, directory), 'utf8'));
    if (payload.schemaVersion !== 1 || !Array.isArray(payload.reviews)) throw new Error(`Invalid course evidence file: ${file}`);
    for (const review of payload.reviews) {
      validateCourseEvidenceReview(review);
      if (reviews.some(item => item.courseId === review.courseId)) throw new Error(`Duplicate course evidence review: ${review.courseId}`);
      reviews.push(review);
    }
  }
  return reviews;
}

const reviews = readCourseEvidenceReviews();

export function applyCourseEvidenceReview(course) {
  const review = reviews.find(item => item.courseId === course.id);
  if (!review) return course;
  const evidenceReview = {
    status: review.status,
    attemptedAt: review.attemptedAt,
    missingEvidence: review.missingEvidence,
    sourcesChecked: review.sourcesChecked,
    claimEvidence: review.claimEvidence || {}
  };
  if (review.status !== 'programme-reviewed') return { ...course, evidenceReview };
  const sources = review.sourcesChecked.map(({ id, checkedAt, scope, ...source }) => ({ ...source, checkedAt, scope }));
  return {
    ...course,
    ...review.fields,
    courseSpecificity: 'programme-reviewed',
    programmeExampleLabel: review.exampleLabel || 'Public-institution programme example',
    evidenceScope: review.evidenceScope,
    programmeExample: review.institution,
    sources,
    primarySources: sources.map(source => source.url),
    lastVerifiedAt: review.reviewedAt,
    nextReviewAt: review.nextReviewAt,
    evidenceReview
  };
}
