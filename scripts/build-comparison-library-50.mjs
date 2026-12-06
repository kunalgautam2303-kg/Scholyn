#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadCollections } from './scholyn-seo/data-loader.mjs';
import { extractSources } from './scholyn-seo/content-quality.mjs';
import { writeJsonWithRetry } from './write-file-retry.mjs';

const OUTPUT = path.join('data', 'comparisons.json');
const REVIEW_DATE = '2026-09-04';
const NEXT_REVIEW_DATE = '2027-03-01';
const TARGET = 50;

const pairGroups = {
  careers: [
    ['data-scientist','data-analyst'],
    ['artificial-intelligence-engineer','machine-learning-engineer'],
    ['software-engineer','computer-science-engineer'],
    ['ui-designer','ux-designer'],
    ['product-designer','industrial-designer'],
    ['graphic-designer','communication-designer'],
    ['interior-designer','interior-architect'],
    ['animator','vfx-artist'],
    ['film-director','film-producer'],
    ['cinematographer','video-editor'],
    ['financial-analyst','investment-banker'],
    ['asset-manager','portfolio-manager'],
    ['brand-manager','marketing-manager'],
    ['business-analyst','management-consultant'],
    ['product-manager','project-manager'],
    ['corporate-lawyer','criminal-lawyer'],
    ['architect','urban-planner'],
    ['mechanical-engineer','mechatronics-engineer'],
    ['cybersecurity-consultant','security-analyst'],
    ['environmental-scientist','sustainability-consultant']
  ],
  courses: [
    ['btech-in-computer-science-and-engineering','btech-in-information-technology'],
    ['btech-in-artificial-intelligence-and-machine-learning','btech-in-data-science'],
    ['btech-in-electrical-engineering','btech-in-electronics-and-communication-engineering'],
    ['btech-in-mechanical-engineering','btech-in-mechatronics-engineering'],
    ['btech-in-civil-engineering','barch'],
    ['btech-in-biotechnology','btech-in-biomedical-engineering'],
    ['bpharm','diploma-in-pharmacy-d-pharm'],
    ['bsc-nursing','bachelor-of-physiotherapy-bpt'],
    ['bachelor-of-medicine-and-bachelor-of-surgery-mbbs','bds'],
    ['integrated-law-5-year','llb-3-year'],
    ['bed','bachelor-of-elementary-education-b-el-ed'],
    ['b-sc-hons-agriculture','b-tech-agricultural-engineering'],
    ['b-sc-hons-horticulture','b-sc-hons-forestry'],
    ['b-sc-medical-laboratory-technology','b-sc-medical-radiology-and-imaging-technology'],
    ['b-sc-in-hospitality-and-hotel-administration-generic','diploma-in-food-production']
  ],
  exams: [
    ['jee-main','jee-advanced'],
    ['jee-paper-2','nata'],
    ['nid-dat','uceed'],
    ['nid-dat','nift-entrance'],
    ['cat','xat'],
    ['cat','cmat'],
    ['clat','ailet'],
    ['neet-pg','ini-cet'],
    ['gate-for-pg','iit-jam'],
    ['cuet','cuet-pg'],
    ['ssc-cgl','ssc-chsl'],
    ['sbi-po','ibps-po-mt'],
    ['rbi-grade-b','nabard-grade-a'],
    ['nda','cds'],
    ['afcat','cds']
  ]
};

const collections = await loadCollections();
const comparisons = [];

for (const [collectionType, pairs] of Object.entries(pairGroups)) {
  const sourceRecords = collections[collectionType] || [];
  const bySlug = new Map(sourceRecords.map(record => [record.slug, record]));

  for (const [leftSlug, rightSlug] of pairs) {
    const left = bySlug.get(leftSlug);
    const right = bySlug.get(rightSlug);
    if (!left || !right) {
      throw new Error(`Comparison source missing in ${collectionType}: ${leftSlug} vs ${rightSlug}`);
    }
    comparisons.push(buildComparison(collectionType, left, right));
  }
}

