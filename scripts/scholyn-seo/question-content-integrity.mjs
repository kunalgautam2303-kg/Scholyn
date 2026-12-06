const MALFORMED = [
  /\bthe the\b/i,
  /\bcan can\b/i,
  /\bshould should\b/i,
  /\.\./
];

export function questionContentIntegrityErrors(entity) {
  const errors = [];
  const title = clean(entity?.title || entity?.question);
  const answer = clean(entity?.directAnswer || entity?.answer);
  const related = Array.isArray(entity?.relatedQuestions) ? entity.relatedQuestions.map(clean).filter(Boolean) : [];

  if (!title.endsWith('?')) errors.push('Question title must end with a question mark');
  if (related.some((item) => normalize(item) === normalize(title))) errors.push('Question cannot list itself as a related question');
  if (new Set(related.map(normalize)).size !== related.length) errors.push('relatedQuestions contains duplicates');

  const combined = flattenText([
    entity?.directAnswer, entity?.appliesTo, entity?.steps, entity?.exceptions,
    entity?.indiaContext, entity?.examples, entity?.mistakes
  ]).join(' ');
  if (MALFORMED.some((pattern) => pattern.test(combined))) errors.push('Question content contains malformed generated language');

  return [...new Set(errors)];
}

export function questionSemanticFingerprint(entity) {
  return normalize(entity?.directAnswer || entity?.answer || '');
}

function clean(value) { return String(value ?? '').replace(/\s+/g, ' ').trim(); }
function normalize(value) { return clean(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); }
function flattenText(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.flatMap(flattenText);
  if (typeof value === 'object') return Object.values(value).flatMap(flattenText);
  return [String(value)];
}
