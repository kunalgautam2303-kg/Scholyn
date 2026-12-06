const VALID_TYPES = new Set(['career', 'course', 'exam']);

export function comparisonContentIntegrityErrors(entity) {
  const errors = [];
  const left = entity?.pair?.left;
  const right = entity?.pair?.right;
  const leftTitle = clean(left?.title);
  const rightTitle = clean(right?.title);

  if (!VALID_TYPES.has(entity?.comparisonType)) errors.push('comparisonType must be career, course or exam');
  if (!left?.slug || !right?.slug) errors.push('Comparison pair must define both source slugs');
  if (left?.slug && right?.slug && left.slug === right.slug) errors.push('Comparison cannot compare an entity with itself');
  if (!leftTitle || !rightTitle) errors.push('Comparison pair must define both source titles');

  const title = clean(entity?.title);
  if (leftTitle && !title.toLowerCase().includes(leftTitle.toLowerCase())) errors.push('Title does not name the left option');
  if (rightTitle && !title.toLowerCase().includes(rightTitle.toLowerCase())) errors.push('Title does not name the right option');
  if (!/\bvs\b/i.test(title)) errors.push('Comparison title must use explicit vs search intent');

  const verdict = clean(entity?.quickVerdict);
  if (leftTitle && !verdict.toLowerCase().includes(leftTitle.toLowerCase())) errors.push('Quick verdict must discuss the left option');
  if (rightTitle && !verdict.toLowerCase().includes(rightTitle.toLowerCase())) errors.push('Quick verdict must discuss the right option');

  const table = Array.isArray(entity?.comparisonTable) ? entity.comparisonTable : [];
  if (table.length < 8) errors.push('Comparison table must include at least 8 decision dimensions');
  const dimensions = new Set();
  let differingRows = 0;
  for (const row of table) {
    const dimension = clean(row?.dimension).toLowerCase();
    if (!dimension) errors.push('Comparison table row is missing a dimension');
    if (dimension && dimensions.has(dimension)) errors.push(`Duplicate comparison dimension: ${row.dimension}`);
    dimensions.add(dimension);
    const leftValue = clean(row?.[leftTitle]);
    const rightValue = clean(row?.[rightTitle]);
    if (!leftValue || !rightValue) errors.push(`Comparison dimension lacks both option values: ${row?.dimension || 'unknown'}`);
    if (leftValue && rightValue && normalize(leftValue) !== normalize(rightValue)) differingRows += 1;
    if (!clean(row?.whyItMatters)) errors.push(`Comparison dimension lacks decision context: ${row?.dimension || 'unknown'}`);
  }
  if (table.length && differingRows < 4) errors.push('Comparison table does not contain enough substantive side-by-side differences');

  const faqs = Array.isArray(entity?.faqs) ? entity.faqs : [];
  const seenQuestions = new Set();
  for (const faq of faqs) {
    const question = normalize(faq?.question);
    const answer = clean(faq?.answer);
    if (!question || !answer) errors.push('Comparison FAQ must contain a question and answer');
    if (question && seenQuestions.has(question)) errors.push('Comparison FAQs contain duplicate questions');
    seenQuestions.add(question);
    if (answer && answer.split(/\s+/).length < 20) errors.push('Comparison FAQ answer is too thin');
  }

  const coverage = entity?.sourceCoverage || {};
  if (leftTitle && !Array.isArray(coverage[leftTitle])) errors.push('Left option source coverage is missing');
  if (rightTitle && !Array.isArray(coverage[rightTitle])) errors.push('Right option source coverage is missing');

  return [...new Set(errors)];
}

export function comparisonSemanticFingerprint(entity) {
  const left = clean(entity?.pair?.left?.slug);
  const right = clean(entity?.pair?.right?.slug);
  if (!left || !right) return '';
  return [entity?.comparisonType || '', ...[left, right].sort()].join('|');
}

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalize(value) {
  return clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
