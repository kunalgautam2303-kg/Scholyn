import { SEO_CONFIG } from './config.mjs';
import { absoluteUrl, escapeHtml, isExternalUrl, normalizeArray, publicPathFor, toDisplayTitle } from './utils.mjs';
import { extractSources, getCoursesOffered, getEntityTitle, getMetaDescription, sectionValue } from './content-quality.mjs';
import { filterGovernmentExamLabels, publicEducationPolicyText } from '../public-education-policy.mjs';

export function renderEntityPage(type, entity, allCollections) {
  const title = getEntityTitle(entity);
  const collection = SEO_CONFIG.collections[type];
  const pathname = publicPathFor(collection.prefix, entity.slug);
  const canonical = absoluteUrl(SEO_CONFIG.siteUrl, pathname);
  const institutionPage = ['colleges', 'universities'].includes(type);
  const reviewLabel = institutionPage ? 'Last updated' : 'Last reviewed';
  const metaDescription = type === 'careers'
    ? careerMetaDescription(entity)
    : type === 'courses'
      ? courseMetaDescription(entity)
      : type === 'exams'
        ? examMetaDescription(entity)
        : type === 'questions'
          ? questionMetaDescription(entity)
          : type === 'compare'
            ? comparisonMetaDescription(entity)
            : getMetaDescription(entity) || (institutionPage
        ? `Explore the institution and course information currently available for ${title} on ${SEO_CONFIG.siteName}.`
        : `${title} guide on ${SEO_CONFIG.siteName}: eligibility, pathway, exams, courses, fees, FAQs and verified guidance.`);
  const documentTitle = type === 'careers'
    ? careerDocumentTitle(entity)
    : type === 'courses'
      ? courseDocumentTitle(entity)
      : type === 'exams'
        ? examDocumentTitle(entity)
        : type === 'questions'
          ? questionDocumentTitle(entity)
          : type === 'compare'
            ? comparisonDocumentTitle(entity)
            : `${title} | ${SEO_CONFIG.siteName}`;
  const lastReviewed = entity.lastReviewedAt || entity.lastVerifiedAt || entity.updatedAt || '';
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: toDisplayTitle(type), url: `${collection.prefix}/` },
    { name: title, url: pathname }
  ];

  const courseClass = type === 'courses' ? ' course-guide-page' : '';
  const isEditorial = ['questions', 'guides', 'compare'].includes(type);
  const body = (type === 'questions'
    ? renderQuestionPage(entity, allCollections)
    : type === 'careers'
      ? renderCareerPage(entity)
      : type === 'courses'
        ? renderCoursePage(entity)
        : type === 'exams'
          ? renderExamPage(entity)
          : type === 'compare'
            ? renderComparisonPage(entity)
            : renderStandardEntityPage(type, entity, allCollections)).trim();

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(documentTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="${isEditorial ? 'article' : 'website'}">
  <meta property="og:title" content="${escapeHtml(documentTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta name="twitter:card" content="summary">
  ${jsonLdTag(breadcrumbJsonLd(breadcrumbs))}
  ${jsonLdTag(organizationJsonLd())}
  ${jsonLdTag(websiteJsonLd())}
  ${jsonLdTag(webPageJsonLd(type, entity, canonical, metaDescription))}
  ${isEditorial ? jsonLdTag(articleJsonLd(entity, canonical, metaDescription)) : ''}
  <link rel="stylesheet" href="/assets/css/variables.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <style>.seo-page{max-width:1120px;margin:0 auto;padding:32px 20px 64px;font-family:var(--font-family, Inter, system-ui, sans-serif);color:#10244a;line-height:1.65}.career-guide-nav{display:flex;flex-wrap:wrap;gap:8px;margin:18px 0 28px}.career-guide-nav a{display:inline-flex;padding:7px 10px;border:1px solid #dbe3ec;border-radius:8px;color:#344663;text-decoration:none;font-size:.84rem;font-weight:600}.career-guide-nav a:hover{border-color:#93a8d8;color:#1d4ed8}.seo-section h3{font-size:1rem;margin:18px 0 8px}.seo-grid{display:grid;grid-template-columns:minmax(0,1fr)300px;gap:32px}.seo-card{border:1px solid #e2e8f0;border-radius:18px;padding:20px;background:#fff}.seo-muted{color:#526581}.seo-direct{font-size:1.05rem;border-left:4px solid #2563eb;padding:16px 18px;background:#f8fafc;border-radius:12px}.seo-breadcrumbs{font-size:.92rem;color:#526581;margin-bottom:16px}.seo-breadcrumbs a{color:#475569;text-decoration:none}.seo-section{margin:30px 0}.seo-section h2{font-size:1.35rem;margin:0 0 12px}.seo-list{padding-left:22px}.seo-chip-list{display:flex;flex-wrap:wrap;gap:10px}.seo-chip{display:inline-flex;border:1px solid #cbd5e1;border-radius:999px;padding:7px 12px;text-decoration:none;color:#10244a;background:#fff}.seo-source a{word-break:break-word}.seo-table-wrap{overflow-x:auto;border:1px solid #e2e8f0;border-radius:14px}.seo-table{width:100%;border-collapse:collapse;font-size:.94rem}.seo-table th,.seo-table td{padding:12px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}.seo-table th{background:#f8fafc}.seo-warning{background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;padding:14px;color:#9a3412}.government-college-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:16px}.government-college-card{border:1px solid #e2e8f0;border-radius:14px;padding:16px;background:#fff}.government-college-card h3{margin:0 0 6px;font-size:1rem}.government-college-card h3 a{color:#10244a;text-decoration:none}.government-college-card p{margin:8px 0}.government-college-facts{font-size:.84rem;color:#344663}.government-college-actions{display:flex;flex-wrap:wrap;gap:6px}.government-college-more{margin-top:14px;border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:9px 13px;font:inherit;cursor:pointer}.government-college-count{display:flex;align-items:baseline;gap:8px;margin:12px 0}.government-college-count strong{font-size:1.5rem}@media(max-width:860px){.seo-grid{grid-template-columns:1fr}.seo-page{padding:22px 16px 48px}.government-college-grid{grid-template-columns:1fr}}</style>
</head>
<body>
  <main class="seo-page${courseClass}">
    ${renderBreadcrumbs(breadcrumbs)}
    <article class="seo-grid">
      <div>
        <header>
          <p class="seo-muted">${type === 'careers' ? 'Career profile' : escapeHtml(toDisplayTitle(type)) + ' Guide'}</p>
          <h1>${escapeHtml(title)}</h1>
          <nav class="route-actions" aria-label="Planning tools">
            <a href="/discover/">Search all libraries</a>
            <a href="/pathways/">Check subjects</a>
            <a href="/pathways/#compare">Compare costs</a>
            <a href="/schools/">For schools</a>
          </nav>
          ${lastReviewed ? `<p class="seo-muted">${reviewLabel}: <time datetime="${escapeHtml(lastReviewed)}">${escapeHtml(lastReviewed)}</time></p>` : institutionPage ? '<p class="seo-muted">Basic public profile</p>' : ''}
        </header>
        ${body}
      </div>
      <aside class="seo-card" aria-label="Related Scholyn links">
        <h2>Related guidance</h2>
        ${renderRelatedLinks(entity, allCollections, type)}
        <hr>
        <h2>Save your next steps</h2>
        <p>If your school uses Scholyn, join its workspace to save careers, exams and planning notes.</p>
        <p><a class="seo-chip" data-discovery-cta="account-creation" href="${accountCreationUrl(type, entity.slug)}">Join through your school</a></p>
      </aside>
    </article>
  </main>
  ${type === 'courses' ? '<script src="/assets/js/course-government-institutions.js" defer></script><script type="module" src="/assets/js/course-guide-library.js"></script>' : ''}
</body>
</html>`;
}

function accountCreationUrl(type, slug) {
  const params = new URLSearchParams({
    utm_source: 'scholyn',
    utm_medium: 'organic-content',
    utm_campaign: 'account-creation',
    utm_content: `${type}:${slug}`
  });
  return `/schools/?${params.toString()}`;
}

export function renderCollectionHub(type, records) {
  const collection = SEO_CONFIG.collections[type];
  const title = type === 'courses'
    ? `Course Guides in India | ${SEO_CONFIG.siteName}`
    : type === 'exams'
      ? `Entrance Exam Guides in India | ${SEO_CONFIG.siteName}`
      : type === 'questions'
        ? `Student Questions About Careers, Courses & Exams | ${SEO_CONFIG.siteName}`
        : type === 'compare'
          ? `Compare Careers, Courses & Exams in India | ${SEO_CONFIG.siteName}`
          : `${toDisplayTitle(type)} | ${SEO_CONFIG.siteName}`;
  const pathname = `${collection.prefix}/`;
  const canonical = absoluteUrl(SEO_CONFIG.siteUrl, pathname);
  const description = type === 'courses'
    ? 'Explore courses through the questions students actually ask: what the course is, who it suits, eligibility, what you study, government admission routes, careers and alternatives.'
    : type === 'exams'
      ? 'Explore government and public-institution entrance, recruitment and professional exam routes by eligibility, pattern, syllabus, selection route and outcomes.'
      : type === 'questions'
        ? 'Get source-backed answers to student questions about careers, courses, entrance exams, eligibility, admissions and education decisions in India.'
        : type === 'compare'
          ? 'Compare careers, courses and entrance exams side by side using source-backed eligibility, routes, costs to verify, outcomes and practical decision checks.'
          : ['colleges', 'universities'].includes(type)
      ? `Browse available ${toDisplayTitle(type).toLowerCase()} profiles published by ${SEO_CONFIG.siteName}.`
      : `Browse approved, source-backed ${toDisplayTitle(type).toLowerCase()} published by ${SEO_CONFIG.siteName}.`;
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: toDisplayTitle(type), url: pathname }
  ];

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${jsonLdTag(breadcrumbJsonLd(breadcrumbs))}
  ${jsonLdTag(organizationJsonLd())}
  ${jsonLdTag(websiteJsonLd())}
  ${jsonLdTag({ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url: canonical })}
  <link rel="stylesheet" href="/assets/css/variables.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <style>.seo-page{max-width:1080px;margin:auto;padding:32px 20px 64px;font-family:var(--font-family, Inter, system-ui, sans-serif);color:#10244a}.seo-list-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}.seo-list-card{display:block;padding:18px;border:1px solid #e2e8f0;border-radius:16px;color:inherit;text-decoration:none;background:#fff}.seo-list-card:hover{border-color:#2563eb}.seo-list-card[hidden],.course-domain-section[hidden]{display:none!important}.seo-breadcrumbs{margin-bottom:16px;color:#526581}.seo-breadcrumbs a{color:#475569}</style>
</head>
<body>
  <main class="seo-page${type === 'courses' ? ' course-library-page' : ''}">
    ${renderBreadcrumbs(breadcrumbs)}
    <header><h1>${escapeHtml(type === 'courses' ? 'Course Guides' : type === 'exams' ? 'Entrance Exam Guides' : type === 'questions' ? 'Student Questions' : toDisplayTitle(type))}</h1><p>${escapeHtml(type === 'courses' ? 'Qualifications in India, from school-entry courses to postgraduate and research study. Requirements vary by programme, institution and admission year.' : description)}</p>${type === 'courses' ? '<p><strong>Start with your question.</strong> Programme-level evidence remains incomplete for some qualifications.</p><p>Government/public institutions and admission routes only; private universities and their entrance tests are excluded.</p>' : type === 'exams' ? '<p>Compare what each government/public exam is for, who can apply, how the assessment works, and what happens after the result.</p>' : type === 'questions' ? '<p>Start with the direct answer, then check the steps, exceptions, India-specific context, examples, common mistakes and official sources.</p>' : ''}</header>
    ${type === 'exams' ? '<div class="seo-section" aria-label="Find exam guides"><label for="examGuideSearch">Search exams</label> <input id="examGuideSearch" type="search" placeholder="Try JEE, NEET or CUET" autocomplete="off"><p role="status" aria-live="polite" id="examGuideCount"></p><p hidden id="examGuideEmpty">No exam guides match this search. Try another name or <a href="/exams/">browse all exams</a>.</p></div>' : ''}
    ${type === 'courses'
      ? `${renderCourseLibraryControls()}${renderCourseCollectionSections(records, collection)}`
      : `<section class="seo-list-grid" aria-label="${escapeHtml(toDisplayTitle(type))}">
      ${records.map((record) => `<a class="seo-list-card" href="${escapeHtml(publicPathFor(collection.prefix, record.slug))}"><strong>${escapeHtml(record.title)}</strong><p>${escapeHtml(type === 'exams' ? examMetaDescription(record) : type === 'questions' ? questionMetaDescription(record) : getMetaDescription(record) || 'Open this Scholyn profile.')}</p></a>`).join('')}
    </section>`}

  </main>
  ${type === 'exams' ? '<script src="/assets/js/exam-guide-hub.js" defer></script>' : ''}
</body>
</html>`;
}


