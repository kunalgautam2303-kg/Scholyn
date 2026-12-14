import { SEO_CONFIG } from './config.mjs';
import { normalizeArray, pick, wordCount } from './utils.mjs';

const OFFICIAL_SOURCE_TYPES = new Set(['official', 'official-page', 'official-pdf', 'college-official', 'university-official', 'exam-authority', 'regulator']);
const FINAL_REVIEW_STATUSES = new Set(['approved', 'verified', 'published', 'final']);
const VERIFIED_INSTITUTION_REVIEW_STATUSES = new Set(['official-source-enriched']);
const BLOCKED_REVIEW_STATUSES = new Set(['draft', 'needs-review', 'needs-official-fee-verification', 'source-limited', 'retired']);
const VERIFIED_INSTITUTION_REQUIRED_SECTIONS = [
  'coursesOffered',
  'officialLinks'
];
const INCOMPLETE_COPY = /(?:will be added soon|pending (?:official|source|review)|official-source review pending|not verified(?: from official source)?(?: yet)?|not available(?: yet)?|details? (?:is|are) pending|require(?:s|d)? (?:a |an )?(?:current )?(?:official|institution-owned)|after (?:a |the )?(?:current )?(?:official|institution-owned).*(?:review|verified)|will appear here after)/i;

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
  const rawSources = [
    ...normalizeArray(entity.sources),
    ...normalizeArray(entity.officialLinks),
    ...normalizeArray(entity.officialSources),
    ...normalizeArray(entity.references)
  ];
  if (entity.sourceUrl) rawSources.push({ url: entity.sourceUrl, sourceType: entity.sourceType || entity.sourceCategory, name: entity.sourceName || entity.sourceCategory || entity.sourceUrl });
  if (entity.officialWebsite) rawSources.push({ url: entity.officialWebsite, sourceType: 'official-page', name: 'Official website' });
  if (entity.admissionsWebsite) rawSources.push({ url: entity.admissionsWebsite, sourceType: 'official-page', name: 'Official admissions website' });
  if (entity.feeSource) rawSources.push({ url: entity.feeSource, sourceType: 'official-page', name: 'Official fee source' });
  if (entity.admissionProfile?.feeStructure?.sourceUrl) rawSources.push({ url: entity.admissionProfile.feeStructure.sourceUrl, sourceType: 'official-page', name: 'Official fee structure' });
  const sources = rawSources.map(normalizeSource).filter((source) => source.url);

  for (const course of getCoursesOffered(entity)) {
    if (course.courseSourceUrl) sources.push(normalizeSource({ url: course.courseSourceUrl, sourceType: 'official', name: `${course.courseName || 'Course'} official course page` }));
    if (course.feeSourceUrl) sources.push(normalizeSource({ url: course.feeSourceUrl, sourceType: 'official', name: `${course.courseName || 'Course'} official fee page` }));
  }

  return [...new Map(sources.map((source) => [source.url, source])).values()];
}

export function extractSourceUrls(entity) {
  return extractSources(entity).map((source) => source.url).filter(Boolean);
}