if (comparisons.length !== TARGET) {
  throw new Error(`Comparison build must produce exactly ${TARGET} records; found ${comparisons.length}`);
}

const distribution = comparisons.reduce((acc, item) => {
  acc[item.comparisonType] = (acc[item.comparisonType] || 0) + 1;
  return acc;
}, {});
if (distribution.career !== 20 || distribution.course !== 15 || distribution.exam !== 15) {
  throw new Error(`Unexpected comparison distribution: ${JSON.stringify(distribution)}`);
}

await writeJsonWithRetry(OUTPUT, {
  schemaVersion: 1,
  generatedFrom: 'approved Scholyn Career, Course and Exam source records',
  reviewPolicy: 'Stable decision guidance only. Current fees, dates, cut-offs, seats and annual rules must be verified at the linked official authority.',
  target: TARGET,
  comparisons
});

console.log(`Comparison Library built: ${comparisons.length}/${TARGET} (${distribution.career} career, ${distribution.course} course, ${distribution.exam} exam).`);

function buildComparison(collectionType, left, right) {
  const comparisonType = collectionType.replace(/s$/, '');
  const leftProfile = optionProfile(comparisonType, left);
  const rightProfile = optionProfile(comparisonType, right);
  const leftTitle = clean(left.title || left.name);
  const rightTitle = clean(right.title || right.name);
  const slug = `${left.slug}-vs-${right.slug}`;
  const title = `${leftTitle} vs ${rightTitle}`;
  const sources = mergeOfficialSources(left, right, leftTitle, rightTitle);

  if (!sources.left.length || !sources.right.length) {
    throw new Error(`${title}: both sides must retain an official evidence route`);
  }

  const comparisonTable = buildTable(comparisonType, leftProfile, rightProfile, leftTitle, rightTitle);
  const overview = [
    `${title} is a decision comparison for students who are considering two related options but need to understand what actually differs before choosing. ${leftTitle} is described in Scholyn's approved source profile as: ${leftProfile.overview} ${rightTitle} is described as: ${rightProfile.overview}`,
    `The important question is not which option is universally better. The useful question is which option matches your current eligibility, preferred learning or assessment route, strengths, and intended next step. This guide therefore compares stable characteristics and points you back to the responsible official sources for information that can change by institution or admission cycle.`,
    `Use the side-by-side dimensions below as a shortlist framework. If a rule, fee, application date, seat count, cut-off, syllabus detail or admission condition affects your decision, verify the current version on the linked official authority before applying or paying any amount.`
  ].join(' ');

  const quickVerdict = `${leftTitle} may be the stronger fit when its core route—${clip(leftProfile.route, 42)}—matches your preparation and intended outcome. ${rightTitle} may be the stronger fit when its route—${clip(rightProfile.route, 42)}—is closer to how you want to study, qualify or progress. Compare eligibility first, then the actual work/study/assessment focus, and only then use college, exam or career preferences to break a close tie.`;

  const bestFor = {
    [leftTitle]: `Consider ${leftTitle} if you are comfortable with this focus: ${clip(leftProfile.focus, 70)} Its most relevant progression signal is: ${clip(leftProfile.outcomes, 55)}`,
    [rightTitle]: `Consider ${rightTitle} if this focus is closer to your interests: ${clip(rightProfile.focus, 70)} Its most relevant progression signal is: ${clip(rightProfile.outcomes, 55)}`,
    howToUseThis: `Treat “best for” as a fit check, not a ranking. A student can be eligible for both options and still prefer one because the day-to-day work, subjects, assessment style or post-result route is materially different.`
  };

  const cost = costGuidance(comparisonType, leftTitle, rightTitle);
  const eligibility = {
    [leftTitle]: leftProfile.eligibility,
    [rightTitle]: rightProfile.eligibility,
    verificationRule: `Eligibility can be programme-, institution-, category- or cycle-specific. Use these stable profile summaries to identify the likely route, then verify the current detailed conditions on the official source before applying.`
  };
  const careerOutcomes = {
    [leftTitle]: leftProfile.outcomes,
    [rightTitle]: rightProfile.outcomes,
    interpretation: outcomeInterpretation(comparisonType, leftTitle, rightTitle)
  };
  const decisionGuide = decisionSteps(comparisonType, leftTitle, rightTitle, leftProfile, rightProfile);
  const faqs = buildFaqs(comparisonType, leftTitle, rightTitle, leftProfile, rightProfile);
  const relatedField = collectionType === 'careers' ? 'relatedCareers' : collectionType === 'courses' ? 'relatedCourses' : 'relatedExams';

  const record = {
    id: slug,
    slug,
    title,
    comparisonType,
    pair: {
      left: { type: collectionType, slug: left.slug, title: leftTitle },
      right: { type: collectionType, slug: right.slug, title: rightTitle }
    },
    metaDescription: metaDescription(leftTitle, rightTitle),
    overview,
    quickVerdict,
    comparisonTable,
    bestFor,
    cost,
    eligibility,
    careerOutcomes,
    decisionGuide,
    faqs,
    [relatedField]: [leftTitle, rightTitle],
    sourceCoverage: {
      [leftTitle]: sources.left.map(source => source.url),
      [rightTitle]: sources.right.map(source => source.url)
    },
    sources: [...sources.left, ...sources.right],
    volatileFactsPolicy: 'No stored current fee figures, cut-offs, seat counts or annual application dates. Verify changing facts at the official source.',
    reviewStatus: 'approved',
    indexable: true,
    lastVerifiedAt: REVIEW_DATE,
    lastReviewedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE
  };

  if (wordCount(record) < 650) {
    throw new Error(`${title}: generated comparison is thinner than 650 words`);
  }
  return record;
}