function renderCourseLibraryControls() {
  return `<section class="course-library-tools" aria-label="Find course guides">
    <p id="courseLibraryContext" hidden></p>
    <div class="course-library-toolbar">
      <label>Search courses<input id="courseGuideSearch" type="search" placeholder="Try biotechnology, design or law" autocomplete="off"></label>
      <label>Study area<select id="courseGuideArea"><option value="">All study areas</option></select></label>
      <label>Study level<select id="courseGuideLevel"><option value="">All levels</option><option>Undergraduate</option><option>Postgraduate</option><option>Doctoral</option><option>Diploma / Certificate</option></select></label>
      <button id="courseGuideReset" type="button">Clear filters</button>
    </div>
    <p id="courseGuideCount" role="status" aria-live="polite"></p>
    <p id="courseGuideEmpty" hidden>No published guides match this selection. Try another search or clear the filters. <a href="/careers/">Return to career exploration</a>.</p>
  </section><script type="module" src="/assets/js/course-guide-library.js"></script>`;
}

export function courseStudyLevel(record) {
  const title = getEntityTitle(record);
  if (/ph\.?d|doctor of philosophy/i.test(title)) return 'Doctoral';
  if (/^(?:master|m\.?tech|m\.?sc|m\.?com|mba|mms|md\b|ms\b|mds|mvsc|m\.?pharm|m\.?des)|postgraduate/i.test(title)) return 'Postgraduate';
  if (/diploma|certificate/i.test(title)) return 'Diploma / Certificate';
  return 'Undergraduate';
}

const courseCollectionGroups = [
    ['engineering', 'Engineering & Technology'],
    ['medical', 'Medical & Health'],
    ['management', 'Management'],
    ['humanities', 'Humanities & B.A.'],
    ['commerce', 'Commerce'],
    ['law', 'Law'],
    ['design', 'Design'],
    ['emerging', 'Niche & Emerging Fields']
];

function renderCourseCollectionSections(records, collection) {
  const grouped = new Map(courseCollectionGroups.map(([key]) => [key, []]));

  // Keep historic guide URLs valid, but show equivalent degree names once.
  const canonical = new Map();
  for (const record of records) {
    const key = getEntityTitle(record).toLowerCase().replace(/bachelor of technology/g, 'btech').replace(/[^a-z0-9]/g, '').replace('btechin', 'btech');
    const previous = canonical.get(key);
    const framework = /is a source-backed Indian course guide anchored to/.test(record.overview || '');
    if (!previous || (!framework && /is a source-backed Indian course guide anchored to/.test(previous.overview || ''))) canonical.set(key, record);
  }
  for (const record of canonical.values()) {
    const group = courseCollectionGroup(record);
    grouped.get(group).push(record);
  }

  return courseCollectionGroups.map(([key, label]) => {
    const items = grouped.get(key).sort((first, second) => String(first.title || '').localeCompare(String(second.title || '')));
    if (!items.length) return '';
    return `<section class="seo-section course-domain-section" data-course-domain="${escapeHtml(key)}">
      <h2>${escapeHtml(label)}</h2>
      <div class="seo-list-grid" aria-label="${escapeHtml(label)} course guides">
        ${items.map((record) => `<a class="seo-list-card" data-course-title="${escapeHtml(getEntityTitle(record))}" data-course-level="${escapeHtml(courseStudyLevel(record))}" data-course-search="${escapeHtml([getEntityTitle(record), ...normalizeArray(record.aliases)].join(' '))}" href="${escapeHtml(publicPathFor(collection.prefix, record.slug))}"><span class="course-card-level">${escapeHtml(courseStudyLevel(record))} · ${escapeHtml(courseEvidenceLabel(record))}</span><strong>${escapeHtml(getEntityTitle(record))}</strong><p>${escapeHtml(normalizeArray(record.subjects).slice(0, 2).join(' · ') || courseMetaDescription(record))}</p><span class="course-card-action">Explore guide →</span></a>`).join('')}
      </div>
    </section>`;
  }).join('');
}

export function courseCollectionGroup(record) {
  const value = `${record?.title || ''} ${record?.slug || ''}`.toLowerCase();

  if (/\b(?:bba|bms|mba|mms)\b|business administration|management studies|fashion management/.test(value)) return 'management';
  if (/b\.?(?:\s*)com|bachelor of commerce|master of commerce|m\.?(?:\s*)com/.test(value)) return 'commerce';
  if (/\blaw\b|ll\.?b|legal/.test(value)) return 'law';
  if (/bachelor of arts|b\.a\.|humanities|psychology|sociology|political science|\bhistory\b|\benglish\b|\bgeography\b|\beconomics\b/.test(value)) return 'humanities';
  if (/bachelor of design|master of design|b\.des|m\.des|fashion design|fashion communication|textile design|accessory design|knitwear design|leather design|fashion interiors|fashion technology/.test(value)) return 'design';
  if (/b\.?(?:\s*)tech|engineering|engineer|architecture|barch|computer science|\bbca\b|information technology|cyber security|data science|artificial intelligence|robotics|mechatronics/.test(value)) return 'engineering';
  if (/medicine|medical|surgery|mbbs|\bmd\b|\bms\b|dental|dentistry|\bbds\b|\bmds\b|nursing|pharm|physio|optometry|occupational therapy|radiology|radiotherapy|dialysis|cardiac|health|nutrition|dietetics|neuroscience|physician assistant|anaesthesia|anesthesia|operation theatre|emergency.*trauma|homoe|ayurveda|unani|siddha|sowa|veterinary|\bmvsc\b|animal nutrition|animal reproduction/.test(value)) return 'medical';
  return 'emerging';
}

function renderQuestionPage(entity, allCollections) {
  return `
    <nav class="career-guide-nav" aria-label="Question guide sections">
      <a href="#question-answer">Answer</a>
      <a href="#question-steps">Steps</a>
      <a href="#question-exceptions">Exceptions</a>
      <a href="#question-india">India context</a>
      <a href="#question-examples">Examples</a>
      <a href="#question-mistakes">Mistakes</a>
      <a href="#question-related">Related</a>
    </nav>
    ${renderQuestionSection('question-answer', 'Direct answer', entity.directAnswer || entity.answer || entity.summary, 'direct')}
    ${renderQuestionSection('question-applies', 'Who this applies to', sectionValue(entity, 'appliesTo'))}
    ${renderQuestionSection('question-steps', 'Step-by-step explanation', sectionValue(entity, 'steps'))}
    ${renderQuestionSection('question-exceptions', 'Exceptions', sectionValue(entity, 'exceptions'))}
    ${renderQuestionSection('question-india', 'India-specific context', sectionValue(entity, 'indiaContext'))}
    ${renderQuestionSection('question-examples', 'Examples', sectionValue(entity, 'examples'))}
    ${renderQuestionSection('question-mistakes', 'Common mistakes', sectionValue(entity, 'mistakes'))}
    <section class="seo-section" id="question-related"><h2>Related Scholyn guides and questions</h2>${renderRelatedLinks(entity, allCollections)}</section>
    ${renderSources(entity)}
  `;
}

function questionDocumentTitle(entity) {
  const title = getEntityTitle(entity);
  return `${title} | ${SEO_CONFIG.siteName}`;
}

function questionMetaDescription(entity) {
  return truncateMetaDescription(entity.metaDescription || entity.directAnswer || entity.answer || getEntityTitle(entity));
}

function renderQuestionSection(id, title, value, mode = 'auto') {
  if (!value) return '';
  if (mode === 'direct') return `<section class="seo-section" id="${escapeHtml(id)}"><h2>${escapeHtml(title)}</h2><div class="seo-direct">${renderValue(value)}</div></section>`;
  return `<section class="seo-section" id="${escapeHtml(id)}"><h2>${escapeHtml(title)}</h2>${renderValue(value)}</section>`;
}

function examDocumentTitle(entity) {
  const title = getEntityTitle(entity);
  return `${title} Exam: Eligibility, Pattern & Syllabus | ${SEO_CONFIG.siteName}`;
}

