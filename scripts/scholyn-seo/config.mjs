export const SEO_CONFIG = {
  siteName: 'Scholyn',
  siteUrl: cleanSiteUrl(process.env.SCHOLYN_SITE_URL || 'https://scholyn.in'),
  dataDir: process.env.SCHOLYN_DATA_DIR || 'data',
  outputDir: process.env.SCHOLYN_OUTPUT_DIR || '.',
  manifestFile: process.env.SCHOLYN_SEO_MANIFEST || '.seo/seo-manifest.json',
  owner: {
    name: 'Scholyn',
    logo: '/assets/images/logo.png'
  },
  collections: {
    careers: {
      prefix: '/careers',
      files: ['careers.json'],
      listKeys: ['careers', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'eligibility', 'subjects', 'pathway', 'degrees', 'entranceExams', 'skills', 'salary', 'workEnvironment', 'specializations', 'employers', 'futureScope', 'aiImpact', 'alternatives', 'faqs', 'sources']
    },
    exams: {
      prefix: '/exams',
      files: ['exams.json'],
      listKeys: ['exams', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'eligibility', 'dates', 'syllabus', 'pattern', 'application', 'fees', 'preparation', 'cutoffs', 'counselling', 'participatingInstitutions', 'mistakes', 'faqs', 'sources']
    },
    colleges: {
      prefix: '/colleges',
      files: ['colleges.json'],
      listKeys: ['colleges', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'courses', 'eligibility', 'admissions', 'examsAccepted', 'fees', 'scholarships', 'location', 'accreditation', 'placements', 'facilities', 'comparisons', 'faqs', 'officialLinks']
    },
    universities: {
      prefix: '/universities',
      files: ['universities.json'],
      listKeys: ['universities', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'courses', 'eligibility', 'admissions', 'examsAccepted', 'fees', 'scholarships', 'location', 'accreditation', 'placements', 'facilities', 'comparisons', 'faqs', 'officialLinks']
    },
    courses: {
      prefix: '/courses',
      files: ['courses.json'],
      listKeys: ['courses', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'eligibility', 'duration', 'subjects', 'admissionProcess', 'entranceExams', 'careerOptions', 'topColleges', 'fees', 'salary', 'futureScope', 'faqs', 'sources']
    },
    questions: {
      prefix: '/questions',
      files: ['questions.json'],
      listKeys: ['questions', 'faqs', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['directAnswer', 'appliesTo', 'steps', 'exceptions', 'indiaContext', 'examples', 'mistakes', 'relatedLinks', 'sources', 'lastReviewedAt', 'relatedQuestions']
    },
    compare: {
      prefix: '/compare',
      files: ['compare.json', 'comparisons.json'],
      listKeys: ['compare', 'comparisons', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['overview', 'quickVerdict', 'comparisonTable', 'bestFor', 'cost', 'eligibility', 'careerOutcomes', 'decisionGuide', 'faqs', 'sources']
    },
    guides: {
      prefix: '/guides',
      files: ['guides.json', 'editorial-guides.json'],
      listKeys: ['guides', 'editorialGuides', 'items', 'records', 'data'],
      minWordCount: 80,
      requiredSections: ['summary', 'body', 'sources', 'lastReviewedAt']
    }
  }
};

function cleanSiteUrl(url) {
  return String(url || '').replace(/\/+$/, '');
}
