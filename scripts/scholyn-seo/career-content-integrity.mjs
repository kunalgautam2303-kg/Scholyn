const ROLE_WORDS = new Set([
  'analyst',
  'architect',
  'consultant',
  'designer',
  'developer',
  'director',
  'educator',
  'engineer',
  'executive',
  'expert',
  'instructor',
  'lecturer',
  'manager',
  'officer',
  'professional',
  'professor',
  'scientist',
  'specialist',
  'teacher',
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
  /is a career pathway students can explore through eligibility, subjects, skills, courses, exams and future scope/i,
  /offers opportunities across industries for students with the right skills, qualifications and experience/i,
  /professionals in this field use technical knowledge, communication and problem solving to build successful careers/i
];

const GENERIC_FAQ_ANSWER_PATTERNS = [
  /is a career pathway students can explore through eligibility, subjects, skills, courses, exams and future scope/i,
  /students should compare their subjects, interests, skill fit, entrance exam options and long-term work environment/i
];

const CONTAMINATED_FAQ_PATTERNS = [
  /^\s*\d+\.\s+(save primary evidence|cross-check changeable claims|keep proof before acting)/im,
  /download the current prospectus, information bulletin, fee notice, accreditation entry or outcome disclosure/i,
  /never pay through an unofficial link, and never interpret publication on scholyn as a guarantee/i
];

const ROLE_FAMILY_RULES = [
  {
    name: 'teaching or education',
    title: /\b(teacher|educator|lecturer|professor|instructor)\b/i,
    evidence: /\b(teach\w*|classroom\w*|student\w*|pedagog\w*|lesson\w*|curriculum|school\w*|college\w*|universit\w*|instruction\w*|assessment\w*)\b/i
  }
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

  errors.push(...roleFamilyErrors(resolvedTitle, coreText));

  const faqErrors = validateCareerFaqs(entity?.faqs || entity?.faq || entity?.relatedQuestions);
  errors.push(...faqErrors);
  errors.push(...validateCareerSearchSnippet(entity, resolvedTitle));

  return [...new Set(errors)];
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
  const seenQuestions = new Set();
  const seenAnswers = new Set();

  for (const [index, faq] of faqs.entries()) {
    if (typeof faq === 'string') {
      const text = faq.trim();
      if (!text.endsWith('?')) errors.push(`Career FAQ ${index + 1} is not a question`);
      if (containsContaminatedFaqText(text)) errors.push(`Career FAQ ${index + 1} contains unrelated guidance text`);
      if (containsGenericFaqAnswer(text)) errors.push(`Career FAQ ${index + 1} uses generic template copy`);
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
    if (question) {
      const questionKey = normalizeText(question);
      if (seenQuestions.has(questionKey)) errors.push(`Career FAQ ${index + 1} duplicates another question`);
      seenQuestions.add(questionKey);
    }
    if (answer) {
      const answerKey = normalizeText(answer);
      if (seenAnswers.has(answerKey)) errors.push(`Career FAQ ${index + 1} duplicates another answer`);
      seenAnswers.add(answerKey);
    }
    if (containsContaminatedFaqText(answer)) errors.push(`Career FAQ ${index + 1} contains unrelated numbered guidance`);
    if (containsGenericFaqAnswer(answer)) errors.push(`Career FAQ ${index + 1} uses generic template copy`);
  }

  return errors;
}

export function validateCareerSearchSnippet(entity, title = '') {
  const errors = [];
  const resolvedTitle = String(title || entity?.title || entity?.name || '').trim();
  const meta = String(entity?.metaDescription || '').replace(/\s+/g, ' ').trim();

  if (!meta) return errors;
  if (meta.length < 90 || meta.length > 165) {
    errors.push(`Career meta description should be 90-165 characters; found ${meta.length}`);
  }

  const titleKey = normalizeText(resolvedTitle);
  const metaKey = normalizeText(meta);
  if (titleKey && metaKey.startsWith(`${titleKey} ${titleKey}`)) {
    errors.push('Career meta description repeats the career title at the start');
  }

  const exactTitlePattern = resolvedTitle
    ? new RegExp(escapeRegExp(resolvedTitle), 'ig')
    : null;
  const occurrences = exactTitlePattern ? (meta.match(exactTitlePattern) || []).length : 0;
  if (occurrences > 2) errors.push('Career meta description repeats the career title excessively');

  return errors;
}

export function careerSemanticFingerprint(entity) {
  const overview = normalizeText(entity?.overview || entity?.summary || entity?.description || '');
  return overview.length >= 160 ? overview : '';
}

function hasGenericOverview(entity) {
  const overview = String(entity?.overview || entity?.summary || entity?.description || '');
  return GENERIC_OVERVIEW_PATTERNS.some((pattern) => pattern.test(overview));
}

function containsContaminatedFaqText(value) {
  return CONTAMINATED_FAQ_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}

function containsGenericFaqAnswer(value) {
  return GENERIC_FAQ_ANSWER_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}

function roleFamilyErrors(title, coreText) {
  const errors = [];
  for (const rule of ROLE_FAMILY_RULES) {
    if (!rule.title.test(title)) continue;
    if (!rule.evidence.test(coreText)) {
      errors.push(`Career content does not demonstrate the ${rule.name} role family required by the title`);
    }
  }
  return errors;
}

function coreCareerText(entity, title) {
  const values = CORE_FIELDS.flatMap((field) => flattenText(entity?.[field]));
  const exactTitlePattern = new RegExp(`\\b${escapeRegExp(title)}\\b`, 'ig');
  const withoutExactTitle = values.join(' ').replace(exactTitlePattern, ' ');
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