function examMetaDescription(entity) {
  const title = getEntityTitle(entity);
  return truncateMetaDescription(`${title}: eligibility, exam pattern, syllabus, selection process, outcomes, preparation and current official-source guidance.`);
}

function renderExamPage(entity) {
  return `
    <nav class="career-guide-nav exam-guide-nav" aria-label="Exam guide sections">
      <a href="#exam-overview">Overview</a>
      <a href="#exam-eligibility">Eligibility</a>
      <a href="#exam-pattern">Pattern</a>
      <a href="#exam-syllabus">Syllabus</a>
      <a href="#exam-selection">Selection</a>
      <a href="#exam-outcomes">Outcomes</a>
      <a href="#exam-preparation">Preparation</a>
      <a href="#exam-cycle">Current cycle</a>
      <a href="#exam-faqs">Questions</a>
    </nav>
    ${renderExamDecisionActions(entity)}
    ${renderExamSection('exam-overview', 'What this exam is for', entity.overview || entity.summary || entity.description, 'direct')}
    ${renderExamEligibility(entity)}
    ${renderExamPattern(entity)}
    ${renderExamSyllabus(entity)}
    ${renderExamSection('exam-selection', 'Selection process', entity.selectionProcess)}
    ${renderExamOutcomes(entity)}
    ${renderExamPreparation(entity)}
    ${renderExamCycle(entity)}
    ${renderExamRelated(entity)}
    ${renderExamFaqs(entity)}
    ${renderSources(entity)}
  `;
}

function renderExamEligibility(entity) {
  const value = entity.eligibilityFramework || entity.eligibility;
  if (!value) return '';
  return `<section class="seo-section" id="exam-eligibility"><h2>Eligibility: who can apply</h2>${renderValue(value)}</section>`;
}

function renderExamPattern(entity) {
  const pattern = entity.patternFramework || entity.examPattern;
  if (!pattern) return '';
  return `<section class="seo-section" id="exam-pattern"><h2>Exam pattern and stages</h2>${renderValue(pattern)}</section>`;
}

function renderExamSyllabus(entity) {
  const syllabus = entity.syllabusFramework || entity.syllabus;
  if (!syllabus) return '';
  return `<section class="seo-section" id="exam-syllabus"><h2>Syllabus and subjects</h2>${renderValue(syllabus)}</section>`;
}

function renderExamOutcomes(entity) {
  const outcomes = entity.admissionOrRecruitmentOutcomes || entity.admissionOptions;
  if (!outcomes) return '';
  return `<section class="seo-section" id="exam-outcomes"><h2>What happens after the result</h2>${renderValue(outcomes)}</section>`;
}

function renderExamPreparation(entity) {
  const value = entity.preparation || entity.preparationTips;
  if (!value) return '';
  return `<section class="seo-section" id="exam-preparation"><h2>How to prepare</h2>${renderValue(value)}</section>`;
}

function renderRecordedCycle(cycle) {
  const text = value => typeof value === 'string' || typeof value === 'number' ? escapeHtml(String(value)) : '';
  const application = cycle.application || {};
  const dates = Object.entries(cycle.dates || {}).flatMap(([key,records]) =>
    [records].flat().filter(record=>record?.value).map(record =>
      '<li><strong>'+text(toDisplayTitle(key))+'</strong> · '+text(record.value)+'</li>'));
  const fees = (application.fees || []).map(fee =>
    '<li>'+[fee.category,fee.amount,fee.note].map(text).filter(Boolean).join(' · ')+'</li>');
  const docs = (application.documents || []).filter(item=>text(item)).map(item=>'<li>'+text(item)+'</li>');
  const group = (heading,items) => items.length ?
    '<h3>'+heading+'</h3><ul class="seo-list">'+items.join('')+'</ul>' : '';
  const sources = (cycle.sources || []).filter(s=>/^https:\/\//i.test(s.url)).map(s=>
    '<li><a href="'+text(s.url)+'" rel="noopener noreferrer" target="_blank">'+text(s.name || s.url)+'</a></li>');
  return '<div class="seo-card"><h3>'+text(cycle.cycle)+' · Checked '+text(cycle.lastVerifiedAt)+'</h3>'+
    '<p>These details refer to the recorded session. Check the latest notice before applying or paying a fee.</p>'+
    group('Recorded dates', dates)+group('Application fees for this session',fees)+group('Documents',docs)+
    group('Session notices',sources)+'</div>';
}

export function renderExamCycle(entity) {
  const policy = entity.cyclePolicy;
  const cycle = entity.currentCycleRecord;
  if (!policy && !cycle) return '';
  return `<section class="seo-section" id="exam-cycle"><h2>Current cycle and changing information</h2>
    ${cycle ? renderRecordedCycle(cycle) : '<p class="seo-muted">No exact annual cycle record is published in this stable guide. Use the responsible official authority for current dates, fees, application windows, admit cards and results.</p>'}
    ${policy ? renderValue(cycle ? policy.summary : policy) : ''}
  </section>`;
}

function renderExamRelated(entity) {
  const related = normalizeArray(entity.relatedExams);
  if (!related.length) return '';
  return `<section class="seo-section"><h2>Related exams to compare</h2><div class="seo-chip-list">${related.map(value => `<span class="seo-chip">${escapeHtml(typeof value === 'string' ? value : value?.name || value?.title || '')}</span>`).join('')}</div></section>`;
}

function renderExamFaqs(entity) {
  const faqs = normalizeArray(entity.faqs).filter(faq => faq && typeof faq === 'object' && faq.question && faq.answer);
  if (!faqs.length) return '';
  return `<section class="seo-section" id="exam-faqs"><h2>Student questions about this exam</h2>${faqs.map(faq => `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`).join('')}</section>`;
}

function renderExamSection(id, title, value, mode = 'auto') {
  if (!value) return '';
  if (mode === 'direct') return `<section class="seo-section" id="${escapeHtml(id)}"><h2>${escapeHtml(title)}</h2><div class="seo-direct">${renderValue(value)}</div></section>`;
  return `<section class="seo-section" id="${escapeHtml(id)}"><h2>${escapeHtml(title)}</h2>${renderValue(value)}</section>`;
}

function courseDocumentTitle(entity) {
  const title = getEntityTitle(entity);
  return `${title} Course in India | ${SEO_CONFIG.siteName}`;
}

function courseMetaDescription(entity) {
  const title = getEntityTitle(entity);
  return truncateMetaDescription(`${title} course in India: eligibility, duration, subjects, entrance routes, admission process, career options and regulation.`);
}

function courseEvidenceLabel(entity) {
  if (entity.courseSpecificity === 'framework-only' || /is a source-backed Indian course guide anchored to/.test(entity.overview || '')) return 'Framework overview';
  if (entity.courseSpecificity === 'programme-reviewed') return entity.programmeExampleLabel || 'Public-institution programme example';
  return 'Course guide';
}

function truncateMetaDescription(value, maxLength = 160) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  const clipped = text.slice(0, maxLength - 3).replace(/\s+\S*$/, '').trim();
  return `${clipped}...`;
}

function renderCoursePage(entity) {
  const title = getEntityTitle(entity);
  const studyAreaLabel = courseCollectionGroups.find(([key]) => key === courseCollectionGroup(entity))?.[1] || 'Other study areas';
  const evidenceGaps = entity.evidenceReview?.status !== 'programme-reviewed' && Array.isArray(entity.evidenceReview?.missingEvidence) ? entity.evidenceReview.missingEvidence : [];
  return `
    ${courseEvidenceLabel(entity) === 'Framework overview' ? '<p class="course-depth-note"><strong>Framework overview.</strong> This guide summarises the wider qualification framework. Course-specific subjects, eligibility and career details still need a programme-level review. Use the linked official sources for your target institution.</p>' : ''}${entity.evidenceScope ? `\n    <p class="course-evidence-scope"><strong>Evidence scope.</strong> ${escapeHtml(entity.evidenceScope)}</p>` : ''}
    <div class="course-quick-facts"><div><span>Study level</span><strong>${escapeHtml(courseStudyLevel(entity))}</strong></div><div><span>Study area</span><strong>${escapeHtml(studyAreaLabel)}</strong></div><a href="#course-entry">Check eligibility and duration ↓</a></div>${evidenceGaps.length ? `\n    <details class="course-evidence-gaps"><summary>Evidence still needed</summary><ul>${evidenceGaps.map(gap => `<li>${escapeHtml(gap)}</li>`).join('')}</ul></details>` : ''}
    <nav class="career-guide-nav course-guide-nav" aria-label="Course questions">
      <a href="#course-what">What is it?</a>
      <a href="#course-fit">Fit / reconsider</a>
      <a href="#course-school">After Class 10/12</a>
      <a href="#course-entry">Eligibility</a>
      <a href="#course-study">What you study</a>
      <a href="#course-skills">Skills &amp; specialisations</a>
      <a href="#course-admission">Government route</a>
      <a href="#course-colleges">Government colleges</a>
      <a href="#course-careers">Careers</a>
      <a href="#course-future">Higher study</a>
      <a href="#course-alternatives">Alternatives</a>
      <a href="#course-counselor">Counselor check</a>
      <a href="#course-faqs">More questions</a>
    </nav>
    ${renderCourseDecisionActions(entity)}
    <section class="seo-section" id="course-what"><h2>What is ${escapeHtml(title)}?</h2><div class="seo-direct">${renderValue(sectionValue(entity, 'overview') || entity.summary || entity.description)}</div></section>
    ${renderCourseFit(entity)}
    ${renderCourseSchoolPath(entity)}
    ${renderCourseEntry(entity)}
    <section class="seo-section" id="course-study"><h2>What will I actually study in ${escapeHtml(title)}?</h2>${renderValue(sectionValue(entity, 'subjects'))}${entity.practicalTraining ? `<h3>Practical learning</h3><p>${escapeHtml(entity.practicalTraining)}</p>` : ''}</section>
    ${renderCourseSkillsAndSpecialisations(entity)}
    ${renderCourseAdmission(entity)}
    ${renderGovernmentCollegeRoute(entity)}
    <section class="seo-section" id="course-careers"><h2>What careers can ${escapeHtml(title)} lead to?</h2>${renderValue(sectionValue(entity, 'careerOptions'))}</section>
    ${renderCourseFuture(entity)}
    ${renderCourseAlternatives(entity)}
    ${renderCourseCounselorPrompts(entity)}
    <section class="seo-section" id="course-regulation"><h2>What should I verify about recognition or regulation?</h2>${renderValue(sectionValue(entity, 'regulation'))}</section>
    ${renderCourseFaqs(entity)}
    ${renderSources(entity)}
  `;
}

