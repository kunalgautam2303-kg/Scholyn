export const SEO_CONFIG = {
  siteName: 'Scholyn',
  siteUrl: cleanSiteUrl(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in'),
  dataDir: process.env.SCHOLYN_DATA_DIR || 'data',
  outputDir: process.env.SCHOLYN_OUTPUT_DIR || '.',
  manifestFile: process.env.SCHOLYN_SEO_MANIFEST || '.seo/seo-manifest.json',
  qualityGate: {
    enforceSections: envFlag('SCHOLYN_ENFORCE_SECTIONS', true),
    enforceSources: envFlag('SCHOLYN_ENFORCE_SOURCES', true),
    requireApprovedStatus: envFlag('SCHOLYN_REQUIRE_APPROVED_STATUS', true),
    requireLastVerifiedAt: envFlag('SCHOLYN_REQUIRE_LAST_VERIFIED_AT', true),
    requireOfficialCourseSource: envFlag('SCHOLYN_REQUIRE_OFFICIAL_COURSE_SOURCE', true),
    requireOfficialFeeSource: envFlag('SCHOLYN_REQUIRE_OFFICIAL_FEE_SOURCE', true),
    allowUnverifiedFeesText: 'Fee not verified from official source yet',
    indexFirstCollections: envList('SCHOLYN_INDEX_FIRST_COLLECTIONS', ['careers', 'exams', 'universities'])
  },
  owner: {
    name: 'Scholyn',
    logo: '/assets/images/logo.png'
  },
  collections: {
    careers: {
      prefix: '/careers',
      files: ['careers.json'],
      listKeys: ['careers', 'items', 'records', 'data'],
      minWordCount: 900,
      requiredSections: ['overview', 'eligibility', 'subjects', 'pathway', 'degrees', 'entranceExams', 'skills', 'salary', 'workEnvironment', 'specializations', 'employers', 'futureScope', 'aiImpact', 'alternatives', 'faqs', 'relatedCareers', 'sources']
    },
    exams: {
      prefix: '/exams',
      files: ['exams.json'],
      listKeys: ['exams', 'items', 'records', 'data'],
      minWordCount: 1000,
      requiredSections: ['overview', 'eligibility', 'dates', 'syllabus', 'pattern', 'application', 'fees', 'preparation', 'cutoffs', 'counselling', 'participatingInstitutions', 'mistakes', 'faqs', 'sources']
    },
    colleges: {
      prefix: '/colleges',
      files: ['colleges.json'],
      listKeys: ['colleges', 'items', 'records', 'data'],
      minWordCount: 1200,
      requiredSections: ['overview', 'coursesOffered', 'eligibility', 'admissions', 'examsAccepted', 'fees', 'scholarships', 'location', 'accreditation', 'placements', 'facilities', 'comparisons', 'faqs', 'officialLinks']
    },
    universities: {
      prefix: '/universities',
      files: ['universities.json'],
      listKeys: ['universities', 'items', 'records', 'data'],
      minWordCount: 1200,
      requiredSections: ['overview', 'coursesOffered', 'eligibility', 'admissions', 'examsAccepted', 'fees', 'scholarships', 'location', 'accreditation', 'placements', 'facilities', 'comparisons', 'faqs', 'officialLinks']
    },
    courses: {
      prefix: '/courses',
      files: ['courses.json'],
      listKeys: ['courses', 'items', 'records', 'data'],
      minWordCount: 900,
      requiredSections: ['overview', 'eligibility', 'duration', 'subjects', 'admissionProcess', 'entranceExams', 'collegesOffering', 'fees', 'careerOptions', 'salary', 'futureScope', 'faqs', 'sources']
    },
    questions: {
      prefix: '/questions',
      files: ['questions.json'],
      listKeys: ['questions', 'faqs', 'items', 'records', 'data'],
      minWordCount: 350,
      requiredSections: ['directAnswer', 'appliesTo', 'steps', 'exceptions', 'indiaContext', 'examples', 'mistakes', 'relatedLinks', 'sources', 'lastReviewedAt', 'relatedQuestions']
    },
    compare: {
      prefix: '/compare',
      files: ['compare.json', 'comparisons.json'],
      listKeys: ['compare', 'comparisons', 'items', 'records', 'data'],
      minWordCount: 650,
      requiredSections: ['overview', 'quickVerdict', 'comparisonTable', 'bestFor', 'cost', 'eligibility', 'careerOutcomes', 'decisionGuide', 'faqs', 'sources']
    },
    guides: {
      prefix: '/guides',
      files: ['guides.json', 'editorial-guides.json'],
      listKeys: ['guides', 'editorialGuides', 'items', 'records', 'data'],
      minWordCount: 900,
      requiredSections: ['summary', 'body', 'sources', 'lastReviewedAt']
    }
  }
};

function cleanSiteUrl(url) {
  return String(url || '').replace(/\/+$/, '');
}

function envFlag(name, fallback) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function envList(name, fallback) {
  const value = process.env[name];
  if (!value) return fallback;
  return String(value).split(',').map((item) => item.trim()).filter(Boolean);
}
