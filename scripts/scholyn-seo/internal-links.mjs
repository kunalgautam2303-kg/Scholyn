import { SEO_CONFIG } from './config.mjs';
import { publicPathFor, slugify } from './utils.mjs';

const EXPLICIT_FIELDS = [
  'relatedCareers', 'relatedExams', 'relatedCourses', 'relatedColleges',
  'relatedUniversities', 'relatedQuestions', 'entranceExams', 'examsAccepted',
  'participatingInstitutions', 'comparisons'
];

const STOP_WORDS = new Set([
  'about', 'after', 'also', 'and', 'are', 'best', 'career', 'course', 'exam',
  'for', 'from', 'guide', 'how', 'india', 'into', 'more', 'should', 'student',
  'students', 'that', 'the', 'their', 'this', 'through', 'what', 'when',
  'where', 'which', 'with'
]);

const INSTITUTION_TYPES = new Set(['universities', 'colleges']);

export function buildInternalLinkGraph(collections) {
  const records = Object.entries(collections).flatMap(([type, items]) =>
    items.map((entity) => ({
      type,
      entity,
      title: entity.title,
      slug: entity.slug,
      href: publicPathFor(SEO_CONFIG.collections[type].prefix, entity.slug),
      tokens: entityTokens(entity)
    }))
  );
  // Institution catalogues can contain tens of thousands of records. Automatic
  // all-to-all similarity links are both expensive and usually unhelpful (for
  // example, two colleges matching only because both contain "college" in the
  // title). Institution relationships are therefore created from explicit
  // course/exam/college fields, while automatic context remains available for
  // the smaller editorial collections.
  const automaticContextRecords = records.filter((record) => !INSTITUTION_TYPES.has(record.type));
  const lookup = buildLookup(records);
  const graph = new Map();

  for (const record of records) {
    const links = [];
    const seen = new Set([record.href]);

    for (const field of EXPLICIT_FIELDS) {
      for (const item of asArray(record.entity[field])) {
        const label = displayValue(item);
        const explicitHref = typeof item === 'object' ? item?.url : '';
        const match = explicitHref?.startsWith('/') ? lookup.get(explicitHref) : lookup.get(normalizeLookupKey(label));
        if (match && !seen.has(match.href)) {
          links.push({ label: match.title, href: match.href, relationship: field });
          seen.add(match.href);
        }
      }
    }

    const ranked = INSTITUTION_TYPES.has(record.type)
      ? []
      : automaticContextRecords
        .filter((candidate) => candidate.href !== record.href && !seen.has(candidate.href))
        .map((candidate) => ({ candidate, score: similarity(record, candidate) }))
        .filter(({ score }) => score > 0)
        .sort((a, b) => b.score - a.score || a.candidate.title.localeCompare(b.candidate.title));

    for (const { candidate } of ranked.slice(0, Math.max(0, 8 - links.length))) {
      links.push({ label: candidate.title, href: candidate.href, relationship: 'automatic-context' });
      seen.add(candidate.href);
    }

    graph.set(`${record.type}:${record.slug}`, links.slice(0, 8));
  }

  return graph;
}

export function applyInternalLinkGraph(collections, graph) {
  return Object.fromEntries(Object.entries(collections).map(([type, records]) => [
    type,
    records.map((entity) => ({
      ...entity,
      _relatedLinks: graph.get(`${type}:${entity.slug}`) || []
    }))
  ]));
}

function buildLookup(records) {
  const lookup = new Map();
  for (const record of records) {
    lookup.set(record.href, record);
    lookup.set(normalizeLookupKey(record.slug), record);
    lookup.set(normalizeLookupKey(record.title), record);
  }
  return lookup;
}

function similarity(first, second) {
  let score = first.type === second.type ? 1 : 0;
  for (const token of first.tokens) if (second.tokens.has(token)) score += 1;
  return score;
}

function entityTokens(entity) {
  const values = [
    entity.title, entity.domain, entity.category, entity.overview, entity.eligibility,
    ...EXPLICIT_FIELDS.flatMap((field) => asArray(entity[field]).map(displayValue))
  ];
  return new Set(values
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token)));
}

function normalizeLookupKey(value) {
  return slugify(String(value || ''));
}

function asArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function displayValue(value) {
  if (typeof value === 'string') return value;
  return value?.title || value?.name || value?.question || value?.courseName || '';
}