function renderCourseFit(entity) {
  const title = getEntityTitle(entity);
  const subjects = normalizeArray(sectionValue(entity, 'subjects')).map((item) => String(item || '')).filter(Boolean);
  const preview = subjects.slice(0, 4).join(', ');
  const answer = entity.fitGuidance || counselorFitGuidance(title, preview);
  const reconsider = entity.reconsiderGuidance || `Compare alternatives if the core subjects, learning style or day-to-day work connected with ${title} do not suit you, or if you are choosing mainly because of pressure, popularity or a perceived job outcome.`;
  return `<section class="seo-section" id="course-fit"><h2>Who should consider ${escapeHtml(title)}?</h2>
    <div class="seo-direct"><p>${escapeHtml(answer)}</p></div>
    <h3>When should I reconsider or compare alternatives?</h3>
    <p>${escapeHtml(reconsider)}</p>
  </section>`;
}

function renderCourseEntry(entity) {
  const title = getEntityTitle(entity);
  const eligibility = sectionValue(entity, 'eligibility');
  const duration = sectionValue(entity, 'duration');
  if (!eligibility && !duration) return '';
  return `<section class="seo-section" id="course-entry"><h2>What eligibility do I need for ${escapeHtml(title)}, and how long does it take?</h2>
    ${eligibility ? `<h3>Eligibility</h3>${renderValue(eligibility)}` : ''}
    ${duration ? `<h3>Duration</h3>${renderValue(duration)}` : ''}
  </section>`;
}

function renderCourseSchoolPath(entity) {
  const title = getEntityTitle(entity);
  const pathway = entity.schoolPathway && typeof entity.schoolPathway === 'object' ? entity.schoolPathway : {};
  const after10 = normalizeArray(pathway.afterClass10).filter(Boolean);
  const classSubjects = normalizeArray(pathway.class11And12Subjects).filter(Boolean);
  const after12 = normalizeArray(pathway.afterClass12Routes).filter(Boolean);
  const maths = entity.mathematicsRequirement || '';
  const biology = entity.biologyRequirement || '';
  return `<section class="seo-section" id="course-school"><h2>What should I plan after Class 10 and 12 for ${escapeHtml(title)}?</h2>
    ${after10.length ? `<h3>After Class 10</h3>${renderValue(after10)}` : ''}
    ${classSubjects.length ? `<h3>Class 11–12 subject check</h3>${renderValue(classSubjects)}` : ''}
    ${maths ? `<h3>Is Mathematics required?</h3><p>${escapeHtml(String(maths))}</p>` : ''}
    ${biology ? `<h3>Is Biology required?</h3><p>${escapeHtml(String(biology))}</p>` : ''}
    ${after12.length ? `<h3>After Class 12</h3>${renderValue(after12)}` : ''}
  </section>`;
}

function renderCourseSkillsAndSpecialisations(entity) {
  const title = getEntityTitle(entity);
  const skills = normalizeArray(entity.skills).filter(Boolean);
  const specialisations = normalizeArray(entity.specialisations || entity.specializations).filter(Boolean);
  const guidance = entity.specialisationGuidance || entity.specializationGuidance || '';
  return `<section class="seo-section" id="course-skills"><h2>Which skills and specialisations matter in ${escapeHtml(title)}?</h2>
    ${skills.length ? `<h3>Skills to build</h3>${renderValue(skills)}` : ''}
    ${specialisations.length ? `<h3>Verified specialisations / tracks</h3>${renderValue(specialisations)}` : ''}
    ${guidance ? `<h3>How to verify specialisations</h3><p>${escapeHtml(String(guidance))}</p>` : ''}
  </section>`;
}

function renderCourseCounselorPrompts(entity) {
  const title = getEntityTitle(entity);
  const prompts = normalizeArray(entity.counselorPrompts || entity.counsellorPrompts).filter(Boolean);
  if (!prompts.length) return '';
  return `<section class="seo-section" id="course-counselor"><h2>Questions to discuss with a counselor before choosing ${escapeHtml(title)}</h2>
    ${renderValue(prompts)}
  </section>`;
}

function renderCourseAdmission(entity) {
  const title = getEntityTitle(entity);
  const process = sectionValue(entity, 'admissionProcess');
  const publicExams = filterGovernmentExamLabels(sectionValue(entity, 'entranceExams'));
  return `<section class="seo-section" id="course-admission"><h2>How can I get admission to ${escapeHtml(title)} through government/public routes?</h2>
    <p class="seo-muted">${escapeHtml(publicEducationPolicyText())}</p>
    ${process ? `<h3>How admission generally works</h3>${renderValue(process)}` : ''}
    <h3>Government/public entrance routes to check</h3>
    ${publicExams.length ? renderValue(publicExams) : '<p>Check the current central, state or public-institution admission authority for this course. Scholyn does not list private-university entrance tests.</p>'}
  </section>`;
}

function renderGovernmentCollegeRoute(entity) {
  const title = getEntityTitle(entity);
  const verification = sectionValue(entity, 'collegesOffering');
  const courseId = entity.id || entity.slug || '';
  return `<section class="seo-section" id="course-colleges"><h2>Which government/public institutions list ${escapeHtml(title)}?</h2>
    <div class="seo-direct"><p>These are programme-name matches in government/public institution records, not proof of a government teaching campus. A public university may list an affiliated college's programme. Confirm the exact teaching campus, its ownership, recognition and current admission availability before choosing.</p></div>
    <div id="courseGovernmentInstitutions" data-course-id="${escapeHtml(courseId)}" data-course-name="${escapeHtml(title)}">
      <div class="government-college-count"><strong id="courseGovernmentInstitutionCount">—</strong><span>public-institution programme records</span></div>
      <p id="courseGovernmentInstitutionStatus" class="seo-muted">Loading exact programme-name matches…</p>
      <div id="courseGovernmentInstitutionGrid" class="government-college-grid" aria-live="polite"></div>
      <button id="courseGovernmentInstitutionMore" class="government-college-more" type="button" hidden>Show all programme records</button>
    </div>
    ${verification ? `<h3>How to verify the route</h3>${renderValue(verification)}` : ''}
    <p><a class="seo-chip" href="/institutions/">Explore all government/public institutions</a></p>
  </section>`;
}

function renderCourseFuture(entity) {
  const title = getEntityTitle(entity);
  const future = sectionValue(entity, 'futureScope');
  const higherStudies = entity.higherStudies || entity.higherStudyOptions;
  if (!future && !higherStudies) return '';
  return `<section class="seo-section" id="course-future"><h2>Higher study and future scope after ${escapeHtml(title)}</h2>
    ${higherStudies ? `<h3>Higher-study options</h3>${renderValue(higherStudies)}` : ''}
    ${future ? `<h3>Future scope</h3>${renderValue(future)}` : ''}
  </section>`;
}

function renderCourseAlternatives(entity) {
  const title = getEntityTitle(entity);
  const profile = counselorAlternativeProfile(title);
  const alternatives = entity.alternatives || entity.relatedCourses || profile.alternatives;
  return `<section class="seo-section" id="course-alternatives"><h2>What if ${escapeHtml(title)} is not the right fit for me?</h2>
    <div class="seo-direct">${profile.html}</div>
    ${alternatives ? `<h3>Related course alternatives</h3>${renderValue(alternatives)}` : ''}
  </section>`;
}

function counselorFitGuidance(title, subjectPreview = '') {
  const t = String(title || '');
  const suffix = subjectPreview ? ` The actual syllabus includes areas such as ${subjectPreview}, so read those subjects before deciding.` : '';

  if (/(?:engineering|b\.?tech|bachelor of technology)/i.test(t)) return 'Consider this route if you enjoy solving technical problems and are comfortable learning through Mathematics, science, computing, design or branch-specific practical work. Do not choose Engineering only because you studied PCM or because the degree is popular.' + suffix;
  if (/(?:mbbs|medicine|surgery|medical|md |ms |radiology|anaesth|psychiat|paediat|dermat|pathology|physiology|anatomy)/i.test(t)) return 'Consider this route if you are genuinely interested in human health, Biology and evidence-based clinical learning, and you are prepared for a demanding training pathway with substantial responsibility. Do not choose it only because “doctor” sounds prestigious.' + suffix;
  if (/(?:bds|mds|dental|dentistry|orthodont|periodont|endodont|prosthodont)/i.test(t)) return 'Consider this route if you like Biology, patient care and precise hands-on clinical work, especially work involving oral health. It suits students who can combine scientific learning with patience, fine motor skills and long professional training.' + suffix;
  if (/(?:bams|ayurveda|bums|unani|siddha|sowa-rigpa|bhms|homoeopath)/i.test(t)) return 'Consider this route if you specifically want to study the relevant Indian-system or homoeopathic medical framework and are comfortable with a professional healthcare curriculum. Compare the actual curriculum and career regulations rather than treating it as a generic substitute for another medical degree.' + suffix;
  if (/(?:pharm|pharmacy)/i.test(t)) return 'Consider this route if medicines, Chemistry, Biology, formulation, quality, regulation or patient-facing pharmacy work interest you. It is a better fit when you are curious about how medicines are developed, tested, supplied or used—not simply because you want a healthcare degree.' + suffix;
  if (/(?:nursing|physiotherapy|occupational therapy|optometry|medical laboratory|radiology|radiotherapy|dialysis|operation theatre|cardiac care|physician assistant|health information|emergency and trauma|nutrition and dietetics)/i.test(t)) return 'Consider this route if you want practical healthcare work and are comfortable learning through clinical, laboratory or patient-facing training. The exact profession matters, so compare what the day-to-day work actually looks like before choosing an allied-health course.' + suffix;
  if (/(?:veterinary|bvsc|mvsc|animal nutrition|animal genetics|poultry|livestock)/i.test(t)) return 'Consider this route if you are interested in animal health, Biology and field or clinical work, and you are comfortable working with animals in practical settings. It should be chosen for genuine interest in veterinary or animal-science work, not only as an alternative to human medicine.' + suffix;
  if (/(?:agriculture|horticulture|fisheries|forestry|sericulture|dairy|food technology|community science)/i.test(t)) return 'Consider this route if you are interested in food systems, plants, natural resources, rural innovation, environment, production or applied biological science. Many of these courses involve field, laboratory or industry work rather than only classroom study.' + suffix;
  if (/(?:b\.ed|m\.ed|elementary education|preschool education|physical education|teacher|education)/i.test(t)) return 'Consider this route if you enjoy explaining ideas, working with learners and helping people develop over time. Teaching-related courses suit students who value communication, patience, subject understanding and repeated practice—not only those looking for a “safe” qualification.' + suffix;
  if (/(?:hospitality|hotel|food production|front office|housekeeping|bakery|patisserie|food & beverage|food and beverage)/i.test(t)) return 'Consider this route if you enjoy service, people, operations, food, travel or fast-moving practical environments. Hospitality rewards communication, discipline and comfort with real-time problem solving; compare the actual operational work before choosing it for the lifestyle image alone.' + suffix;
  if (/(?:law|llb|legal)/i.test(t)) return 'Consider this route if you enjoy reading, argument, writing, current affairs, rules and structured reasoning. Law is a strong fit for students who can work patiently with language and evidence; do not choose it only because courtroom work looks exciting.' + suffix;
  if (/(?:architecture|b\.arch|barch)/i.test(t)) return 'Consider this route if you enjoy spaces, buildings, drawing, design and problem-solving and are willing to combine creativity with technical and mathematical work. Architecture is not simply “drawing buildings”; the studio workload and technical subjects matter.' + suffix;
  if (/(?:computer science|bca|computing|software|artificial intelligence|data science|cyber security|information technology)/i.test(t)) return 'Consider this route if you enjoy computers, logical problem-solving and learning how software or digital systems work. You do not need to arrive as an expert coder, but you should be willing to practise regularly and debug problems rather than only use technology as a consumer.' + suffix;
  if (/(?:design|fashion|animation|interior|visual|graphic|product design|interaction)/i.test(t)) return 'Consider this route if you enjoy creating, observing users, improving ideas through feedback and producing visible project outcomes. Design suits students who prefer making and problem-solving through projects, not only those who can draw well.' + suffix;

  return 'Consider this course if its actual subjects, learning style and career environments match what you enjoy doing repeatedly. Do not choose it only because the title is popular, someone else recommended it, or it appears to have good jobs.' + suffix;
}

