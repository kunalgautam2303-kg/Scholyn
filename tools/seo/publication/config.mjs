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
    minimumPublicEntityPages: Number(process.env.SCHOLYN_MIN_PUBLIC_PAGES || 1),
    questionDirectAnswerMinWords: 40,
    questionDirectAnswerMaxWords: 80,
    questionRelatedMin: 3,
    questionRelatedMax: 6
  },
  freshness: {
    careers: 365,
    exams: 30,
    colleges: 90,
    universities: 90,
    courses: 90,
    questions: 180,
    compare: 180,
    guides: 180
  },
  productionTargets: {
    careers: 200,
    exams: 150,
    courses: 229,
    universities: 150,
    questions: 250,
    compare: 50,
    total: 1000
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
      // Career V2 quality is structural, semantic and evidence-gated. Salary is
      // required only after the completion build attaches an exact, official,
      // role-specific reviewed range or explicitly labelled proxy benchmark.
      minWordCount: 0,
      requiredSections: [
        'overview', 'whyChoose', 'educationPath', 'dailyWork', 'skills',
        'salaryBenchmark', 'workEnvironment', 'employerTypes', 'careerOpportunities',
        'futureScope', 'aiImpact', 'faqs', 'sources'
      ]
    },
    exams: {
      prefix: '/exams',
      // SEO publishes from complete stable V2 details, not the shallow browse
      // inventory. Annual dates/fees live in Exam Cycle records and are not
      // mandatory evergreen sections.
      files: ['exam-details.json'],
      listKeys: ['exams', 'items', 'records', 'data'],
      minWordCount: 0,
      requiredSections: [
        'overview', 'eligibilityFramework', 'patternFramework',
        'syllabusFramework', 'selectionProcess',
        'admissionOrRecruitmentOutcomes', 'preparation', 'faqs', 'sources'
      ]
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
      files: [],
      listKeys: ['universities', 'items', 'records', 'data'],
      minWordCount: 1200,
      requiredSections: ['overview', 'coursesOffered', 'eligibility', 'admissions', 'examsAccepted', 'fees', 'scholarships', 'location', 'accreditation', 'placements', 'facilities', 'comparisons', 'faqs', 'officialLinks']
    },
    courses: {
      prefix: '/courses',
      files: ['courses.json'],
      listKeys: ['courses', 'items', 'records', 'data'],
      // Course V2 publishes stable decision content backed by regulators and
      // official authorities. Institution-specific fees, salaries, cutoffs,
      // seats and annual dates are not mandatory evergreen course facts.
      minWordCount: 0,
      requiredSections: [
        'overview', 'eligibility', 'duration', 'subjects', 'admissionProcess',
        'entranceExams', 'collegesOffering', 'careerOptions', 'futureScope',
        'regulation', 'faqs', 'sources'
      ]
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
      files: ['guides.json', 'editorial-guides.json', 'planning-guides.json'],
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