function optionProfile(type, entity) {
  if (type === 'career') {
    return {
      overview: summary(entity.summary?.overview || entity.overview || entity.description, 75),
      eligibility: summary(entity.schoolPathway || entity.education || entity.educationPath || entity.pathway || entity.subjects, 85),
      route: summary(entity.education || entity.schoolPathway || entity.educationPath || entity.pathway || entity.degrees, 70),
      focus: summary(entity.work || entity.dailyWork || entity.identity || entity.summary || entity.overview, 85),
      outcomes: summary(entity.progression || entity.employment || entity.careerOpportunities || entity.specializations || entity.employers, 85),
      skills: summary(entity.skillProfile || entity.skills || entity.future?.skillsToBuildForAI, 70),
      future: summary(entity.future || entity.futureScope || entity.aiImpact, 70)
    };
  }
  if (type === 'course') {
    return {
      overview: summary(entity.overview || entity.summary || entity.description, 75),
      eligibility: summary(entity.eligibility || entity.subjects, 85),
      route: summary([entity.duration, entity.admissionProcess, entity.entranceExams], 75),
      focus: summary([entity.subjects, entity.overview], 85),
      outcomes: summary(entity.careerOptions || entity.careerOpportunities || entity.roles || entity.futureScope, 85),
      skills: summary(entity.subjects || entity.curriculum || entity.coreSubjects, 70),
      future: summary([entity.futureScope, entity.regulation], 70)
    };
  }
  return {
    overview: summary(entity.overview || entity.summary || entity.description, 75),
    eligibility: summary(entity.eligibilityFramework || entity.eligibility, 85),
    route: summary([entity.patternFramework, entity.selectionProcess], 80),
    focus: summary([entity.patternFramework, entity.syllabusFramework], 85),
    outcomes: summary(entity.admissionOrRecruitmentOutcomes || entity.outcomes || entity.selectionProcess, 85),
    skills: summary(entity.preparation || entity.syllabusFramework, 70),
    future: summary(entity.cycle || entity.currentCycle || entity.selectionProcess, 70)
  };
}