function counselorAlternativeProfile(title) {
  const t = String(title || '');
  if (/(?:engineering|b\.?tech|bachelor of technology)/i.test(t)) return {
    html: '<p><strong>If Maths is the part you do not want:</strong> first identify what attracted you to Engineering. If it is computers and software, compare BCA or B.Sc Computer Science where your Class 12 subjects meet the university\'s eligibility. If it is creating products, interfaces or visual experiences, explore Design. If it is business plus technology, compare management or technology-oriented business routes. These are alternatives to the Engineering pathway, not equivalent replacements for a B.Tech degree.</p><p>Do not decide only from “I am weak in Maths.” Ask whether you dislike Mathematics itself, need more practice, or simply have stronger interests elsewhere.</p><div class="seo-chip-list"><a class="seo-chip" href="/courses/bca/">Explore BCA</a><a class="seo-chip" href="/courses/bsc-computer-science/">Explore B.Sc Computer Science</a><a class="seo-chip" href="/careers/design/">Explore Design</a></div>',
    alternatives: ['BCA for a non-Engineering computing route', 'B.Sc Computer Science where eligibility fits', 'Design for product, interface or creative problem-solving interests', 'Science or business-technology routes depending on the interest that originally attracted you to Engineering']
  };
  if (/(?:mbbs|medicine|surgery|medical|md |ms )/i.test(t)) return {
    html: '<p>If you like Biology and healthcare but do not want this exact medical route, separate the interest in <strong>healthcare</strong> from the interest in becoming a doctor. Allied health, Nursing, Pharmacy, Life Sciences and Public Health can lead to very different kinds of work. Compare patient contact, training length and professional responsibility before switching.</p>',
    alternatives: ['Nursing or allied-health programmes for more focused clinical roles', 'Pharmacy for medicines and pharmaceutical science', 'Life-science programmes for laboratory or research interests', 'Public-health pathways for population and health-systems interests']
  };
  if (/(?:bds|mds|dental|dentistry)/i.test(t)) return {
    html: '<p>If oral-health clinical work does not appeal to you, ask what attracted you to Dentistry: healthcare, Biology, precise hand skills or professional practice. Depending on the answer, compare Medicine, Allied Health, Pharmacy or Life Sciences rather than choosing another health degree blindly.</p>',
    alternatives: ['Medicine where eligibility and interest fit', 'Allied-health programmes', 'Pharmacy', 'Life-science or biomedical routes']
  };
  if (/(?:pharm|pharmacy)/i.test(t)) return {
    html: '<p>If medicines interest you but this Pharmacy route does not, compare whether you prefer <strong>patient care, laboratory science, pharmaceutical industry or biological research</strong>. That distinction can point toward Allied Health, Chemistry, Biotechnology, Life Sciences or another recognised Pharmacy qualification.</p>',
    alternatives: ['Allied Health for patient-facing clinical work', 'Chemistry or Life Sciences for laboratory science', 'Biotechnology for biological applications', 'Another recognised Pharmacy qualification at the appropriate level']
  };
  if (/(?:nursing|physiotherapy|occupational therapy|optometry|medical laboratory|radiology|radiotherapy|dialysis|operation theatre|cardiac care|physician assistant|emergency and trauma)/i.test(t)) return {
    html: '<p>If you want healthcare but not this exact clinical role, compare the work itself: direct patient care, rehabilitation, diagnostics, imaging, laboratory work and medicines are very different daily environments. Choose the profession first, then the degree.</p>',
    alternatives: ['Other allied-health professions with a different day-to-day role', 'Nursing for broader patient-care responsibilities', 'Pharmacy for medicines-focused work', 'Life Sciences or Public Health for less patient-facing routes']
  };
  if (/(?:veterinary|bvsc|mvsc|animal|poultry|livestock)/i.test(t)) return {
    html: '<p>If you like Biology or animals but not veterinary clinical work, compare animal science, Agriculture, Fisheries, Forestry, Life Sciences or environmental pathways. Liking animals is not by itself enough reason to choose a professional veterinary course.</p>',
    alternatives: ['Agriculture or animal-science routes', 'Fisheries or Forestry', 'Life Sciences', 'Environmental or food-system pathways']
  };
  if (/(?:agriculture|horticulture|fisheries|forestry|sericulture|dairy|food technology|community science)/i.test(t)) return {
    html: '<p>If this course feels too specialised, identify whether your real interest is <strong>plants, animals, food, environment, technology or rural business</strong>. Then compare the neighbouring public courses in that direction rather than staying in a field only because you took Biology.</p>',
    alternatives: ['Agriculture or Horticulture for crop and plant systems', 'Food Technology or Dairy Technology for industry and processing', 'Forestry or environmental routes for natural resources', 'Life Sciences for broader biological study']
  };
  if (/(?:b\.ed|m\.ed|elementary education|preschool education|physical education|teacher|education)/i.test(t)) return {
    html: '<p>If you like your subject but not classroom teaching, you may prefer a subject degree, research, content, communication or another profession using the same knowledge. If you like helping students but not this age group or teaching format, compare counselling, psychology or another education pathway.</p>',
    alternatives: ['A subject-specialist degree in the field you want to study deeply', 'Psychology or counselling-related study where eligible', 'Communication or educational-content pathways', 'Another recognised teacher-education route for a different learner stage']
  };
  if (/(?:hospitality|hotel|food production|front office|housekeeping|bakery|patisserie|food & beverage|food and beverage)/i.test(t)) return {
    html: '<p>If you like people and travel but not hotel operations, compare Tourism, Management, Events or service-business pathways. If food is the real interest, compare culinary or food-production routes instead of choosing a broad hospitality course.</p>',
    alternatives: ['Tourism and travel pathways', 'Business or management programmes', 'Event-management pathways', 'Culinary, bakery or food-production specialisations']
  };
  if (/(?:law|llb|legal)/i.test(t)) return {
    html: '<p>If you like current affairs and social issues but not dense legal reading, compare Political Science, Public Policy, Economics, Management or Journalism. If you like argument and writing but not legal practice, communication-focused routes may fit better.</p>',
    alternatives: ['Political Science or Public Policy', 'Economics or Management', 'Journalism and Communication', 'Social-science routes connected with the issues you care about']
  };
  if (/(?:architecture|b\.arch|barch)/i.test(t)) return {
    html: '<p>If you like creativity but do not want the technical, mathematical and studio demands of Architecture, compare Product Design, Interior Design, Communication Design or other creative pathways. If structures and construction interest you more than design studios, Civil Engineering may fit better.</p>',
    alternatives: ['Product or Interior Design', 'Communication or Interaction Design', 'Urban or planning-related pathways where eligible', 'Civil Engineering for a stronger structures/infrastructure focus']
  };
  if (/(?:computer science|bca|computing|software|artificial intelligence|data science|cyber security|information technology)/i.test(t)) return {
    html: '<p>If you like technology but not coding-heavy study, compare Design, digital business, analytics or technology-management routes. If you like coding but not this exact degree structure, compare BCA, B.Sc Computer Science and Engineering pathways according to your Class 12 subjects and Mathematics comfort.</p>',
    alternatives: ['BCA', 'B.Sc Computer Science', 'Engineering/computing routes where eligibility fits', 'Design or business-technology pathways for less coding-centred interests']
  };
  return {
    html: `<p>If ${escapeHtml(t)} does not fit the subjects you enjoy, your eligibility or the kind of work you want, do not force the route. Identify what attracted you to it—subject, career, lifestyle, creativity, technology or helping people—and compare courses that use that same interest in a different way.</p>`,
    alternatives: []
  };
}

function renderCourseFaqs(entity) {
  const faqs = uniqueCourseFaqs(entity?.faqs || entity?.faq || []);
  if (!faqs.length) return '';
  return `<section class="seo-section" id="course-faqs"><h2>What else do students ask about this course?</h2>${faqs.map((faq) =>
    `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`
  ).join('')}</section>`;
}

function uniqueCourseFaqs(value) {
  const faqs = normalizeArray(value).filter((faq) => faq && typeof faq === 'object');
  const seenQuestions = new Set();
  const seenAnswers = new Set();
  const output = [];
  for (const faq of faqs) {
    const question = String(faq.question || faq.title || '').replace(/\s+/g, ' ').trim();
    const answer = String(faq.answer || faq.response || '').replace(/\s+/g, ' ').trim();
    if (!question || !answer) continue;
    const questionKey = question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const answerKey = answer.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestions.has(questionKey) || seenAnswers.has(answerKey)) continue;
    seenQuestions.add(questionKey);
    seenAnswers.add(answerKey);
    output.push({ question, answer });
  }
  return output;
}

function careerDocumentTitle(entity) {
  const title = getEntityTitle(entity);
  return `${title} Career in India | ${SEO_CONFIG.siteName}`;
}

