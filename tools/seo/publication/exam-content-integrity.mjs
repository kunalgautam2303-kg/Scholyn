const MALFORMED_PATTERNS = [
  /\bthe the\b/i,
  /official authority for .+ is recorded as the official authority\/context for/i
];

export function examContentIntegrityErrors(entity, title = '') {
  const errors = [];
  const resolvedTitle = String(title || entity?.title || entity?.name || '').trim();
  errors.push(...validateExamFaqs(entity?.faqs || entity?.faq || []));
  errors.push(...validatePatternIntegrity(entity));
  const overview = clean(entity?.overview || entity?.summary || entity?.description);
  const core = flattenText([
    entity?.overview, entity?.eligibilityFramework, entity?.patternFramework,
    entity?.syllabusFramework, entity?.selectionProcess,
    entity?.admissionOrRecruitmentOutcomes, entity?.preparation, entity?.faqs
  ]).join(' ');
  if (MALFORMED_PATTERNS.some(pattern => pattern.test(core))) {
    errors.push('Exam content contains malformed or repetitive generated language');
  }
  return [...new Set(errors)];
}

export function validateExamFaqs(value) {
  const faqs = Array.isArray(value) ? value : value ? [value] : [];
  const errors = [];
  const seenQuestions = new Set();
  const seenAnswers = new Set();
  for (const [index, faq] of faqs.entries()) {
    if (!faq || typeof faq !== 'object') {
      errors.push('Exam FAQ ' + (index + 1) + ' has an invalid structure');
      continue;
    }
    const question = clean(faq.question || faq.title);
    const answer = clean(faq.answer || faq.response);
    if (!question || !question.endsWith('?')) errors.push('Exam FAQ ' + (index + 1) + ' must contain a complete question');
    if (!answer) errors.push('Exam FAQ ' + (index + 1) + ' is missing an answer');
    if (question) {
      const key = normalize(question);
      if (seenQuestions.has(key)) errors.push('Exam FAQ ' + (index + 1) + ' duplicates another question');
      seenQuestions.add(key);
    }
    if (answer) {
      const key = normalize(answer);
      if (seenAnswers.has(key)) errors.push('Exam FAQ ' + (index + 1) + ' duplicates another answer');
      seenAnswers.add(key);
      if (MALFORMED_PATTERNS.some(pattern => pattern.test(answer))) {
        errors.push('Exam FAQ ' + (index + 1) + ' contains malformed generated language');
      }
    }
  }
  return errors;
}

export function validatePatternIntegrity(entity) {
  const errors = [];
  const marking = clean(entity?.patternFramework?.markingNotes || entity?.examPattern);
  const stages = Array.isArray(entity?.patternFramework?.stages)
    ? entity.patternFramework.stages.map(clean).filter(Boolean)
    : [];
  if (marking && stages.some(stage => normalize(stage) === normalize(marking))) {
    errors.push('Exam pattern stages duplicate the marking/pattern narrative');
  }
  const patternFaq = (Array.isArray(entity?.faqs) ? entity.faqs : []).find(faq =>
    /exam pattern|test pattern|assessment pattern/i.test(String(faq?.question || ''))
  );
  const patternAnswer = clean(patternFaq?.answer);
  if (marking && patternAnswer) {
    const markingKey = normalize(marking);
    if (markingKey.length >= 40 && countNormalizedOccurrences(patternAnswer, marking) > 1) {
      errors.push('Exam pattern FAQ repeats the same pattern narrative');
    }
  }
  return errors;
}

export function examSemanticFingerprint(entity) {
  const overview = normalize(entity?.overview || entity?.summary || entity?.description || '');
  return overview.length >= 160 ? overview : '';
}

function clean(value) { return String(value ?? '').replace(/\s+/g, ' ').trim(); }
function normalize(value) { return clean(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function countNormalizedOccurrences(haystack, needle) {
  const h = normalize(haystack);
  const n = normalize(needle);
  if (!h || !n) return 0;
  const paddedHaystack = ' ' + h + ' ';
  const target = ' ' + n + ' ';
  let count = 0;
  let offset = 0;
  while ((offset = paddedHaystack.indexOf(target, offset)) !== -1) {
    count += 1;
    offset += target.length;
  }
  return count;
}
function flattenText(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.flatMap(flattenText);
  if (typeof value === 'object') return Object.values(value).flatMap(flattenText);
  return [String(value)];
}