function buildTable(type, left, right, leftTitle, rightTitle) {
  const dimensions = type === 'career'
    ? [
        ['Core role', 'overview', 'Start with the actual role rather than salary or popularity.'],
        ['Education and entry route', 'route', 'The qualification pathway can make one option more practical for your current stage.'],
        ['Eligibility and school preparation', 'eligibility', 'Subject preparation and qualification requirements should be checked before shortlisting.'],
        ['Daily work and focus', 'focus', 'Two careers can share a domain but involve very different day-to-day responsibilities.'],
        ['Skills to build', 'skills', 'Your willingness to develop the core skill set is a stronger fit signal than the job title alone.'],
        ['Progression and employers', 'outcomes', 'Compare where the role can lead and the kinds of organisations that typically use it.'],
        ['Future and change', 'future', 'Technology and market change can alter tasks, so compare transferable skills and future direction.'],
        ['Decision checkpoint', 'overview', 'Use internships, projects, portfolio work or conversations with practitioners to test your preference.']
      ]
    : type === 'course'
      ? [
          ['Course purpose', 'overview', 'Understand what the programme is designed to teach before comparing college brands.'],
          ['Eligibility', 'eligibility', 'Confirm the subject and qualification route that applies to you.'],
          ['Duration and admission route', 'route', 'Time commitment and entry route affect both planning and alternatives.'],
          ['Subjects and learning focus', 'focus', 'Compare what you will actually study, not only the degree title.'],
          ['Knowledge and skills built', 'skills', 'The curriculum should connect to the capabilities you want to develop.'],
          ['Career and progression options', 'outcomes', 'Look at realistic next steps after the qualification rather than one headline job.'],
          ['Recognition and future context', 'future', 'Where regulation or recognition applies, official requirements take priority.'],
          ['Decision checkpoint', 'overview', 'Compare official curricula, admission rules and institution-level outcomes before paying fees.']
        ]
      : [
          ['Exam purpose', 'overview', 'First confirm what admission, recruitment or progression route the exam actually serves.'],
          ['Eligibility', 'eligibility', 'Eligibility can differ by qualification, age, category, programme or service.'],
          ['Pattern and selection route', 'route', 'The number and type of stages determine how preparation should be structured.'],
          ['Syllabus and assessment focus', 'focus', 'Compare the tested knowledge and aptitude areas before choosing a preparation plan.'],
          ['Preparation demands', 'skills', 'Use the current official pattern and syllabus rather than relying on old coaching material.'],
          ['What happens after the result', 'outcomes', 'A score is often only one stage; counselling, interview or verification may follow.'],
          ['Cycle and rule changes', 'future', 'Annual notices can change dates, fees, stages and detailed eligibility.'],
          ['Decision checkpoint', 'overview', 'Choose based on the outcome you actually want, then verify the current notification.']
        ];

  return dimensions.map(([dimension, key, whyItMatters]) => ({
    dimension,
    [leftTitle]: left[key],
    [rightTitle]: right[key],
    whyItMatters
  }));
}

function costGuidance(type, leftTitle, rightTitle) {
  if (type === 'career') {
    return `A career does not have one fixed “cost.” The relevant cost is the education, training, examination, portfolio, licensing or certification route you choose to enter it. For ${leftTitle} and ${rightTitle}, compare the official programme requirements and the total cost of the institutions you are seriously considering. Do not infer value from tuition alone; duration, required equipment, relocation, internships and further qualifications can materially change total cost.`;
  }
  if (type === 'course') {
    return `Scholyn does not freeze a single fee figure for ${leftTitle} or ${rightTitle} because tuition and mandatory charges are institution-specific and can change. Compare the current official fee schedule for each shortlisted institution, including tuition, deposits, examination or laboratory charges, hostel/living costs and scholarships where applicable. A lower advertised tuition figure is not automatically the lower total cost.`;
  }
  return `Application fees and related costs for ${leftTitle} and ${rightTitle} can change by cycle and applicant category. Use the current official notification for the exact fee, refund rule, correction charge and any later counselling or admission payment. Do not choose between the exams on fee alone; first confirm which exam leads to the programme, institution, recruitment route or outcome you actually want.`;
}