function careerMetaDescription(entity) {
  const title = getEntityTitle(entity);
  return `Explore ${title} in India: subjects, education path, daily work, skills, salary context, progression and future scope.`;
}

const CAREER_WEAK_GUIDANCE = /check (?:the )?(?:exact|current|selected)|depends on (?:the )?(?:course|programme|employer|route)|not a universal requirement|varies by (?:programme|employer|institution)|where applicable|verify any employer|preserve entry to the recognised/i;

function usefulCareerText(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text && !CAREER_WEAK_GUIDANCE.test(text) ? text : '';
}

function renderCareerPage(entity) {
  return `
    <nav class="career-guide-nav" aria-label="Career guide sections">
      <a href="#career-fit">Fit</a>
      <a href="#career-path">School &amp; study path</a>
      <a href="#career-work">Work</a>
      <a href="#career-skills">Skills</a>
      <a href="#career-progression">Progression</a>
      <a href="#career-future">Future</a>
      <a href="#career-faqs">Questions</a>
    </nav>
    ${renderCareerDecisionActions(entity)}
    ${renderSection('Overview', entity?.summary?.overview || entity.overview || entity.description, 'direct')}
    ${renderCareerFit(entity)}
    ${renderCareerSchoolPath(entity)}
    ${renderCareerEducation(entity)}
    ${renderCareerWork(entity)}
    ${renderCareerSkills(entity)}
    ${renderCareerSalary(entity)}
    ${renderCareerEnvironment(entity)}
    ${renderCareerEmployment(entity)}
    ${renderCareerProgression(entity)}
    ${renderCareerReality(entity)}
    ${renderCareerFuture(entity)}
    ${renderCareerComparisons(entity)}
    ${renderCareerFaqs(entity)}
    ${renderSources(entity)}
  `;
}

// Navigation is based on the published entity and explicit link graph only.
// Automatic-context links are deliberately excluded from qualification claims.
function explicitJourneyLinks(entity, kinds) {
  return normalizeArray(entity?._relatedLinks)
    .filter(link => link && kinds.includes(link.relationship) && typeof link.href === 'string')
    .filter(link => /^\/(?:careers|courses|exams)\/[a-z0-9-]+\/$/.test(link.href))
    .slice(0, 4);
}

function renderCareerDecisionActions(entity) {
  const title = getEntityTitle(entity);
  const domain = typeof entity?.domain === 'object'
    ? entity.domain?.id
    : entity?.domain || entity?.domainId || '';
  const params = new URLSearchParams();
  if (domain && /^[a-z0-9-]+$/.test(domain)) params.set('careerDomain', domain);
  params.set('careerName', title);
  const roleSlug = String(entity?.slug || entity?.id || '');
  if (/^[a-z0-9-]+$/.test(roleSlug)) params.set('career', roleSlug);
  params.set('from', 'career-profile');
  const scopedCourseUrl = '/courses/' + (params.toString() ? '?' + params.toString() : '');
  const courses = explicitJourneyLinks(entity, ['relatedCourses']);
  const exams = explicitJourneyLinks(entity, ['relatedExams', 'entranceExams']);
  const link = (href, label) => `<a class="seo-chip" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
  return `<section class="seo-section scholyn-next-steps" aria-label="Next steps for this career">
    <h2>Next steps for ${escapeHtml(title)}</h2>
    <p>Start with the role above. Then compare the actual qualifications and entrance routes. A course match is a study option, not a guarantee that it qualifies you for every employer or licence.</p>
    <div class="seo-chip-list">
      ${courses.length
        ? courses.map(item => link(withCareerCourseReturn(item.href, entity, 'careers'), 'Course: ' + item.label)).join('')
        : link(scopedCourseUrl, 'Explore related study areas')}
      ${exams.length
        ? exams.map(item => link(item.href, 'Exam: ' + item.label)).join('')
        : link('/exams/', 'Browse entrance exams')}
      ${link('/universities/', 'Find public institutions')}
      ${link('/careers/', 'Compare other careers')}
    </div>
    ${!courses.length ? '<p class="seo-muted">An exact course-to-career qualification link is not yet verified here; explore the study area and check the individual course guidance.</p>' : ''}
  </section>`;
}

function renderCourseDecisionActions(entity) {
  const title = getEntityTitle(entity);
  const careers = explicitJourneyLinks(entity, ['relatedCareers']);
  const exams = explicitJourneyLinks(entity, ['relatedExams', 'entranceExams']);
  const anchor = (href, label) => `<a class="seo-chip" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
  return `<section class="seo-section scholyn-next-steps" aria-label="Next steps for this course">
    <h2>Plan beyond ${escapeHtml(title)}</h2>
    <p>Choose a career outcome, verify its eligibility or licence, then find the public entrance and programme route.</p>
    <div class="seo-chip-list">
      ${careers.length
        ? careers.map(item => anchor(item.href, 'Career: ' + item.label)).join('')
        : anchor('/careers/', 'Explore career profiles')}
      ${exams.length
        ? exams.map(item => anchor(item.href, 'Exam: ' + item.label)).join('')
        : anchor('/exams/', 'Compare entrance exams')}
      ${anchor('#course-colleges', 'Find programme records')}
    </div>
    ${!careers.length ? '<p class="seo-muted">An exact professional outcome is not linked from this course yet. Browse careers and verify the qualification requirement for the specific role.</p>' : ''}
  </section>`;
}

