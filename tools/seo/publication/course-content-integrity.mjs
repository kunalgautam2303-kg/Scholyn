const GENERIC_OVERVIEW_PATTERNS = [
  /is a course pathway students can explore through eligibility, subjects, entrance exams, colleges and career options/i,
  /offers students a range of opportunities with the right skills, college and preparation/i,
  /students should compare eligibility, duration, fees, colleges and careers before choosing this course/i
];

const GENERIC_FAQ_ANSWER_PATTERNS = [
  /students should compare eligibility, duration, fees, colleges and careers before choosing/i,
  /check the latest college website for eligibility, fees and admission details before applying/i
];

const MALFORMED_COPY_PATTERNS = [
  /\bcourse course\b/i,
  /\bprogramme programme\b/i,
  /\bthe the\b/i,
  /\bis a (?:undergraduate|postgraduate) examination, admission, recruitment or professional-qualification route\b/i
];

export function courseContentIntegrityErrors(entity, title = '') {
  const errors = [];
  const resolvedTitle = String(title || entity?.title || entity?.name || '').trim();
  const overview = String(entity?.overview || entity?.summary || entity?.description || '').replace(/\s+/g, ' ').trim();

  if (GENERIC_OVERVIEW_PATTERNS.some((pattern) => pattern.test(overview))) {
    errors.push('Course overview uses generic template copy instead of course-specific guidance');
  }

  for (const pattern of MALFORMED_COPY_PATTERNS) {
    if (pattern.test(courseCoreText(entity))) {
      errors.push('Course content contains malformed or contaminated generated language');
      break;
    }
  }

  if (resolvedTitle && overview) {
    const exactTitlePattern = new RegExp(escapeRegExp(resolvedTitle), 'ig');
    const occurrences = (overview.match(exactTitlePattern) || []).length;
    if (occurrences > 3) errors.push('Course overview repeats the course title excessively');
  }

  errors.push(...validateCourseFaqs(entity?.faqs || entity?.faq || entity?.relatedQuestions));
  return [...new Set(errors)];
}

export function validateCourseFaqs(value) {
  const faqs = Array.isArray(value) ? value : value ? [value] : [];
  const errors = [];
  const seenQuestions = new Set();
  const seenAnswers = new Set();

  for (const [index, faq] of faqs.entries()) {
    if (!faq || typeof faq !== 'object') {
      errors.push('Course FAQ ' + (index + 1) + ' has an invalid structure');
      continue;
    }

    const question = String(faq.question || faq.title || '').replace(/\s+/g, ' ').trim();
    const answer = String(faq.answer || faq.response || '').replace(/\s+/g, ' ').trim();

    if (!question || !question.endsWith('?')) errors.push('Course FAQ ' + (index + 1) + ' must contain a complete question');
    if (!answer) errors.push('Course FAQ ' + (index + 1) + ' is missing an answer');

    if (question) {
      const key = normalizeText(question);
      if (seenQuestions.has(key)) errors.push('Course FAQ ' + (index + 1) + ' duplicates another question');
      seenQuestions.add(key);
    }

    if (answer) {
      const key = normalizeText(answer);
      if (seenAnswers.has(key)) errors.push('Course FAQ ' + (index + 1) + ' duplicates another answer');
      seenAnswers.add(key);
      if (GENERIC_FAQ_ANSWER_PATTERNS.some((pattern) => pattern.test(answer))) {
        errors.push('Course FAQ ' + (index + 1) + ' uses generic template copy');
      }
      if (MALFORMED_COPY_PATTERNS.some((pattern) => pattern.test(answer))) {
        errors.push('Course FAQ ' + (index + 1) + ' contains malformed generated language');
      }
    }
  }

  return errors;
}

export function courseSemanticFingerprint(entity) {
  const overview = normalizeText(entity?.overview || entity?.summary || entity?.description || '');
  return overview.length >= 160 ? overview : '';
}

function courseCoreText(entity) {
  return [
    entity?.overview,
    entity?.eligibility,
    entity?.duration,
    entity?.subjects,
    entity?.admissionProcess,
    entity?.entranceExams,
    entity?.collegesOffering,
    entity?.careerOptions,
    entity?.futureScope,
    entity?.regulation,
    entity?.faqs
  ].flatMap(flattenText).join(' ');
}

function flattenText(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.flatMap(flattenText);
  if (typeof value === 'object') return Object.values(value).flatMap(flattenText);
  return [String(value)];
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value) {
  return String(value || '').replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
}