export function sectionValue(entity, section) {
  const direct = entity?.[section];
  if (hasValue(direct)) return direct;

  if (section === 'fees') {
    const feeStructure = entity?.admissionProfile?.feeStructure || entity?.feeStructure;
    if (hasVerifiedFeeValue(feeStructure)) return feeStructure;
    const courseFees = getCoursesOffered(entity).filter((course) => hasValue(course.annualFee) || hasValue(course.totalFee));
    if (courseFees.length) return courseFees;
  }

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
    coursesOffered: ['courses', 'programmes', 'programs', 'courseList'],
    placements: ['placement', 'placementInformation']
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
    .filter((course) => course.courseName && !INCOMPLETE_COPY.test(String(course.courseName)));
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

export function hasVerifiedInstitutionPublicationEvidence(entity) {
  const courses = getCoursesOffered(entity);
  const errors = [];
  const reviewStatus = String(entity.reviewStatus || '').toLowerCase();
  const sharedFeeSource = entity.feeSource || entity.admissionProfile?.feeStructure?.sourceUrl;

  if (entity.officialWebsiteVerificationStatus !== 'verified') errors.push('Official institution website is not verified');
  if (!VERIFIED_INSTITUTION_REVIEW_STATUSES.has(reviewStatus)) errors.push('Institution profile is not marked official-source-enriched');
  if (!courses.length) errors.push('Missing coursesOffered list');

  const hasProgrammeSource = courses.some((course) => validHttpUrl(course.courseSourceUrl))
    || extractSources(entity).some((source) => source.isOfficial
      && validHttpUrl(source.url)
      && /course|programme|program|academic|curriculum|prospectus|department/i.test(String(source.name || '')));
  if (!hasProgrammeSource) errors.push('Missing official programme/course source URL');

  for (const course of courses) {
    const feeIsKnown = hasValue(course.annualFee) || hasValue(course.totalFee);
    if (feeIsKnown && !validHttpUrl(course.feeSourceUrl) && !validHttpUrl(sharedFeeSource)) {
      errors.push(`Fee is present but official fee source URL is missing for ${course.courseName}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function qualityReport(type, entity, collectionConfig) {
  const title = getEntityTitle(entity);
  const slug = getEntitySlug(entity);
  const contentWords = wordCount(collectText(entity));
  if (['colleges', 'universities'].includes(type)) {
    const errors = [];
    if (!title) errors.push('Missing title/name');
    if (!slug) errors.push('Missing slug/id');
    if (slug && slug.includes('?')) errors.push('Slug must not contain query parameters');
    if (entity?.supersededBy || String(entity?.reviewStatus || '').toLowerCase() === 'superseded') {
      errors.push('Superseded institution record');
    }
    return {
      type,
      title,
      slug,
      contentWords,
      missingSections: [],
      sourceOk: hasSources(entity),
      officialSourceOk: hasOfficialSources(entity),
      typedOfficialSourceOk: hasOfficialSources(entity),
      approvedStatusOk: errors.length === 0,
      publishable: errors.length === 0,
      errors,
      warnings: []
    };
  }
  const verifiedInstitutionProfile = isVerifiedInstitutionProfile(type, entity);
  const requiredSections = verifiedInstitutionProfile
    ? VERIFIED_INSTITUTION_REQUIRED_SECTIONS
    : (collectionConfig.requiredSections || []);
  const missingSections = requiredSections.filter((section) => !hasSubstantiveSection(entity, section));
  const sourceOk = hasSources(entity);
  const officialSourceOk = hasOfficialSources(entity);
  const reviewStatus = String(entity.reviewStatus || '').toLowerCase();
  const explicitlyDraft = entity.indexable === false || entity.noindex === true || BLOCKED_REVIEW_STATUSES.has(reviewStatus);
  const approvedStatusOk = verifiedInstitutionProfile || FINAL_REVIEW_STATUSES.has(reviewStatus);
  const minimumWords = verifiedInstitutionProfile ? 0 : Number(process.env.SCHOLYN_MIN_WORDS || collectionConfig.minWordCount || 80);
  const sources = extractSources(entity);
  const typedOfficialSourceOk = sources.some((source) => source.isOfficial && OFFICIAL_SOURCE_TYPES.has(source.sourceType));

  const errors = [];
  const warnings = [];

  if (!title) errors.push('Missing title/name/question');
  if (!slug) errors.push('Missing slug/id');
  if (slug && slug.includes('?')) errors.push('Slug must not contain query parameters');
  if (SEO_CONFIG.qualityGate.enforceSources && !sourceOk) errors.push('Missing source URL');
  if (SEO_CONFIG.qualityGate.enforceSources && !officialSourceOk) errors.push('Missing official source URL');
  if (SEO_CONFIG.qualityGate.enforceSources && !typedOfficialSourceOk) errors.push('Official sources must include an allowed sourceType');
  if (minimumWords && contentWords < minimumWords) errors.push(`Content is thin: ${contentWords} words; minimum is ${minimumWords}`);
  if (SEO_CONFIG.qualityGate.enforceSections && missingSections.length) errors.push(`Missing required sections: ${missingSections.join(', ')}`);
  if (SEO_CONFIG.qualityGate.requireApprovedStatus && !approvedStatusOk) errors.push('reviewStatus must be approved, verified, published, final, or official-source-enriched for verified institution profiles');
  if (SEO_CONFIG.qualityGate.requireLastVerifiedAt && !entity.lastVerifiedAt) errors.push('Missing lastVerifiedAt');
  if (!entity.nextReviewAt) errors.push('Missing nextReviewAt');
  if (entity.lastVerifiedAt && !validIsoDate(entity.lastVerifiedAt)) errors.push('lastVerifiedAt must use YYYY-MM-DD');
  if (entity.nextReviewAt && !validIsoDate(entity.nextReviewAt)) errors.push('nextReviewAt must use YYYY-MM-DD');
  if (validIsoDate(entity.nextReviewAt) && entity.nextReviewAt < today()) errors.push(`Freshness review is overdue since ${entity.nextReviewAt}`);
  if (validIsoDate(entity.nextReviewAt) && daysUntil(entity.nextReviewAt) <= 14) warnings.push(`Freshness review is due within 14 days on ${entity.nextReviewAt}`);
  if (explicitlyDraft) errors.push('Marked draft/noindex/blocked review status');

  if (['colleges', 'universities'].includes(type)) {
    const courseGate = verifiedInstitutionProfile
      ? hasVerifiedInstitutionPublicationEvidence(entity)
      : hasOfficialCourseAndFeeSources(entity);
    if (!courseGate.ok) errors.push(...courseGate.errors);
  }

  if (type === 'courses') {
    const feeValue = sectionValue(entity, 'fees');
    const feeSource = entity.feeSourceUrl || entity.officialFeeUrl || entity.officialLinks?.fees;
    if (SEO_CONFIG.qualityGate.requireOfficialFeeSource && hasValue(feeValue) && !validHttpUrl(feeSource)) errors.push('Course fee exists but official fee source URL is missing');
  }

  if (type === 'questions') {
    const directAnswerWords = wordCount(sectionValue(entity, 'directAnswer') || '');
    const relatedCount = normalizeArray(entity.relatedQuestions).filter(Boolean).length;
    const minDirect = SEO_CONFIG.qualityGate.questionDirectAnswerMinWords;
    const maxDirect = SEO_CONFIG.qualityGate.questionDirectAnswerMaxWords;
    if (directAnswerWords < minDirect || directAnswerWords > maxDirect) errors.push(`Direct answer must be ${minDirect}-${maxDirect} words; found ${directAnswerWords}`);
    if (relatedCount < SEO_CONFIG.qualityGate.questionRelatedMin || relatedCount > SEO_CONFIG.qualityGate.questionRelatedMax) {
      errors.push(`relatedQuestions must contain ${SEO_CONFIG.qualityGate.questionRelatedMin}-${SEO_CONFIG.qualityGate.questionRelatedMax} items; found ${relatedCount}`);
    }
  }

  return { type, title, slug, contentWords, missingSections, sourceOk, officialSourceOk, typedOfficialSourceOk, approvedStatusOk, publishable: errors.length === 0, errors: [...new Set(errors)], warnings };
}

function isVerifiedInstitutionProfile(type, entity) {
  return ['colleges', 'universities'].includes(type)
    && entity?.officialWebsiteVerificationStatus === 'verified'
    && VERIFIED_INSTITUTION_REVIEW_STATUSES.has(String(entity?.reviewStatus || '').toLowerCase());
}

function hasSubstantiveSection(entity, section) {
  const value = sectionValue(entity, section);
  if (!hasValue(value)) return false;
  if (section === 'fees') return hasVerifiedFeeValue(value);
  if (section === 'officialLinks') return extractSources(entity).some((source) => source.isOfficial && source.url);
  if (section === 'coursesOffered') return getCoursesOffered(entity).length > 0;
  if (['overview', 'location'].includes(section)) return true;
  return !isPlaceholderOnly(value);
}

function hasVerifiedFeeValue(value) {
  if (!hasValue(value)) return false;
  if (Array.isArray(value)) return value.some(hasVerifiedFeeValue);
  if (typeof value === 'object') {
    if (hasValue(value.amount) && !INCOMPLETE_COPY.test(String(value.amount))) return true;
    if (hasValue(value.annualFee) && !INCOMPLETE_COPY.test(String(value.annualFee))) return true;
    if (hasValue(value.totalFee) && !INCOMPLETE_COPY.test(String(value.totalFee))) return true;
    if (Array.isArray(value.items) && value.items.some(hasVerifiedFeeValue)) return true;
    return Object.entries(value)
      .filter(([key]) => !/source|url|title|note/i.test(key))
      .some(([, item]) => hasVerifiedFeeValue(item));
  }
  const text = String(value).trim();
  return Boolean(text) && !validHttpUrl(text) && !INCOMPLETE_COPY.test(text) && /(?:₹|INR|USD|EUR|GBP|\d)/i.test(text);
}

function isPlaceholderOnly(value) {
  const strings = flattenText(value).filter((text) => text && !validHttpUrl(text));
  if (!strings.length) return true;
  return strings.every((text) => INCOMPLETE_COPY.test(text));
}

function flattenText(value, output = []) {
  if (value === undefined || value === null) return output;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    output.push(String(value).trim());
    return output;
  }
  if (Array.isArray(value)) {
    for (const item of value) flattenText(item, output);
    return output;
  }
  if (typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (/sourceUrl|url|href/i.test(key)) continue;
      flattenText(item, output);
    }
  }
  return output;
}

function normalizeSource(source) {
  if (typeof source === 'string') {
    return { url: validHttpUrl(source) ? source : '', name: source, sourceType: 'unknown', isOfficial: false };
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

function validIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

// SCHOLYN_REFERENCE_DATE (YYYY-MM-DD) pins "today" so tests do not depend on the wall clock.
// Unset in production, where the real date is used and overdue reviews are reported.
function referenceDate() {
  const pinned = process.env.SCHOLYN_REFERENCE_DATE;
  return validIsoDate(pinned) ? new Date(`${pinned}T00:00:00Z`) : new Date();
}

function today() {
  return referenceDate().toISOString().slice(0, 10);
}

function daysUntil(value) {
  return Math.ceil((Date.parse(`${value}T00:00:00Z`) - referenceDate().getTime()) / 86400000);
}

function hasValue(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasValue);
  if (typeof value === 'object') return Object.values(value).some(hasValue);
  return true;
}