function renderExamDecisionActions(entity) {
  const careers = explicitJourneyLinks(entity, ['relatedCareers']);
  const courses = explicitJourneyLinks(entity, ['relatedCourses']);
  const anchor = (href, label) => `<a class="seo-chip" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
  return `<section class="seo-section scholyn-next-steps">
    <h2>What can this exam connect to?</h2>
    <p>Check the current official notification before treating an exam as an admission or recruitment requirement.</p>
    <div class="seo-chip-list">
      ${courses.length ? courses.map(item => anchor(item.href, 'Course: ' + item.label)).join('') : anchor('/courses/', 'Explore courses')}
      ${careers.length ? careers.map(item => anchor(item.href, 'Career: ' + item.label)).join('') : anchor('/careers/', 'Explore careers')}
      ${anchor('/universities/', 'Find public institutions')}
    </div>
  </section>`;
}

function renderCareerFit(entity) {
  const suited = cleanCareerList(entity?.fit?.suitedFor);
  const mayNotSuit = cleanCareerList(entity?.fit?.mayNotSuitIf);
  if (!suited.length && !mayNotSuit.length) return '';
  return `<section class="seo-section" id="career-fit"><h2>Who this career may suit</h2>
    ${suited.length ? `<h3>Good fit signals</h3>${renderCareerList(suited)}` : ''}
    ${mayNotSuit.length ? `<h3>Think twice if</h3>${renderCareerList(mayNotSuit)}` : ''}
  </section>`;
}

function renderCareerSchoolPath(entity) {
  const after10 = cleanCareerList(entity?.schoolPathway?.afterClass10);
  const classSubjects = cleanCareerList(entity?.schoolPathway?.class11And12Subjects);
  const after12 = cleanCareerList(entity?.schoolPathway?.afterClass12Routes);
  const streams = entity?.schoolPathway?.streamEligibility && typeof entity.schoolPathway.streamEligibility === 'object'
    ? Object.entries(entity.schoolPathway.streamEligibility).map(([key, value]) => [key, usefulCareerText(value)]).filter(([, value]) => value)
    : [];
  if (!after10.length && !classSubjects.length && !after12.length && !streams.length) return '';
  return `<section class="seo-section" id="career-path"><h2>After Class 10 and 12</h2>
    ${after10.length ? `<h3>After Class 10</h3>${renderCareerList(after10)}` : ''}
    ${classSubjects.length ? `<h3>Class 11–12 subjects</h3>${renderCareerList(classSubjects)}` : ''}
    ${streams.length ? `<h3>Stream flexibility</h3><div class="seo-card">${streams.map(([key,value]) => `<p><strong>${escapeHtml(toDisplayTitle(key))}:</strong> ${escapeHtml(String(value))}</p>`).join('')}</div>` : ''}
    ${after12.length ? `<h3>After Class 12</h3>${renderCareerList(after12)}` : ''}
  </section>`;
}

function renderCareerEducation(entity) {
  const education = entity?.education || {};
  const routes = normalizeArray(education.recommendedRoutes).filter(Boolean);
  const entrance = normalizeArray(education.entranceRoutes).filter(Boolean);
  const minimum = usefulCareerText(education.minimumQualification || entity.eligibility || '');
  const training = usefulCareerText(education.trainingAndLicensing || '');
  if (!minimum && !routes.length && !entrance.length && !training) return '';
  return `<section class="seo-section"><h2>Education and entry route</h2>
    ${minimum ? `<p><strong>Minimum / typical entry:</strong> ${escapeHtml(String(minimum))}</p>` : ''}
    ${routes.length ? `<h3>Recommended routes</h3><ul class="seo-list">${routes.map((route) => `<li>${careerRouteText(route)}</li>`).join('')}</ul>` : ''}
    ${entrance.length ? `<h3>Entrance or selection routes</h3><ul class="seo-list">${entrance.map((route) => `<li>${careerRouteText(route)}</li>`).join('')}</ul>` : ''}
    ${training ? `<p><strong>Training / licensing:</strong> ${escapeHtml(String(training))}</p>` : ''}
  </section>`;
}

function renderCareerWork(entity) {
  const responsibilities = cleanCareerList(entity?.work?.responsibilities || entity.dailyWork);
  const projects = cleanCareerList(entity?.work?.commonProjects);
  const deliverables = cleanCareerList(entity?.work?.deliverables);
  if (!responsibilities.length && !projects.length && !deliverables.length) return '';
  return `<section class="seo-section" id="career-work"><h2>What the work is actually like</h2>
    ${responsibilities.length ? renderCareerList(responsibilities) : ''}
    ${projects.length ? `<h3>Typical projects or assignments</h3>${renderCareerList(projects)}` : ''}
    ${deliverables.length ? `<h3>What you may be responsible for producing</h3>${renderCareerList(deliverables)}` : ''}
  </section>`;
}

function renderCareerSkills(entity) {
  const skillProfile = entity?.skillProfile || {};
  const groups = [
    ['Technical skills', skillProfile.technical || entity.skills],
    ['Core knowledge', skillProfile.coreKnowledge],
    ['People / professional skills', skillProfile.softSkills],
    ['Digital tools', skillProfile.digitalTools],
    ['Skills becoming more important', skillProfile.emergingSkills]
  ].map(([label, values]) => [label, cleanCareerList(values)]).filter(([, values]) => values.length);
  if (!groups.length) return '';
  return `<section class="seo-section" id="career-skills"><h2>Skills to build</h2>
    ${groups.map(([label, values]) => `<h3>${escapeHtml(label)}</h3>${renderCareerList(values)}`).join('')}
  </section>`;
}

function renderCareerSalary(entity) {
  const value = sectionValue(entity, 'salaryBenchmark') || entity.salaryBenchmark || entity.salary;
  if (!value) return '';
  return `<section class="seo-section"><h2>Salary context in India</h2><p class="seo-muted">Treat salary figures as planning context, not a guaranteed offer. Pay varies by city, employer, experience, specialisation and evidence quality.</p>${renderValue(value)}</section>`;
}

function renderCareerEnvironment(entity) {
  const work = entity?.work || {};
  const environment = usefulCareerText(work.workEnvironment || entity.workEnvironment || '');
  const details = [
    ['Field / on-site work', work.fieldwork],
    ['Travel', work.travel],
    ['Shift or irregular hours', work.shiftWork],
    ['Remote work', work.remoteWork]
  ].filter(([, value]) => value);
  if (!environment && !details.length) return '';
  return `<section class="seo-section"><h2>Work environment</h2>
    ${environment ? `<p>${escapeHtml(String(environment))}</p>` : ''}
    ${details.length ? `<div class="seo-card">${details.map(([label,value]) => `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(String(value))}</p>`).join('')}</div>` : ''}
  </section>`;
}

function renderCareerEmployment(entity) {
  const employment = entity?.employment || {};
  const industries = cleanCareerList(employment.industries);
  const employers = cleanCareerList(employment.employerTypes);
  if (!industries.length && !employers.length) return '';
  return `<section class="seo-section"><h2>Where you can work</h2>
    ${industries.length ? `<h3>Industries</h3>${renderCareerList(industries)}` : ''}
    ${employers.length ? `<h3>Employer types</h3>${renderCareerList(employers)}` : ''}
  </section>`;
}

function renderCareerProgression(entity) {
  const progression = entity?.progression || {};
  const groups = [
    ['Entry roles', progression.entryRoles],
    ['Mid-career roles', progression.midCareerRoles],
    ['Senior roles', progression.seniorRoles],
    ['Specialist tracks', progression.specialistTracks]
  ].map(([label, values]) => [label, cleanCareerList(values)]).filter(([, values]) => values.length);
  if (!groups.length) return '';
  return `<section class="seo-section" id="career-progression"><h2>Career progression</h2>
    ${groups.map(([label, values]) => `<h3>${escapeHtml(label)}</h3>${renderCareerList(values)}`).join('')}
  </section>`;
}

function renderCareerReality(entity) {
  const reality = entity?.reality || {};
  const groups = [
    ['Advantages', reality.advantages],
    ['Challenges', reality.challenges],
    ['Entry barriers', reality.entryBarriers],
    ['Common misconceptions', reality.commonMisconceptions]
  ].map(([label, values]) => [label, cleanCareerList(values)]).filter(([, values]) => values.length);
  if (!groups.length) return '';
  return `<section class="seo-section"><h2>Career reality check</h2>
    ${groups.map(([label, values]) => `<h3>${escapeHtml(label)}</h3>${renderCareerList(values)}`).join('')}
  </section>`;
}

function renderCareerFuture(entity) {
  const future = entity?.future || {};
  const demand = usefulCareerText(future.demand || entity.futureScope || '');
  const growth = cleanCareerList(future.growingSpecialisations);
  const ai = usefulCareerText(future.aiImpact || entity.aiImpact || '');
  const aiSkills = cleanCareerList(future.skillsToBuildForAI);
  if (!demand && !growth.length && !ai && !aiSkills.length) return '';
  return `<section class="seo-section" id="career-future"><h2>Future outlook and AI</h2>
    ${demand ? `<h3>Future outlook</h3><p>${escapeHtml(String(demand))}</p>` : ''}
    ${growth.length ? `<h3>Areas that may grow</h3>${renderCareerList(growth)}` : ''}
    ${ai ? `<h3>How AI may change this career</h3><p>${escapeHtml(String(ai))}</p>` : ''}
    ${aiSkills.length ? `<h3>Skills to strengthen for an AI-shaped workplace</h3>${renderCareerList(aiSkills)}` : ''}
  </section>`;
}

function renderCareerComparisons(entity) {
  const comparisons = entity?.comparisons || {};
  const notes = cleanCareerList(comparisons.comparisonNotes);
  const similar = cleanCareerList(comparisons.similarCareers || entity.relatedCareers);
  if (!notes.length && !similar.length) return '';
  return `<section class="seo-section"><h2>Compare with similar careers</h2>
    ${notes.length ? renderCareerList(notes) : ''}
    ${similar.length ? `<p><strong>Also explore:</strong> ${similar.map((item) => escapeHtml(item)).join(', ')}</p>` : ''}
  </section>`;
}

function renderCareerFaqs(entity) {
  const faqs = uniqueCareerFaqs(entity?.faqs || entity?.faq || []);
  if (!faqs.length) return '';
  return `<section class="seo-section" id="career-faqs"><h2>Student questions about this career</h2>${faqs.map((faq) =>
    `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`
  ).join('')}</section>`;
}

function uniqueCareerFaqs(value) {
  const faqs = normalizeArray(value).filter((faq) => faq && typeof faq === 'object');
  const seenQuestions = new Set();
  const seenAnswers = new Set();
  const output = [];
  for (const faq of faqs) {
    const question = String(faq.question || faq.title || '').replace(/\s+/g, ' ').trim();
    const answer = String(faq.answer || faq.response || '').replace(/\s+/g, ' ').trim();
    if (!question || !answer) continue;
    const questionKey = question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const answerKey = answer.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestions.has(questionKey) || seenAnswers.has(answerKey)) continue;
    seenQuestions.add(questionKey);
    seenAnswers.add(answerKey);
    output.push({ question, answer });
  }
  return output;
}

function cleanCareerList(value) {
  const seen = new Set();
  const output = [];
  for (const item of normalizeArray(value)) {
    if (item === null || item === undefined) continue;
    const text = typeof item === 'string'
      ? item
      : item?.name || item?.title || item?.qualification || item?.note || '';
    const clean = String(text).replace(/\s+/g, ' ').trim();
    const key = clean.toLowerCase();
    if (!clean || CAREER_WEAK_GUIDANCE.test(clean) || seen.has(key)) continue;
    seen.add(key);
    output.push(clean);
  }
  return output;
}

function careerRouteText(route) {
  if (typeof route === 'string') return escapeHtml(route);
  const label = [route?.level, route?.qualification, route?.discipline, route?.name].filter(Boolean).join(' — ');
  const note = usefulCareerText(route?.notes || route?.note || '');
  return `${escapeHtml(label || 'Route')}${note ? `<br><span class="seo-muted">${escapeHtml(String(note))}</span>` : ''}`;
}

function renderCareerList(values) {
  return `<ul class="seo-list">${values.map((value) => `<li>${escapeHtml(value)}</li>`).join('')}</ul>`;
}

function renderComparisonPage(entity) {
  const leftTitle = entity?.pair?.left?.title || 'Option A';
  const rightTitle = entity?.pair?.right?.title || 'Option B';
  return `
    ${renderSection('Overview', sectionValue(entity, 'overview'), 'direct')}
    ${renderSection('Quick verdict', sectionValue(entity, 'quickVerdict'), 'direct')}
    ${renderComparisonTable(entity, leftTitle, rightTitle)}
    ${renderSection('Who each option may suit', sectionValue(entity, 'bestFor'))}
    ${renderSection('Cost and fees to verify', sectionValue(entity, 'cost'))}
    ${renderSection('Eligibility', sectionValue(entity, 'eligibility'))}
    ${renderSection('Career and next-step outcomes', sectionValue(entity, 'careerOutcomes'))}
    ${renderSection('Decision guide', sectionValue(entity, 'decisionGuide'))}
    ${renderFaqs(entity)}
    ${renderSources(entity)}
  `;
}

function renderComparisonTable(entity, leftTitle, rightTitle) {
  const rows = normalizeArray(entity?.comparisonTable).filter((row) => row && typeof row === 'object');
  if (!rows.length) return '';
  return `<section class="seo-section" id="comparison-table"><h2>Side-by-side comparison</h2>
    <div class="seo-table-wrap"><table class="seo-table">
      <thead><tr><th>Dimension</th><th>${escapeHtml(leftTitle)}</th><th>${escapeHtml(rightTitle)}</th><th>Why it matters</th></tr></thead>
      <tbody>${rows.map((row) => `<tr>
        <th>${escapeHtml(row.dimension || 'Decision point')}</th>
        <td>${renderValueInline(row[leftTitle] || '')}</td>
        <td>${renderValueInline(row[rightTitle] || '')}</td>
        <td>${renderValueInline(row.whyItMatters || '')}</td>
      </tr>`).join('')}</tbody>
    </table></div>
  </section>`;
}

function comparisonMetaDescription(entity) {
  const left = entity?.pair?.left?.title;
  const right = entity?.pair?.right?.title;
  const fallback = getMetaDescription(entity);
  if (!left || !right) return fallback;
  const text = `Compare ${left} vs ${right}: eligibility, route, focus, costs to verify, outcomes and who each option suits. Source-backed Scholyn guide.`;
  return text.length <= 160 ? text : `${text.slice(0, 157).replace(/\\s+\\S*$/, '')}...`;
}

function comparisonDocumentTitle(entity) {
  const title = getEntityTitle(entity);
  return `${title} Comparison | ${SEO_CONFIG.siteName}`;
}

function renderStandardEntityPage(type, entity) {
  const sections = SEO_CONFIG.collections[type].requiredSections || [];
  const visible = sections
    .filter((section) => !['overview', 'sources', 'officialLinks', 'faqs', 'coursesOffered'].includes(section))
    .map((section) => renderSection(toDisplayTitle(section), sectionValue(entity, section)))
    .join('\n');

  return `
    ${renderSection('Overview', sectionValue(entity, 'overview') || entity.summary || entity.description, 'direct')}
    ${['colleges', 'universities'].includes(type) ? renderCoursesOffered(entity) : ''}
    ${visible}
    ${renderFaqs(entity)}
    ${renderSources(entity, { allowBlank: ['colleges', 'universities'].includes(type) })}
  `;
}

function renderCoursesOffered(entity) {
  const courses = getCoursesOffered(entity);
  if (!courses.length) return '';
  const sharedFeeSource = entity.feeSource || entity.admissionProfile?.feeStructure?.sourceUrl;
  return `<section class="seo-section"><h2>Courses and programmes</h2><p class="seo-muted">This list reflects the information currently available in Scholyn. Confirm current availability with the institution.</p><div class="seo-table-wrap"><table class="seo-table"><thead><tr><th>Course</th><th>Level</th><th>Duration</th><th>Eligibility</th><th>Fee</th><th>Source</th></tr></thead><tbody>${courses.map((course) => {
    const fee = course.totalFee || course.annualFee || '-';
    const courseSource = course.courseSourceUrl ? `<a href="${escapeHtml(course.courseSourceUrl)}" rel="noopener" target="_blank">Course page</a>` : '<span class="seo-muted">-</span>';
    const feeSourceUrl = course.feeSourceUrl || sharedFeeSource;
    const feeSource = feeSourceUrl ? `<a href="${escapeHtml(feeSourceUrl)}" rel="noopener" target="_blank">Fee source</a>` : '<span class="seo-muted">-</span>';
    return `<tr><td>${escapeHtml(course.courseName)}</td><td>${escapeHtml(course.level || '-')}</td><td>${escapeHtml(course.duration || '-')}</td><td>${escapeHtml(course.eligibility || '-')}</td><td>${escapeHtml(fee)}</td><td>${courseSource}<br>${feeSource}</td></tr>`;
  }).join('')}</tbody></table></div>${renderSeoFeeStructure(entity.admissionProfile?.feeStructure)}</section>`;
}

function renderSeoFeeStructure(feeStructure) {
  if (!feeStructure || typeof feeStructure !== 'object') return '';
  const items = normalizeArray(feeStructure.items);
  const source = feeStructure.sourceUrl ? `<p><a href="${escapeHtml(feeStructure.sourceUrl)}" rel="noopener" target="_blank">Official fee table source</a></p>` : '';
  return `<div class="seo-card" style="margin-top:14px">${feeStructure.title ? `<h3>${escapeHtml(feeStructure.title)}</h3>` : ''}${feeStructure.note ? `<p>${escapeHtml(feeStructure.note)}</p>` : ''}${items.length ? `<ul class="seo-list">${items.map(renderSeoFeeItem).join('')}</ul>` : ''}${source}</div>`;
}

function renderSeoFeeItem(item) {
  const value = typeof item === 'string' ? { program: item } : item || {};
  const label = [value.program, value.amount].filter(Boolean).join(' - ') || renderValueInline(item);
  const details = [value.frequency, value.note].filter(Boolean).join(' | ');
  return `<li><strong>${escapeHtml(label)}</strong>${details ? `<br><span class="seo-muted">${escapeHtml(details)}</span>` : ''}</li>`;
}

function renderSection(title, value, mode = 'auto') {
  if (!value) return '';
  if (mode === 'html') return `<section class="seo-section"><h2>${escapeHtml(title)}</h2>${value}</section>`;
  if (mode === 'direct') return `<section class="seo-section"><h2>${escapeHtml(title)}</h2><div class="seo-direct">${renderValue(value)}</div></section>`;
  return `<section class="seo-section"><h2>${escapeHtml(title)}</h2>${renderValue(value)}</section>`;
}

function renderValue(value) {
  if (Array.isArray(value)) return `<ul class="seo-list">${value.map((item) => `<li>${renderValueInline(item)}</li>`).join('')}</ul>`;
  if (typeof value === 'object') {
    const rows = Object.entries(value || {}).filter(([, item]) => item !== null && item !== undefined && String(item).trim?.() !== '');
    if (!rows.length) return '';
    return `<div class="seo-card">${rows.map(([key, item]) => `<p><strong>${escapeHtml(toDisplayTitle(key))}:</strong> ${renderValueInline(item)}</p>`).join('')}</div>`;
  }
  return `<p>${escapeHtml(String(value))}</p>`;
}

function renderValueInline(value) {
  if (Array.isArray(value)) return value.map(renderValueInline).join(', ');
  if (typeof value === 'object') return escapeHtml(Object.values(value || {}).filter(Boolean).join(' - '));
  return escapeHtml(value);
}

function renderFaqs(entity) {
  const faqs = normalizeArray(entity.faqs || entity.faq || entity.relatedQuestions).filter(Boolean);
  if (!faqs.length) return '';
  return `<section class="seo-section"><h2>FAQs</h2>${faqs.map((faq) => {
    if (typeof faq === 'string') return `<details><summary>${escapeHtml(faq)}</summary></details>`;
    return `<details><summary>${escapeHtml(faq.question || faq.title || 'Question')}</summary>${renderValue(faq.answer || faq.response || '')}</details>`;
  }).join('')}</section>`;
}

function renderSources(entity, { allowBlank = false } = {}) {
  const sources = extractSources(entity);
  if (!sources.length) return allowBlank ? '' : '<section class="seo-section seo-source"><h2>Sources</h2><p class="seo-warning">This page should not be indexed until official source verification is added.</p></section>';
  return `<section class="seo-section seo-source"><h2>Sources</h2><ul class="seo-list">${sources.map((source) => {
    const label = source.name || source.url;
    return `<li><a href="${escapeHtml(source.url)}" rel="noopener" target="_blank">${escapeHtml(label)}</a>${source.sourceType ? ` <span class="seo-muted">(${escapeHtml(source.sourceType)})</span>` : ''}</li>`;
  }).join('')}</ul></section>`;
}

// Preserve the origin for all verified related course links, including the
// sidebar, so a student can return directly to their chosen career.
function withCareerCourseReturn(href, entity, type) {
  if (type !== 'careers' || !/^\/courses\/[a-z0-9-]+\/$/.test(href)) return href;
  const slug = String(entity?.slug || entity?.id || '');
  if (!/^[a-z0-9-]+$/.test(slug)) return href;
  const params = new URLSearchParams({
    fromCareer: slug,
    fromCareerName: getEntityTitle(entity)
  });
  return href + '?' + params.toString();
}

function renderRelatedLinks(entity, allCollections, type) {
  const fields = ['relatedCareers', 'relatedExams', 'relatedCourses', 'relatedColleges', 'relatedUniversities', 'relatedQuestions', 'courses', 'coursesOffered', 'entranceExams', 'examsAccepted', 'participatingInstitutions', 'comparisons'];
  const links = [];
  for (const link of normalizeArray(entity._relatedLinks)) {
    // Token-similarity "automatic-context" is not evidence of career,
    // course or admission eligibility. Do not imply it is a verified route.
    if (link?.relationship === 'automatic-context') continue;
    if (link?.label && link?.href && isAllowedRelatedHref(link.href, allCollections)) {
      links.push({ label: link.label, href: link.href });
    }
  }
  for (const field of fields) {
    for (const item of normalizeArray(entity[field])) {
      const label = typeof item === 'string' ? item : item?.title || item?.name || item?.question || item?.courseName;
      const href = typeof item === 'object' && item?.url ? item.url : inferRelatedHref(label, allCollections);
      if (label && href && isAllowedRelatedHref(href, allCollections)) links.push({ label, href });
    }
  }
  const unique = [...new Map(links.map((link) => [`${link.href}|${link.label}`, link])).values()].slice(0, 18);
  if (!unique.length) return '<p class="seo-muted">Related links will appear after this entity is connected to the content graph.</p><p><a href="/careers/index.html">Career Library</a></p>';
  return `<div class="seo-chip-list">${unique.map((link) => `<a class="seo-chip" href="${escapeHtml(withCareerCourseReturn(link.href, entity, type))}">${escapeHtml(link.label)}</a>`).join('')}</div>`;
}

function isAllowedRelatedHref(href, allCollections) {
  if (isExternalUrl(href)) return true;
  if (!String(href).startsWith('/')) return false;
  if (href === '/') return true;
  for (const [type, records] of Object.entries(allCollections || {})) {
    const prefix = SEO_CONFIG.collections[type].prefix;
    if (href === `${prefix}/`) return true;
    if (records.some((record) => publicPathFor(prefix, record.slug) === href)) return true;
  }
  return false;
}

function inferRelatedHref(label, allCollections) {
  if (!label) return '';
  if (isExternalUrl(label)) return label;
  const normalized = String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  for (const [type, records] of Object.entries(allCollections || {})) {
    const match = records.find((record) => record.slug === normalized || String(record.title || record.name || record.question || '').toLowerCase() === String(label).toLowerCase());
    if (match) return publicPathFor(SEO_CONFIG.collections[type].prefix, match.slug);
  }
  return '';
}

function renderBreadcrumbs(items) {
  return `<nav class="seo-breadcrumbs" aria-label="Breadcrumb">${items.map((item, index) => index === items.length - 1 ? `<span>${escapeHtml(item.name)}</span>` : `<a href="${escapeHtml(item.url)}">${escapeHtml(item.name)}</a> / `).join('')}</nav>`;
}

function breadcrumbJsonLd(items) {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: absoluteUrl(SEO_CONFIG.siteUrl, item.url) })) };
}

function organizationJsonLd() {
  return { '@context': 'https://schema.org', '@type': 'Organization', name: SEO_CONFIG.owner.name, url: SEO_CONFIG.siteUrl, logo: absoluteUrl(SEO_CONFIG.siteUrl, SEO_CONFIG.owner.logo) };
}

function websiteJsonLd() {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: SEO_CONFIG.siteName, url: `${SEO_CONFIG.siteUrl}/` };
}

function webPageJsonLd(type, entity, canonical, description) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: getEntityTitle(entity),
    description,
    url: canonical,
    dateModified: entity.lastReviewedAt || entity.lastVerifiedAt || entity.updatedAt || undefined,
    about: { '@type': 'Thing', name: `${toDisplayTitle(type)}: ${getEntityTitle(entity)}` },
    isPartOf: { '@type': 'WebSite', name: SEO_CONFIG.siteName, url: `${SEO_CONFIG.siteUrl}/` }
  };
}

function articleJsonLd(entity, canonical, description) {
  return { '@context': 'https://schema.org', '@type': 'Article', headline: getEntityTitle(entity), description, mainEntityOfPage: canonical, dateModified: entity.lastReviewedAt || entity.lastVerifiedAt || entity.updatedAt || new Date().toISOString().slice(0, 10), author: { '@type': 'Organization', name: SEO_CONFIG.owner.name }, publisher: { '@type': 'Organization', name: SEO_CONFIG.owner.name } };
}

function jsonLdTag(object) {
  return `<script type="application/ld+json">${JSON.stringify(object).replace(/</g, '\\u003c')}</script>`;
}
