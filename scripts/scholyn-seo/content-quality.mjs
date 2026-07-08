import { normalizeArray, pick, wordCount } from './utils.mjs';

export function getEntityTitle(entity) {
  return String(pick(entity, ['title', 'name', 'career', 'examName', 'collegeName', 'universityName', 'courseName', 'question'], '')).trim();
}

export function getEntitySlug(entity) {
  return String(pick(entity, ['slug', 'id', 'urlSlug', 'handle'], getEntityTitle(entity))).trim();
}

export function getMetaDescription(entity) {
  const raw = pick(entity, ['metaDescription', 'description', 'summary', 'overview', 'directAnswer', 'answer'], '');
  const text = String(raw).replace(/\s+/g, ' ').trim();
  if (text.length <= 160) return text;
  return `${text.slice(0, 157).replace(/\s+\S*$/, '')}...`;
}

export function collectText(entity) {
  return Object.entries(entity || {})
    .filter(([key]) => !['slug', 'id', 'sourceUrl', 'canonicalUrl'].includes(key))
    .map(([, value]) => (typeof value === 'string' ? value : JSON.stringify(value)))
    .join(' ');
}

export function hasSources(entity) {
  const sources = normalizeArray(entity.sources || entity.sourceUrl || entity.officialLinks || entity.officialSources);
  return sources.some((source) => {
    if (typeof source === 'string') return /^https?:\/\//i.test(source);
    return /^https?:\/\//i.test(String(source?.url || source?.href || ''));
  });
}

export function sectionValue(entity, section) {
  const direct = entity?.[section];
  if (hasValue(direct)) return direct;

  const aliases = {
    overview: ['summary', 'description', 'intro', 'domainDescription'],
    subjects: ['coreSubjects', 'stream', 'eligibility'],
    pathway: ['educationPath', 'admissionProcess'],
    degrees: ['education', 'educationOptions', 'qualification'],
    entranceExams: ['exams', 'exam', 'acceptedExams'],
    examsAccepted: ['acceptedExams', 'entranceExams'],
    employers: ['recruiters', 'careerOpportunities'],
    specializations: ['careerOpportunities', 'roles'],
    alternatives: ['relatedCareers', 'pros'],
    futureScope: ['scope', 'growth', 'careerScope'],
    aiImpact: ['ai', 'impactOfAI'],
    faqs: ['faq', 'questions', 'relatedQuestions'],
    sources: ['sourceUrl', 'officialSources', 'references', 'officialLinks'],
    officialLinks: ['officialWebsite', 'website', 'sourceUrl', 'sources'],
    directAnswer: ['answer', 'shortAnswer', 'summary'],
    relatedLinks: ['relatedCareers', 'relatedExams', 'relatedCourses', 'relatedColleges', 'relatedUniversities'],
    indiaContext: ['indiaSpecificContext', 'indianContext'],
    fees: ['feeRange'],
    careerOptions: ['careerOpportunities', 'roles'],
    topColleges: ['colleges', 'institutes']
  };

  for (const alias of aliases[section] || []) {
    if (hasValue(entity?.[alias])) return entity[alias];
  }
  return null;
}

export function qualityReport(type, entity, collectionConfig) {
  const title = getEntityTitle(entity);
  const slug = getEntitySlug(entity);
  const contentWords = wordCount(collectText(entity));
  const missingSections = (collectionConfig.requiredSections || []).filter((section) => !sectionValue(entity, section));
  const sourceOk = hasSources(entity);
  const explicitlyDraft = entity.indexable === false || entity.noindex === true || entity.reviewStatus === 'draft' || entity.reviewStatus === 'needs-review';
  const strictSources = process.env.SCHOLYN_STRICT_SOURCES === '1';
  const strictSections = process.env.SCHOLYN_STRICT_SECTIONS === '1';
  const minimumWords = Number(process.env.SCHOLYN_MIN_WORDS || collectionConfig.minWordCount || 80);

  const errors = [];
  if (!title) errors.push('Missing title/name/question');
  if (!slug) errors.push('Missing slug/id');
  if (slug && slug.includes('?')) errors.push('Slug must not contain query parameters');
  if (strictSources && !sourceOk) errors.push('Missing verified source URL');
  if (contentWords < minimumWords) errors.push(`Content is thin: ${contentWords} words; minimum is ${minimumWords}`);
  if (strictSections && missingSections.length) errors.push(`Missing required sections: ${missingSections.join(', ')}`);
  if (explicitlyDraft) errors.push('Marked draft/noindex/needs-review');

  return { type, title, slug, contentWords, missingSections, sourceOk, publishable: errors.length === 0, errors };
}

function hasValue(value) {
  if (value === undefined || value === null) return false;
  return String(JSON.stringify(value)).replace(/[\[\]{}"',:]/g, '').trim().length > 0;
}