function outcomeInterpretation(type, leftTitle, rightTitle) {
  if (type === 'career') return `Compare ${leftTitle} and ${rightTitle} by the work you want to do, the environments you want to work in and the progression routes you would realistically pursue. Similar employers do not mean identical roles.`;
  if (type === 'course') return `A degree or diploma creates options rather than guaranteeing one job. Compare the curriculum, recognition, internships and postgraduate/professional routes attached to ${leftTitle} and ${rightTitle}, then assess institution-level outcomes separately.`;
  return `For exams, “outcome” means what a valid score or qualification lets you do next. Compare the post-result route for ${leftTitle} and ${rightTitle}; counselling, interviews, document verification, medical/physical stages or separate institutional rules may still apply.`;
}

function decisionSteps(type, leftTitle, rightTitle, left, right) {
  const noun = type === 'career' ? 'career' : type === 'course' ? 'course' : 'exam';
  return [
    `Write down the exact outcome you want from this ${noun} decision. If the desired destination is only served by one option, that fact should outweigh a generic popularity comparison.`,
    `Check eligibility for both options. For ${leftTitle}, the current stable profile indicates: ${clip(left.eligibility, 45)} For ${rightTitle}: ${clip(right.eligibility, 45)} Verify the detailed current rule at the official source.`,
    `Compare the core focus. ${leftTitle}: ${clip(left.focus, 38)} ${rightTitle}: ${clip(right.focus, 38)} Mark which description you would willingly spend sustained time studying, preparing for or doing.`,
    `Compare the route and workload. ${leftTitle}: ${clip(left.route, 36)} ${rightTitle}: ${clip(right.route, 36)} Consider prerequisites, preparation time and realistic alternatives if the first route does not work out.`,
    `Compare progression rather than one headline statistic. ${leftTitle}: ${clip(left.outcomes, 38)} ${rightTitle}: ${clip(right.outcomes, 38)} Then investigate institution- or employer-specific outcomes relevant to your shortlist.`,
    `Verify every changing fact—current dates, fees, cut-offs, seats, detailed syllabus or admission stages—on the responsible official authority. Stable Scholyn comparisons are not a substitute for the live notification.`,
    `Make a final two-column shortlist with “strong fit,” “concern,” and “fact still to verify.” Choose only after the unresolved facts that could change your decision have been checked.`
  ];
}

function buildFaqs(type, leftTitle, rightTitle, left, right) {
  const subject = type === 'career' ? 'career' : type === 'course' ? 'study option' : 'exam';
  return [
    {
      question: `Which is better: ${leftTitle} or ${rightTitle}?`,
      answer: `Neither is universally better. ${leftTitle} is more suitable when its route and focus match your goal: ${clip(left.focus, 40)} ${rightTitle} is more suitable when this focus is closer to your plan: ${clip(right.focus, 40)} Use eligibility and intended outcome as the first filters.`
    },
    {
      question: `How should I compare eligibility for ${leftTitle} and ${rightTitle}?`,
      answer: `Start with the stable eligibility summaries on this page, then open the official source for the exact programme, institution or cycle. Category rules, subject combinations, qualifying marks, age conditions or other details can change and should not be assumed from an older snapshot.`
    },
    {
      question: `Should cost decide between ${leftTitle} and ${rightTitle}?`,
      answer: `Cost matters, but it should be evaluated after confirming fit and eligibility. Compare total current costs from official sources, not one advertised number. Also include duration, living or preparation costs and any mandatory later-stage payments that apply to the specific route.`
    },
    {
      question: `What is the biggest difference to check before choosing?`,
      answer: `Check what you will actually study, prepare for or do after selection. The profile for ${leftTitle} emphasises: ${clip(left.route, 38)} The profile for ${rightTitle} emphasises: ${clip(right.route, 38)} That practical difference is usually more useful than a general ranking.`
    },
    {
      question: `Can the information for this ${subject} comparison change?`,
      answer: `Yes. Scholyn keeps this page focused on stable decision guidance, while current fees, dates, cut-offs, seats, annual notices and detailed rules must be checked at the linked official authority. The page has a scheduled review date, but the live official notice always controls current applications.`
    },
    {
      question: `What should I do after reading this comparison?`,
      answer: `Open the individual ${leftTitle} and ${rightTitle} Scholyn profiles, then verify the official sources attached to both. Record any unresolved eligibility, curriculum/pattern, cost or outcome question. If both options still fit, compare the specific institutions, programmes or career environments you would actually choose.`
    }
  ];
}

