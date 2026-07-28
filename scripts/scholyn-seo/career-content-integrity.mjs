const ROLE_WORDS = new Set([
  'analyst',
  'architect',
  'consultant',
  'designer',
  'developer',
  'director',
  'engineer',
  'executive',
  'expert',
  'manager',
  'officer',
  'professional',
  'scientist',
  'specialist',
  'technician'
]);

const TITLE_STOP_WORDS = new Set([
  'and',
  'for',
  'in',
  'of',
  'the',
  'to',
  'with'
]);

const CORE_FIELDS = [
  'overview',
  'summary',
  'description',
  'eligibility',
  'subjects',
  'pathway',
  'degrees',
  'entranceExams',
  'skills',
  'salary',
  'workEnvironment',
  'specializations',
  'employers',
  'futureScope',
  'aiImpact',
  'alternatives',
  'relatedCareers'
];

const GENERIC_OVERVIEW_PATTERNS = [
  /is a professional engineering career focused on innovation, technology, design, development and problem solving/i,
  /is a career pathway students can explore through eligibility, subjects, skills, courses, exams and future scope/i
];

const CONTAMINATED_FAQ_PATTERNS = [
  /^\s*\d+\.\s+(save primary evidence|cross-check changeable claims|keep proof before acting)/im,
  /download the current prospectus, information bulletin, fee notice, accreditation entry or outcome disclosure/i,
  /never pay through an unofficial link, and never interpret publication on scholyn as a guarantee/i
];

export function careerContentIntegrityErrors(entity, title = '') {
  const errors = [];
  const resolvedTitle = String(title || entity?.title || entity?.name || '').trim();
  const coreText = coreCareerText(entity, resolvedTitle);

  if (hasGenericOverview(entity)) {
    errors.push('Career overview uses a generic template instead of role-specific content');
  }

  const missingTitleConcepts = missingDistinctiveTitleConcepts(resolvedTitle, coreText);
  if (missingTitleConcepts.length) {
    errors.push(`Career content does not substantively cover title concepts: ${missingTitleConcepts.join(', ')}`);
  }

  const faqErrors = validateCareerFaqs(entity?.faqs || entity?.faq || entity?.relatedQuestions);
  errors.push(...faqErrors);

  return errors;
}

export function missingDistinctiveTitleConcepts(title, coreText) {
  const concepts = distinctiveTitleConcepts(title);
  if (!concepts.length) return [];

  const normalizedCore = normalizeText(coreText);
  const covered = concepts.filter((concept) => conceptAppears(concept, normalizedCore));
  const minimumCoverage = Math.max(1, Math.ceil(concepts.length / 2));
  if (covered.length >= minimumCoverage) return [];

  return concepts.filter((concept) => !covered.includes(concept));
}

export function validateCareerFaqs(value) {
  const faqs = Array.isArray(value) ? value : value ? [value] : [];
  const errors = [];

  for (const [index, faq] of faqs.entries()) {
    if (typeof faq === 'string') {
      const text = faq.trim();
      if (!text.endsWith('?')) errors.push(`Career FAQ ${index + 1} is not a question`);
      if (containsContaminatedFaqText(text)) errors.push(`Career FAQ ${index + 1} contains unrelated guidance text`);
      continue;
    }

    if (!faq || typeof faq !== 'object') {
      errors.push(`Career FAQ ${index + 1} has an invalid structure`);
      continue;
    }

    const question = String(faq.question || faq.title || '').trim();
    const answer = String(faq.answer || faq.response || '').trim();

    if (!question || !question.endsWith('?')) errors.push(`Career FAQ ${index + 1} must contain a complete question`);
    if (!answer) errors.push(`Career FAQ ${index + 1} is missing an answer`);
    if (containsContaminatedFaqText(answer)) errors.push(`Career FAQ ${index + 1} contains unrelated numbered guidance`);
  }

  return errors;
}

function hasGenericOverview(entity) {
  const overview = String(entity?.overview || entity?.summary || entity?.description || '');
  return GENERIC_OVERVIEW_PATTERNS.some((pattern) => pattern.test(overview));
}

function containsContaminatedFaqText(value) {
  return CONTAMINATED_FAQ_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}

function coreCareerText(entity, title) {
  const values = CORE_FIELDS.flatMap((field) => flattenText(entity?.[field]));
  const withoutExactTitle = values.join(' ').replace(new RegExp(escapeRegExp(title), 'ig'), ' ');
  return withoutExactTitle;
}

function flattenText(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.flatMap(flattenText);
  if (typeof value === 'object') return Object.values(value).flatMap(flattenText);
  return [String(value)];
}

function distinctiveTitleConcepts(title) {
  return [...new Set(normalizeText(title).split(' ').filter((token) => {
    if (token.length < 3) return false;
    if (ROLE_WORDS.has(token)) return false;
    if (TITLE_STOP_WORDS.has(token)) return false;
    return true;
  }))];
}

function conceptAppears(concept, normalizedText) {
  const tokens = new Set(normalizedText.split(' ').filter(Boolean));
  if (tokens.has(concept)) return true;

  const stem = concept.length >= 7 ? concept.slice(0, 6) : concept;
  return [...tokens].some((token) => token.startsWith(stem) || concept.startsWith(token.slice(0, Math.min(token.length, 6))));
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
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
