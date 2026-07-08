import { SEO_CONFIG } from './config.mjs';
import { normalizeArray, pick, wordCount } from './utils.mjs';

const OFFICIAL_SOURCE_TYPES = new Set(['official', 'official-page', 'official-pdf', 'college-official', 'university-official', 'exam-authority', 'regulator']);
const FINAL_REVIEW_STATUSES = new Set(['approved', 'verified', 'published', 'final']);
const INDEX_FIRST_COLLECTIONS = new Set(SEO_CONFIG.qualityGate.indexFirstCollections || []);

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
  return extractSourceUrls(entity).length > 0;
}

export function hasOfficialSources(entity) {
  return extractSources(entity).some((source) => source.isOfficial && source.url);
}

export function extractSources(entity) {
  const rawSources = normalizeArray(entity.sources || entity.sourceUrl || entity.officialLinks || entity.officialSources || entity.references);
  const sources = rawSources.map(normalizeSource).filter((source) => source.url);

  for (const course of getCoursesOffered(entity)) {
    if (course.courseSourceUrl) sources.push(normalizeSource({ url: course.courseSourceUrl, sourceType: 'official', name: `${course.courseName || 'Course'} official course page` }));
    if (course.feeSourceUrl) sources.push(normalizeSource({ url: course.feeSourceUrl, sourceType: 'official', name: `${course.courseName || 'Course'} official fee page` }));
  }

  return sources;
}

export function extractSourceUrls(entity) {
  return extractSources(entity).map((source) => source.url).filter(Boolean);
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
    fees: ['feeRange', 'fee', 'annualFee', 'totalFee', 'courseFees'],
    careerOptions: ['careerOpportunities', 'roles'],
    topColleges: ['colleges', 'institutes'],
    collegesOffering: ['topColleges', 'colleges', 'institutes', 'universitiesOffering'],
    coursesOffered: ['courses', 'programmes', 'programs', 'courseList']
  };

  for (const alias of aliases[section] || []) {
    if (hasValue(entity?.[alias])) return entity[alias];
  }
  return null;
}

export function getCoursesOffered(entity) {
  const courses = normalizeArray(entity.coursesOffered || entity.courses || entity.programmes || entity.programs || entity.courseList);
  return courses
    .map((course) => {
      if (typeof course === 'string') return { courseName: course };
      return {
        courseName: course.courseName || course.name || course.title || course.programmeName || course.programName,
        level: course.level || course.degreeLevel,
        duration: course.duration,
        eligibility: course.eligibility,
        annualFee: course.annualFee || course.yearlyFee,
        totalFee: course.totalFee || course.fee || course.fees,
        feeCurrency: course.feeCurrency || 'INR',
        courseSourceUrl: course.courseSourceUrl || course.officialCourseUrl || course.sourceUrl || course.url,
        feeSourceUrl: course.feeSourceUrl || course.officialFeeUrl || course.feeUrl,
        lastVerifiedAt: course.lastVerifiedAt || entity.lastVerifiedAt,
        reviewStatus: course.reviewStatus || entity.reviewStatus
      };
    })
    .filter((course) => course.courseName);
}

export function hasOfficialCourseAndFeeSources(entity) {
  const courses = getCoursesOffered(entity);
  if (!courses.length) return { ok: false, errors: ['Missing coursesOffered list'] };

  const errors = [];
  for (const course of courses) {
    if (!validHttpUrl(course.courseSourceUrl)) errors.push(`Missing official course source URL for ${course.courseName}`);
    const feeIsKnown = hasValue(course.annualFee) || hasValue(course.totalFee);
    if (feeIsKnown && !validHttpUrl(course.feeSourceUrl)) errors.push(`Fee is present but official fee source URL is missing for ${course.courseName}`);
    if (!feeIsKnown && SEO_CONFIG.qualityGate.requireOfficialFeeSource) errors.push(`Missing official fee value for ${course.courseName}; use verified fee or publish '${SEO_CONFIG.qualityGate.allowUnverifiedFeesText}' only on non-indexed draft pages`);
    if (!course.lastVerifiedAt) errors.push(`Missing lastVerifiedAt for ${course.courseName}`);
    if (!FINAL_REVIEW_STATUSES.has(String(course.reviewStatus || '').toLowerCase())) errors.push(`Course not approved/verified: ${course.courseName}`);
  }

  return { ok: errors.length === 0, errors };
}