function mergeOfficialSources(left, right, leftTitle, rightTitle) {
  return {
    left: officialSources(left, leftTitle),
    right: officialSources(right, rightTitle)
  };
}

function officialSources(entity, optionTitle) {
  const allowed = new Set(['official','official-page','official-pdf','college-official','university-official','exam-authority','regulator']);
  const output = [];
  const seen = new Set();
  for (const source of extractSources(entity)) {
    if (!source?.url || !/^https?:\/\//i.test(source.url) || !source.isOfficial) continue;
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    output.push({
      name: `${optionTitle}: ${clean(source.name || 'official source')}`,
      url: source.url,
      sourceType: allowed.has(source.sourceType) ? source.sourceType : 'official'
    });
  }
  return output.slice(0, 5);
}

function metaDescription(left, right) {
  const text = `Compare ${left} vs ${right} by eligibility, route, focus, costs to verify, outcomes and who each option suits. Source-backed Scholyn guide.`;
  return text.length <= 158 ? text : text.slice(0, 155).replace(/\s+\S*$/, '') + '...';
}

function summary(value, maxWords = 70) {
  const parts = collectTextParts(value);
  const joined = unique(parts).join(' ');
  return clip(joined || 'Check the approved Scholyn profile and linked official source for the precise route and current requirements.', maxWords);
}

function collectTextParts(value, depth = 0) {
  if (value === null || value === undefined || depth > 4) return [];
  if (typeof value === 'string' || typeof value === 'number') {
    const text = clean(value);
    return text && !/^https?:\/\//i.test(text) ? [text] : [];
  }
  if (Array.isArray(value)) return value.slice(0, 6).flatMap(item => collectTextParts(item, depth + 1));
  if (typeof value === 'object') {
    const skip = /(?:url|source|id|slug|status|verified|review|date|updated|created)/i;
    const priority = ['overview','summary','description','name','title','qualification','route','purpose','typicalTasks','workEnvironment','recommendedRoutes','afterClass12Routes','subjects','coreSubjects','employerTypes','specialistTracks','demand','aiImpact','coursesOrPosts','institutionsOrServices','nextStepAfterResult','coreStrategy','difficultyContext','whoCanApply','criteria','duration','admissionProcess','selectionProcess'];
    const entries = [];
    for (const key of priority) if (Object.hasOwn(value, key)) entries.push(...collectTextParts(value[key], depth + 1));
    for (const [key, item] of Object.entries(value)) {
      if (priority.includes(key) || skip.test(key)) continue;
      entries.push(...collectTextParts(item, depth + 1));
      if (entries.length >= 10) break;
    }
    return entries;
  }
  return [];
}

function unique(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = clean(item).toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function clip(value, maxWords) {
  const words = clean(value).split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return words.slice(0, maxWords).join(' ').replace(/[,:;.-]+$/, '') + '…';
}

function wordCount(value) {
  return JSON.stringify(value)
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}
