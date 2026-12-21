import { SEO_CONFIG } from './config.mjs';
import { absoluteUrl, escapeHtml, isExternalUrl, normalizeArray, publicPathFor, toDisplayTitle } from './utils.mjs';
import { extractSources, getCoursesOffered, getEntityTitle, getMetaDescription, sectionValue } from './content-quality.mjs';

export function renderEntityPage(type, entity, allCollections) {
  const title = getEntityTitle(entity);
  const collection = SEO_CONFIG.collections[type];
  const pathname = publicPathFor(collection.prefix, entity.slug);
  const canonical = absoluteUrl(SEO_CONFIG.siteUrl, pathname);
  const metaDescription = getMetaDescription(entity) || `${title} guide on ${SEO_CONFIG.siteName}: eligibility, pathway, exams, courses, fees, FAQs and verified guidance.`;
  const lastReviewed = entity.lastReviewedAt || entity.lastVerifiedAt || entity.updatedAt || new Date().toISOString().slice(0, 10);
  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: toDisplayTitle(type), url: `${collection.prefix}/` },
    { name: title, url: pathname }
  ];

  const isEditorial = ['questions', 'guides', 'compare'].includes(type);
  const body = (type === 'questions' ? renderQuestionPage(entity, allCollections) : renderStandardEntityPage(type, entity, allCollections)).trim();

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | ${escapeHtml(SEO_CONFIG.siteName)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="${isEditorial ? 'article' : 'website'}">
  <meta property="og:title" content="${escapeHtml(title)} | ${escapeHtml(SEO_CONFIG.siteName)}">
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
  <style>.seo-page{max-width:1120px;margin:0 auto;padding:32px 20px 64px;font-family:Poppins,system-ui,sans-serif;color:#0f172a;line-height:1.65}.seo-grid{display:grid;grid-template-columns:minmax(0,1fr)300px;gap:32px}.seo-card{border:1px solid #e2e8f0;border-radius:18px;padding:20px;background:#fff}.seo-muted{color:#64748b}.seo-direct{font-size:1.05rem;border-left:4px solid #2563eb;padding:16px 18px;background:#f8fafc;border-radius:12px}.seo-breadcrumbs{font-size:.92rem;color:#64748b;margin-bottom:16px}.seo-breadcrumbs a{color:#475569;text-decoration:none}.seo-section{margin:30px 0}.seo-section h2{font-size:1.35rem;margin:0 0 12px}.seo-list{padding-left:22px}.seo-chip-list{display:flex;flex-wrap:wrap;gap:10px}.seo-chip{display:inline-flex;border:1px solid #cbd5e1;border-radius:999px;padding:7px 12px;text-decoration:none;color:#0f172a;background:#fff}.seo-source a{word-break:break-word}.seo-table-wrap{overflow-x:auto;border:1px solid #e2e8f0;border-radius:14px}.seo-table{width:100%;border-collapse:collapse;font-size:.94rem}.seo-table th,.seo-table td{padding:12px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}.seo-table th{background:#f8fafc}.seo-warning{background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;padding:14px;color:#9a3412}@media(max-width:860px){.seo-grid{grid-template-columns:1fr}.seo-page{padding:22px 16px 48px}}</style>
</head>
<body>
  <main class="seo-page">
    ${renderBreadcrumbs(breadcrumbs)}
    <article class="seo-grid">
      <div>
        <header>
          <p class="seo-muted">${escapeHtml(toDisplayTitle(type))} Guide</p>
          <h1>${escapeHtml(title)}</h1>
          <p class="seo-muted">Last reviewed: <time datetime="${escapeHtml(lastReviewed)}">${escapeHtml(lastReviewed)}</time></p>
        </header>
        ${body}
      </div>
      <aside class="seo-card" aria-label="Related Scholyn links">
        <h2>Related guidance</h2>
        ${renderRelatedLinks(entity, allCollections)}
        <hr>
        <h2>Save your next steps</h2>
        <p>If your school uses Scholyn, join its workspace to save careers, exams and planning notes.</p>
        <p><a class="seo-chip" data-discovery-cta="account-creation" href="${accountCreationUrl(type, entity.slug)}">Join through your school</a></p>
      </aside>
    </article>
  </main>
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
  const title = `${toDisplayTitle(type)} | ${SEO_CONFIG.siteName}`;
  const pathname = `${collection.prefix}/`;
  const canonical = absoluteUrl(SEO_CONFIG.siteUrl, pathname);
  const description = `Browse approved, source-backed ${toDisplayTitle(type).toLowerCase()} published by ${SEO_CONFIG.siteName}.`;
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
  <style>.seo-page{max-width:1080px;margin:auto;padding:32px 20px 64px;font-family:Poppins,system-ui,sans-serif;color:#0f172a}.seo-list-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}.seo-list-card{display:block;padding:18px;border:1px solid #e2e8f0;border-radius:16px;color:inherit;text-decoration:none;background:#fff}.seo-list-card:hover{border-color:#2563eb}.seo-breadcrumbs{margin-bottom:16px;color:#64748b}.seo-breadcrumbs a{color:#475569}</style>
</head>
<body>
  <main class="seo-page">
    ${renderBreadcrumbs(breadcrumbs)}
    <header><h1>${escapeHtml(toDisplayTitle(type))}</h1><p>${escapeHtml(description)}</p></header>
    <section class="seo-list-grid" aria-label="${escapeHtml(toDisplayTitle(type))}">
      ${records.map((record) => `<a class="seo-list-card" href="${escapeHtml(publicPathFor(collection.prefix, record.slug))}"><strong>${escapeHtml(record.title)}</strong><p>${escapeHtml(getMetaDescription(record) || 'Open this verified Scholyn guide.')}</p></a>`).join('')}
    </section>
  </main>
</body>
</html>`;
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
    ${renderSources(entity)}
  `;
}

function renderCoursesOffered(entity) {
  const courses = getCoursesOffered(entity);
  if (!courses.length) return '';
  const sharedFeeSource = entity.feeSource || entity.admissionProfile?.feeStructure?.sourceUrl;
  return `<section class="seo-section"><h2>Courses offered and official fees</h2><p class="seo-muted">Course and fee information is published only when it has been checked against official institution pages.</p><div class="seo-table-wrap"><table class="seo-table"><thead><tr><th>Course</th><th>Level</th><th>Duration</th><th>Eligibility</th><th>Official fee</th><th>Official source</th></tr></thead><tbody>${courses.map((course) => {
    const fee = course.totalFee || course.annualFee || SEO_CONFIG.qualityGate.allowUnverifiedFeesText;
    const courseSource = course.courseSourceUrl ? `<a href="${escapeHtml(course.courseSourceUrl)}" rel="noopener" target="_blank">Course page</a>` : '<span class="seo-muted">Missing course source</span>';
    const feeSourceUrl = course.feeSourceUrl || sharedFeeSource;
    const feeSource = feeSourceUrl ? `<a href="${escapeHtml(feeSourceUrl)}" rel="noopener" target="_blank">Fee source</a>` : '<span class="seo-muted">Missing fee source</span>';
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

function renderSources(entity) {
  const sources = extractSources(entity);
  if (!sources.length) return '<section class="seo-section seo-source"><h2>Sources</h2><p class="seo-warning">This page should not be indexed until official source verification is added.</p></section>';
  return `<section class="seo-section seo-source"><h2>Verified official sources</h2><ul class="seo-list">${sources.map((source) => {
    const label = source.name || source.url;
    return `<li><a href="${escapeHtml(source.url)}" rel="noopener" target="_blank">${escapeHtml(label)}</a>${source.sourceType ? ` <span class="seo-muted">(${escapeHtml(source.sourceType)})</span>` : ''}</li>`;
  }).join('')}</ul></section>`;
}

function renderRelatedLinks(entity, allCollections) {
  const fields = ['relatedCareers', 'relatedExams', 'relatedCourses', 'relatedColleges', 'relatedUniversities', 'relatedQuestions', 'courses', 'coursesOffered', 'entranceExams', 'examsAccepted', 'participatingInstitutions', 'comparisons'];
  const links = [];
  for (const link of normalizeArray(entity.relatedLinks)) {
    if (link?.label && link?.url) links.push({ label: link.label, href: link.url });
  }
  for (const link of normalizeArray(entity._relatedLinks)) {
    if (link?.label && link?.href) links.push({ label: link.label, href: link.href });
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
  return `<div class="seo-chip-list">${unique.map((link) => `<a class="seo-chip" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`).join('')}</div>`;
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
    dateModified: entity.lastReviewedAt || entity.lastVerifiedAt,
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