export function qualityReport(type, entity, collectionConfig) {
  const title = getEntityTitle(entity);
  const slug = getEntitySlug(entity);
  const contentWords = wordCount(collectText(entity));
  const missingSections = (collectionConfig.requiredSections || []).filter((section) => !sectionValue(entity, section));
  const sourceOk = hasSources(entity);
  const officialSourceOk = hasOfficialSources(entity);
  const reviewStatus = String(entity.reviewStatus || '').toLowerCase();
  const explicitlyDraft = entity.indexable === false || entity.noindex === true || reviewStatus === 'draft' || reviewStatus === 'needs-review';
  const approvedStatusOk = FINAL_REVIEW_STATUSES.has(reviewStatus);
  const minimumWords = Number(process.env.SCHOLYN_MIN_WORDS || collectionConfig.minWordCount || 80);
  const indexFirst = INDEX_FIRST_COLLECTIONS.has(type);

  const errors = [];
  const warnings = [];
  const addBlockingOrWarning = (message) => {
    if (indexFirst) warnings.push(message);
    else errors.push(message);
  };

  if (!title) errors.push('Missing title/name/question');
  if (!slug) errors.push('Missing slug/id');
  if (slug && slug.includes('?')) errors.push('Slug must not contain query parameters');
  if (SEO_CONFIG.qualityGate.enforceSources && !sourceOk) addBlockingOrWarning('Missing source URL');
  if (SEO_CONFIG.qualityGate.enforceSources && !officialSourceOk) addBlockingOrWarning('Missing official source URL');
  if (contentWords < minimumWords) addBlockingOrWarning(`Content is thin: ${contentWords} words; minimum is ${minimumWords}`);
  if (SEO_CONFIG.qualityGate.enforceSections && missingSections.length) addBlockingOrWarning(`Missing required sections: ${missingSections.join(', ')}`);
  if (SEO_CONFIG.qualityGate.requireApprovedStatus && !approvedStatusOk) addBlockingOrWarning('reviewStatus must be approved, verified, published, or final');
  if (SEO_CONFIG.qualityGate.requireLastVerifiedAt && !entity.lastVerifiedAt) addBlockingOrWarning('Missing lastVerifiedAt');
  if (explicitlyDraft) addBlockingOrWarning('Marked draft/noindex/needs-review');

  if (['colleges', 'universities'].includes(type)) {
    const courseGate = hasOfficialCourseAndFeeSources(entity);
    if (!courseGate.ok) {
      if (indexFirst) warnings.push(...courseGate.errors);
      else errors.push(...courseGate.errors);
    }
  }

  if (type === 'courses') {
    const feeValue = sectionValue(entity, 'fees');
    const feeSource = entity.feeSourceUrl || entity.officialFeeUrl || entity.officialLinks?.fees;
    if (SEO_CONFIG.qualityGate.requireOfficialFeeSource && hasValue(feeValue) && !validHttpUrl(feeSource)) errors.push('Course fee exists but official fee source URL is missing');
  }

  return { type, title, slug, contentWords, missingSections, sourceOk, officialSourceOk, approvedStatusOk, publishable: errors.length === 0, errors, warnings, indexFirst };
}

function normalizeSource(source) {
  if (typeof source === 'string') {
    return { url: validHttpUrl(source) ? source : '', name: source, sourceType: 'unknown', isOfficial: true };
  }
  const url = source?.url || source?.href || source?.sourceUrl || source?.officialUrl || '';
  const sourceType = String(source?.sourceType || source?.type || '').toLowerCase();
  return {
    url: validHttpUrl(url) ? url : '',
    name: source?.name || source?.title || url,
    sourceType,
    isOfficial: source?.isOfficial === true || OFFICIAL_SOURCE_TYPES.has(sourceType) || /official|admission|fee|course|prospectus/i.test(String(source?.name || source?.title || ''))
  };
}

function validHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || '').trim());
}

function hasValue(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasValue);
  if (typeof value === 'object') return Object.values(value).some(hasValue);
  return true;
}
