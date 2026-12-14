import test from 'node:test';

// These tests guard content quality, not review currency: pin the date to the day before the earliest
// scheduled review (2026-11-21) so they do not fail just because the wall clock has moved on.
// The production gate (seo:validate) does not set this and still reports overdue reviews.
process.env.SCHOLYN_REFERENCE_DATE ||= '2026-11-20';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildReviewedCourseExpansion, focusOf } from '../scripts/course-coverage-200.mjs';
import { readCourseEvidenceReviews, validateCourseEvidenceReview } from '../scripts/course-review-evidence.mjs';
import { renderEntityPage, renderCollectionHub } from '../scripts/scholyn-seo/renderers.mjs';
import { buildCourseEvidenceAudit } from '../scripts/course-evidence-audit.mjs';
import { qualityReport } from '../scripts/scholyn-seo/content-quality.mjs';
import { SEO_CONFIG } from '../scripts/scholyn-seo/config.mjs';

const reviews = readCourseEvidenceReviews();
const expansion = buildReviewedCourseExpansion();
const authored = fs.readdirSync('content/courses').filter(name => name.endsWith('.json')).map(name => JSON.parse(fs.readFileSync(`content/courses/${name}`, 'utf8')));
const courses = [...authored, ...expansion];

test('evidence enrichment preserves every original course identity and public slug', () => {
  const identities = courses.map(course => `${course.id}|${course.slug || course.id}`).sort();
  assert.equal(identities.length, 229);
  assert.equal(createHash('sha256').update(JSON.stringify(identities)).digest('hex'), '4e1e3c7a290fb4aef5f4c277c355f1aacd48846e309eea556d40bd9040f1b9a6');
});

test('reviewed course content remains publishable through the existing SEO quality gate', () => {
  for (const course of courses) {
    const report = qualityReport('courses', course, SEO_CONFIG.collections.courses);
    assert.equal(report.publishable, true, `${course.id}: ${report.errors.join('; ')}`);
  }
  for (const id of ['m-pharm-pharmaceutical-biotechnology', 'm-pharm-pharmacognosy']) {
    const course = courses.find(item => item.id === id);
    assert.match(course.futureScope, /inferred/);
    assert.match(course.futureScope, /sources establish (?:no current vacancies|neither job availability)/);
    const incomplete = { ...course, futureScope: 'Details are pending official review.' };
    assert.ok(qualityReport('courses', incomplete, SEO_CONFIG.collections.courses).missingSections.includes('futureScope'));
  }
});

test('every review refers to a real retained course and survives the content builder', () => {
  assert.ok(reviews.length > 0);
  for (const review of reviews) {
    const course = expansion.find(item => item.id === review.courseId);
    assert.ok(course, review.courseId);
    assert.equal(course.evidenceReview.status, review.status);
    if (review.status !== 'programme-reviewed') continue;
    validateCourseEvidenceReview(review);
    assert.equal(course.evidenceReview.missingEvidence.length, 0);
    assert.equal(course.evidenceScope, review.evidenceScope);
    assert.equal(course.courseSpecificity, 'programme-reviewed');
    assert.deepEqual(course.subjects, review.fields.subjects);
    assert.equal(course.faqs.length, 12);
  }
});

test('incomplete or unsubstantiated records cannot be promoted by their status alone', () => {
  const original = reviews.find(review => review.status === 'programme-reviewed');
  assert.ok(original);
  const gap = structuredClone(original);
  gap.missingEvidence = ['Institution-specific qualifying-subject requirement not verified'];
  assert.throws(() => validateCourseEvidenceReview(gap), /unresolved evidence/);
  const missingClaim = structuredClone(original);
  delete missingClaim.claimEvidence.curriculum;
  assert.throws(() => validateCourseEvidenceReview(missingClaim), /curriculum needs/);
  const unboundClaim = structuredClone(original);
  unboundClaim.claimEvidence.eligibility = ['missing-source'];
  assert.throws(() => validateCourseEvidenceReview(unboundClaim), /eligibility needs/);
  const missingPractice = structuredClone(original);
  delete missingPractice.fields.practicalTraining;
  assert.throws(() => validateCourseEvidenceReview(missingPractice), /practicalTraining/);
  const invalidSourceType = structuredClone(original);
  invalidSourceType.sourcesChecked[0].sourceType = 'unsupported-source-type';
  assert.throws(() => validateCourseEvidenceReview(invalidSourceType), /supported published source type/);
});

test('research data cannot silently change a protected identity or publication decision', () => {
  const unsafe = structuredClone(reviews.find(review => review.status === 'programme-reviewed'));
  unsafe.fields.slug = 'replacement-url';
  assert.throws(() => validateCourseEvidenceReview(unsafe), /protected course identity/);
});

test('a replacement institute noticeboard cannot stand in for diploma entry or curriculum evidence', () => {
  for (const id of ['diploma-in-food-production', 'diploma-in-bakery-and-confectionery']) {
    const review = reviews.find(item => item.courseId === id);
    const noticeboard = review.sourcesChecked.find(source => source.id === 'admissions');
    assert.equal(noticeboard.url, 'https://www.ihmchandigarh.org/');
    assert.match(noticeboard.scope, /404/);
    for (const claim of ['eligibility', 'curriculum', 'entranceExams', 'practicalTraining']) {
      assert.ok(!review.claimEvidence[claim].includes(noticeboard.id), `${id}: ${claim} requires the actual prospectus or scheme`);
    }
    assert.ok(review.claimEvidence.institutionOffering.includes(noticeboard.id));
    assert.equal(review.status, 'programme-reviewed');
    assert.equal(review.fields.faqs.length, 12);
  }
});

test('unavailable historical TANUVAS rules are excluded from public claims and active evidence', () => {
  const review = reviews.find(item => item.courseId === 'mvsc-poultry-science');
  const course = expansion.find(item => item.id === 'mvsc-poultry-science');
  assert.equal(course.courseSpecificity, 'programme-reviewed');
  assert.match(course.evidenceScope, /2025-26 PG prospectus remains unavailable/);
  assert.match(course.evidenceScope, /HTTPS GET returned 404/);
  assert.match(course.eligibility, /undated PG admissions page/);
  assert.match(course.evidenceScope, /not a verified 2025-26 or 2026-27 rule set/);
  assert.match(course.eligibility, /intended cycle's official requirements/);
  assert.match(course.eligibility, /BVSc/);
  assert.equal(review.fields.faqs.length, 12);
  const historical = review.researchHistory.find(source => source.id === 'tanuvas-pg-prospectus-2025');
  assert.ok(historical, 'retain the original citation as research history');
  assert.ok(!review.sourcesChecked.some(source => source.id === historical.id));
  for (const sources of Object.values(review.claimEvidence)) assert.ok(!sources.includes(historical.id));
  assert.deepEqual(review.claimEvidence.eligibility, ['tanuvas-pg-admission-page']);
  const publicFields = JSON.stringify(review.fields);
  assert.doesNotMatch(publicFields, /2\.75|6\.5|65\s*%|55\s*%|200\s*(?:question|multiple)|3\s*hour|three.hour|100\s*(?:mark|question)/i);
  assert.ok(!course.sources.some(source => source.url === historical.url));
  const html = renderEntityPage('courses', { ...course, title: course.name }, { courses });
  assert.ok(html.includes('2025-26 PG prospectus remains unavailable'));
  assert.ok(!html.includes(historical.url), 'unretrievable historical file is not presented as active proof');
});

test('the exact non-honours nutrition framework does not inherit unsupported agricultural rules', () => {
  const course = expansion.find(item => item.id === 'b-sc-food-nutrition-and-dietetics');
  const review = reviews.find(item => item.courseId === course.id);
  assert.equal(review.status, 'research-in-progress');
  assert.notEqual(course.courseSpecificity, 'programme-reviewed');
  assert.equal(course.evidenceReview.missingEvidence.length, 3);
  assert.match(course.overview, /Mangalore University/);
  assert.match(course.eligibility, /private.provider/);
  assert.match(course.duration, /does not establish the full.award duration/);
  assert.match(course.regulation, /does not establish agricultural accreditation/);
  for (const source of course.sources) assert.ok(!new URL(source.url).hostname.endsWith('icar.gov.in'));
  for (const field of ['overview', 'eligibility', 'duration', 'regulation', 'entranceExams', 'collegesOffering', 'faqs']) {
    assert.doesNotMatch(JSON.stringify(course[field]), /ICAR|Indian Council of Agricultural Research/);
  }
  assert.equal(review.researchHistory.filter(source => source.url.includes('icar.gov.in')).length, 2);
  assert.equal(course.sources.find(source => source.url.includes('mangaloreuniversity')).claims.length, 1);
});

test('an excluded discovery comparator stays in research history rather than DTU supporting sources', () => {
  const review = reviews.find(item => item.courseId === 'btech-in-environmental-engineering');
  const excluded = review.excludedComparators.find(source => source.id === 'iitb-environmental-curriculum-2023');
  assert.ok(excluded);
  assert.match(excluded.scope, /not a published supporting reference/);
  const course = expansion.find(item => item.id === review.courseId);
  assert.ok(!course.primarySources.includes(excluded.url));
  assert.ok(course.sources.some(source => source.url.includes('dtu.ac.in')));
  const unsafe = structuredClone(review);
  unsafe.claimEvidence.curriculum = [excluded.id];
  assert.throws(() => validateCourseEvidenceReview(unsafe), /curriculum needs/);
});

test('partial research stays a framework and requires an honest evidence-gap record', () => {
  const partials = reviews.filter(review => review.status !== 'programme-reviewed');
  assert.ok(partials.length > 0);
  for (const review of partials) {
    const course = expansion.find(item => item.id === review.courseId);
    assert.notEqual(course.courseSpecificity, 'programme-reviewed');
    assert.notEqual(course.lastVerifiedAt, review.attemptedAt);
    assert.ok(course.overview.includes('is a source-backed Indian course guide anchored to'));
    const html = renderEntityPage('courses', { ...course, title: course.name }, { courses });
    assert.ok(html.includes('Framework overview.'));
    assert.ok(html.includes('Evidence still needed'));
  }
  const noGap = structuredClone(partials[0]);
  noGap.missingEvidence = [];
  assert.throws(() => validateCourseEvidenceReview(noGap), /specific evidence gaps/);
  const noAttempt = structuredClone(partials[0]);
  delete noAttempt.attemptedAt;
  assert.throws(() => validateCourseEvidenceReview(noAttempt), /attempt date/);
  const escaped = expansion.find(course => course.id === partials[0].courseId);
  const html = renderEntityPage('courses', { ...escaped, title: escaped.name, evidenceReview: { status: 'research-in-progress', missingEvidence: ['<script>untrusted</script>'] } }, { courses });
  assert.ok(html.includes('&lt;script&gt;untrusted&lt;/script&gt;'));
  assert.ok(!html.includes('<script>untrusted</script>'));
});

test('review validation rejects incomplete school pathways and duplicate FAQs before generation', () => {
  const original = reviews.find(review => review.status === 'programme-reviewed');
  const missingPathway = structuredClone(original);
  missingPathway.fields.schoolPathway.afterClass10 = ['Only one exploration point'];
  assert.throws(() => validateCourseEvidenceReview(missingPathway), /afterClass10 needs 2/);
  const duplicateFaq = structuredClone(original);
  duplicateFaq.fields.faqs[1] = duplicateFaq.fields.faqs[0];
  assert.throws(() => validateCourseEvidenceReview(duplicateFaq), /distinct substantive/);
});

test('the 216-course evidence backlog distinguishes unattempted research from completed reviews', () => {
  const audit = buildCourseEvidenceAudit(expansion);
  assert.equal(audit.total, 216);
  assert.equal(new Set(audit.courses.map(course => course.courseId)).size, 216);
  assert.equal(Object.values(audit.counts).reduce((sum, count) => sum + count, 0), 216);
  assert.equal(audit.counts['programme-reviewed'], reviews.filter(review => review.status === 'programme-reviewed').length);
  assert.deepEqual(buildCourseEvidenceAudit(expansion), audit);
  for (const course of audit.courses) {
    if (course.status === 'programme-reviewed') {
      assert.equal(course.missingEvidence.length, 0);
      assert.ok(course.reviewedAt && course.evidenceScope && course.sourcesChecked.length >= 2);
    } else {
      assert.ok(course.missingEvidence.length > 0);
      if (course.status === 'not-started') assert.equal(course.sourcesChecked.length, 0);
    }
  }
  assert.throws(() => buildCourseEvidenceAudit(expansion, [{ courseId: 'invented-course' }]), /unknown expansion/);
});

test('Fashion Communication renders its actual study areas, evidence scope and current admissions', () => {
  const course = expansion.find(item => item.id === 'b-des-fashion-communication');
  const record = { ...course, title: course.name };
  const html = renderEntityPage('courses', record, { courses });
  assert.ok(html.includes('Typography, visual identity and publication design'));
  assert.ok(html.includes('Evidence scope.'));
  assert.ok(html.includes('not universal national'));
  assert.ok(html.includes('Practical learning'));
  assert.ok(html.includes('Admission_Prospectus_2027.pdf'));
  assert.ok(html.includes('Creative Ability Test'));
  assert.ok(!html.includes('Framework overview.'));
  assert.ok(!html.includes('foundations and core concepts'));
  const hub = renderCollectionHub('courses', courses.map(item => ({...item,title:item.name,slug:item.slug||item.id})));
  assert.equal((hub.match(/data-course-title=/g)||[]).length, 226);
});

test('NIFT 2027 B.F.Tech retains its actual Mathematics wording and GAT-only selection', () => {
  const course = expansion.find(item => item.id === 'bachelor-of-fashion-technology-b-f-tech');
  assert.match(course.eligibility, /10\+2 routes with Mathematics/);
  assert.match(course.entranceExams[0], /GAT as the final/);
  assert.match(course.entranceExams[0], /do not copy the B.Des/);
  assert.match(course.mathematicsRequirement, /engineering-diploma alternative/);
});

test('NIFT management and technology masters never become direct school-entry routes', () => {
  const management = expansion.find(item => item.id === 'master-of-fashion-management-m-f-m');
  const technology = expansion.find(item => item.id === 'master-of-fashion-technology-m-f-tech');
  assert.match(management.eligibility, /undergraduate degree in any discipline/);
  assert.match(technology.eligibility, /B\.E\.\/B\.Tech/);
  assert.match(technology.eligibility, /any-discipline route must not be copied/);
  for (const course of [management, technology]) {
    assert.match(course.schoolPathway.afterClass12Routes[0], /prior (qualification|degree)/);
    assert.match(course.entranceExams[0], /Personal Interview/);
    assert.match(course.evidenceScope, /not universal national/);
  }
});

test('medical specialties retain their own exact qualification and entrance boundaries', () => {
  const anatomy = expansion.find(item => item.id === 'md-anatomy');
  const biophysics = expansion.find(item => item.id === 'md-biophysics');
  const forensics = expansion.find(item => item.id === 'md-forensic-medicine-and-toxicology');
  assert.match(anatomy.collegesOffering[0], /do not transfer an MS Anatomy title/);
  assert.match(biophysics.entranceExams[0], /INI-CET January 2027, not MCC's NEET-PG/);
  assert.match(biophysics.eligibility, /B\.Sc or M\.Sc.*does not itself satisfy/);
  assert.match(biophysics.collegesOffering[0], /Do not infer availability at other AIIMS/);
  assert.match(forensics.regulation, /current authoritative verification/);
  for (const course of [anatomy, biophysics, forensics]) {
    assert.doesNotMatch(course.subjects.join(' '), /foundations and core concepts/);
    assert.match(course.schoolPathway.afterClass12Routes[0], /medical qualification/);
  }
});

test('retired framework and admissions links stay replaced by observed official sources', () => {
  const frameworkSource = fs.readFileSync('scripts/course-coverage-200.mjs', 'utf8');
  assert.ok(frameworkSource.includes('https://nmc.org.in/storage/cms/rules-regulation-nmc/YTW423v3EsCFdtPv3I5qZkaNNhuXfub42UZITDRM.pdf'), 'the framework fallback must retain the observed relocated NMC curriculum');
  const mbbs = expansion.find(course => course.id === 'bachelor-of-medicine-and-bachelor-of-surgery-mbbs');
  assert.ok(mbbs.primarySources.includes('https://aiims.edu/aiims/academic/aiims-syllabus/Syllabus%20-%20MBBS.pdf'), 'the AIIMS programme example must link its own curriculum');
  const dental = expansion.filter(course => course.id.startsWith('mds-'));
  assert.equal(dental.length, 9);
  for (const course of dental) {
    assert.match(course.regulation, /National Dental Commission/);
    assert.ok(course.primarySources.includes('https://dciindia.gov.in/GazetteList.aspx'));
    assert.ok(!course.primarySources.some(url => url.endsWith('/Rule_Regulation.aspx')));
    assert.ok(course.subjects.every(subject => !subject.startsWith('s ')), `${course.id} must strip MDS as a complete qualification prefix`);
  }
  const computing = authored.find(course => course.id === 'bsc-computer-science');
  assert.ok(computing.primarySources.includes('https://www.du.ac.in/uploads/2026/06012026_BOI_UG_2026_27_compressed.pdf'));
  assert.ok(!computing.primarySources.some(url => url.includes('07032025_UG-BOI')));
  assert.ok(!expansion.some(course => course.primarySources.includes('https://nchm.gov.in/academic')));
  assert.ok(!expansion.some(course => course.primarySources.includes('https://exams.nta.ac.in/CUET-PG/')));
  const alliedHealth = expansion.find(course => course.id === 'b-sc-medical-laboratory-technology');
  assert.ok(alliedHealth.primarySources.includes('https://ncahp.abdm.gov.in/Curriculum'));
  assert.ok(alliedHealth.primarySources.includes('https://www.indiacode.nic.in/indiacode/handle/123456789/16824?view_type=browse'));
  assert.ok(!expansion.some(course => course.primarySources.some(url => url.includes('Model_Curriculum_Handbook_Medica') || url.includes('NCAHP%20Act_1.pdf'))));
});

test('qualification focus strips complete award prefixes without leaving an MDS suffix', () => {
  assert.equal(focusOf('MDS Oral Medicine and Radiology'), 'oral medicine and radiology');
  assert.equal(focusOf('MDS Prosthodontics and Crown & Bridge'), 'prosthodontics and crown & bridge');
  assert.equal(focusOf('MD Anatomy'), 'anatomy');
  assert.equal(focusOf('MS Orthopaedics'), 'orthopaedics');
  assert.equal(focusOf('MDSomething'), 'mdsomething');
});

test('dental specialty reviews retain exact curricula without claiming a missing recognition record', () => {
  const expected = {
    'mds-prosthodontics-and-crown-and-bridge': /Complete denture/,
    'mds-periodontology': /periodontal-systemic/,
    'mds-oral-and-maxillofacial-surgery': /maxillofacial trauma/,
    'mds-conservative-dentistry-and-endodontics': /Pulpal and periapical/,
    'mds-orthodontics-and-dentofacial-orthopedics': /Biomechanics/,
    'mds-oral-pathology-and-microbiology': /Histopathology/,
    'mds-public-health-dentistry': /epidemiology/,
    'mds-pediatric-and-preventive-dentistry': /space maintenance/,
    'mds-oral-medicine-and-radiology': /Oral mucosal disease/
  };
  for (const [id, subject] of Object.entries(expected)) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.subjects.join(' '), subject, id);
    assert.match(course.eligibility, /recognised BDS.*registration.*internship/);
    assert.match(course.entranceExams[0], /NEET-MDS.*AIIMS New Delhi/);
    assert.match(course.programmeExample.publicStatusSource, /maids\/about-us$/);
    assert.match(course.duration, /three academic years/);
    assert.match(course.duration, /conflicts/);
    assert.ok(course.primarySources.some(url => url.includes('detailed%20syllabus.pdf')));
    assert.ok(!course.primarySources.some(url => url.includes('SearchCollegeDetails.aspx')));
    assert.doesNotMatch(JSON.stringify(course), /2026-27 institution record contains/);
  }
});

test('LUVAS examples distinguish veterinary masters from discipline-specific doctoral entry', () => {
  const veterinary = reviews.filter(review => review.institution?.name === 'Lala Lajpat Rai University of Veterinary and Animal Sciences, Hisar');
  assert.equal(veterinary.filter(review => review.courseId.startsWith('mvsc-')).length, 14);
  assert.equal(veterinary.filter(review => review.courseId.startsWith('phd-')).length, 4);
  for (const review of veterinary) {
    const course = expansion.find(item => item.id === review.courseId);
    assert.match(course.evidenceScope, /not universal national/);
    assert.match(course.eligibility, /BVSc & AH/);
    assert.match(course.eligibility, /registration/);
    assert.match(course.collegesOffering.join(' '), /LUVAS/);
    assert.ok(review.sourcesChecked.find(source => source.id === 'curriculum').scope.includes('printed page'));
    if (review.courseId.startsWith('mvsc-')) {
      assert.match(course.duration, /four semesters/);
      assert.match(course.entranceExams.join(' '), /AIEEA \(PG\)/);
    } else {
      assert.match(course.duration, /six semesters/);
      assert.match(course.eligibility, /accepted MVSc/);
      assert.match(course.entranceExams.join(' '), /AICE-JRF\/SRF \(PhD\)/);
    }
  }
  const anatomy = expansion.find(course => course.id === 'phd-veterinary-anatomy');
  const medicine = expansion.find(course => course.id === 'phd-veterinary-medicine');
  assert.match(anatomy.eligibility, /Veterinary Anatomy and Histology/);
  assert.match(medicine.eligibility, /Veterinary Epidemiology and Preventive Medicine/);
  assert.notDeepEqual(anatomy.subjects, medicine.subjects);
});

test('hospitality diplomas keep their exact award, English entry and institute admission boundary', () => {
  const production = expansion.find(course => course.id === 'diploma-in-food-production');
  const bakery = expansion.find(course => course.id === 'diploma-in-bakery-and-confectionery');
  assert.match(production.subjects.join(' '), /Larder and cold-kitchen/);
  assert.match(bakery.subjects.join(' '), /Flour, yeast, fermentation/);
  assert.notDeepEqual(production.subjects, bakery.subjects);
  for (const course of [production, bakery]) {
    assert.match(course.eligibility, /10\+2.*English/);
    assert.match(course.entranceExams[0], /Class 12 marks-based/);
    assert.match(course.duration, /24 weeks/);
    assert.match(course.regulation, /conflicting attendance/i);
    assert.doesNotMatch(course.regulation, /(?:65|70|75)%/);
    assert.ok(course.primarySources.includes('https://www.ihmchandigarh.org/wp-content/uploads/2026/05/Diploma-Prospectus_2026-2027.pdf'));
  }
  const dietetics = reviews.find(review => review.courseId === 'post-graduate-diploma-in-dietetics-and-hospital-food-service');
  assert.equal(dietetics.status, 'research-in-progress');
  assert.match(dietetics.missingEvidence.join(' '), /Hotel Consultancy/);
});

test('Ayurveda postgraduate reviews use regulator documents and keep clinical and batch boundaries', () => {
  const originalIds = new Set(JSON.parse(fs.readFileSync('content/courses/reviews/ayush-programme-completion.json', 'utf8')).reviews.map(review => review.courseId));
  const ayurveda = reviews.filter(review => originalIds.has(review.courseId));
  assert.equal(ayurveda.length, 13);
  for (const review of ayurveda) {
    const course = expansion.find(item => item.id === review.courseId);
    const curriculum = review.sourcesChecked.find(source => source.id === 'curriculum');
    assert.match(curriculum.url, /^https:\/\/www\.ncismindia\.org\/assets\/pdf\//);
    assert.ok(!course.primarySources.some(url => url.includes('bharatividyapeeth')));
    assert.ok(course.primarySources.includes('https://www.nia.nic.in/dep.html?id=65'));
    assert.deepEqual(review.claimEvidence.duration, ['programme-listing']);
    assert.match(course.evidenceScope, /2024-25 batch.*2025-26/);
    assert.match(course.regulation, /neither a general practice entitlement nor proof/);
    assert.match(course.eligibility, /BAMS.*registration/);
    assert.match(course.entranceExams.join(' '), /AIAPGET 2026.*AACCC/);
    assert.match(course.duration, /three years/);
  }
  const texts = expansion.find(course => course.id === 'md-ayurveda-samhita-and-siddhanta');
  assert.match(texts.practicalTraining, /Sutravimarsha/);
  const pharmacy = expansion.find(course => course.id === 'md-ayurveda-rasashastra-and-bhaishajya-kalpana');
  assert.match(pharmacy.faqs[0].answer, /No such entitlement/);
});

test('hospitality masters uses the current any-discipline JEE route and JNU award', () => {
  const course = expansion.find(item => item.id === 'm-sc-in-hospitality-administration');
  assert.equal(course.courseSpecificity, 'programme-reviewed');
  assert.match(course.eligibility, /graduation in any discipline/);
  assert.match(course.eligibility, /Direct admission is a separate category/);
  assert.match(course.regulation, /degree awarded by JNU/);
  assert.match(course.regulation, /replaces the earlier IGNOU/);
  assert.match(course.entranceExams[0], /M.Sc. JEE 2026/);
  assert.match(course.duration, /four semesters over two years/);
  assert.match(course.practicalTraining, /data-analysis practicals.*field study.*supervised research project/);
  assert.match(course.collegesOffering[0], /IHM Chennai/);
  assert.ok(course.primarySources.some(url => url.includes('/2026-02/M.Sc_.%20Syllabus_0.pdf')));
});

test('hospitality bachelors keeps English entry and treats honours as a conditional option', () => {
  const course = expansion.find(item => item.id === 'b-sc-in-hospitality-and-hotel-administration-generic');
  assert.equal(course.courseSpecificity, 'programme-reviewed');
  assert.match(course.eligibility, /10\+2.*English passed/);
  assert.match(course.eligibility, /does not restrict entry to the Science stream/);
  assert.match(course.duration, /three years over six semesters/);
  assert.match(course.duration, /fourth honours year may be an option/);
  assert.match(course.duration, /do not assume it is offered at every IHM/);
  assert.match(course.entranceExams[0], /NCHM JEE conducted by NTA/);
  assert.match(course.practicalTraining, /feedback appraisal.*logbook/);
  assert.match(course.regulation, /recognised by JNU/);
  assert.ok(course.primarySources.includes('https://exams.nta.nic.in/nchm-jee/'));
  assert.doesNotMatch(course.entranceExams[0], /CUET/);
});

test('common medical specialties retain individual training and exact public offering evidence', () => {
  const expected = {
    'md-general-medicine': /multisystem illness/,
    'md-paediatrics': /Growth, development/,
    'md-pathology': /specimen grossing/,
    'md-microbiology': /antimicrobial susceptibility/,
    'md-pharmacology': /pharmacovigilance/,
    'md-dermatology-venereology-and-leprosy': /Leprosy, reactions/,
    'md-respiratory-medicine': /gas exchange/,
    'md-radio-diagnosis': /Ultrasound\/Doppler, CT and MRI/
  };
  for (const [id, subject] of Object.entries(expected)) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.subjects.join(' '), subject, id);
    assert.match(course.eligibility, /MBBS/);
    assert.match(course.eligibility, /internship/);
    assert.match(course.entranceExams.join(' '), /NEET-PG/);
    assert.match(course.evidenceScope, /not universal national/);
    assert.equal(course.faqs.length, 12);
    assert.ok(course.primarySources.some(url => url.includes('/202610151676193504.pdf')));
  }
  const respiratory = expansion.find(course => course.id === 'md-respiratory-medicine');
  assert.match(respiratory.programmeExample.name, /Uttar Pradesh University of Medical Sciences/);
  assert.doesNotMatch(respiratory.collegesOffering.join(' '), /Chandigarh/);
  assert.match(respiratory.regulation, /not.*universal.*equivalence/i);
  const paediatrics = expansion.find(course => course.id === 'md-paediatrics');
  assert.match(paediatrics.practicalTraining, /NICU, PICU/);
  const pathology = expansion.find(course => course.id === 'md-pathology');
  assert.match(pathology.higherStudies.join(' '), /Onco-Pathology/);
  const imaging = expansion.find(course => course.id === 'md-radio-diagnosis');
  assert.match(imaging.faqs.find(faq => faq.question.includes('Radiotherapy')).answer, /No/);
});

test('common engineering reviews distinguish exact awards, entrance routes and assessed practical work', () => {
  const subjects = {
    'btech-in-civil-engineering': /Quantity surveying/,
    'btech-in-mechanical-engineering': /Refrigeration and air conditioning/,
    'btech-in-electrical-engineering': /Protection, switchgear/,
    'btech-in-electronics-and-communication-engineering': /Optical communication/,
    'btech-in-computer-science-and-engineering': /Compiler analysis/,
    'btech-in-chemical-engineering': /Chemical Reaction Engineering/,
    'btech-in-metallurgical-engineering': /Iron Making Technologies/,
    'btech-in-mining-engineering': /Strata Control/
  };
  for (const [id, subject] of Object.entries(subjects)) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.subjects.join(' '), subject, id);
    assert.match(course.evidenceScope, /not universal national/);
    assert.equal(course.faqs.length, 12);
    assert.match(course.eligibility, /Physics.*Mathematics/);
    assert.match(course.duration, /four years|four-year/);
    assert.match(course.practicalTraining, /Lab|lab|practical/);
  }
  const metallurgy = expansion.find(course => course.id === 'btech-in-metallurgical-engineering');
  assert.match(metallurgy.programmeExample.name, /Indian Institute of Technology \(BHU\)/);
  assert.match(metallurgy.entranceExams[0], /JEE Advanced/);
  assert.match(metallurgy.practicalTraining, /Stream Projects I-II are additional honours/);
  assert.match(metallurgy.practicalTraining, /15-credit industrial\/research internship/);
  const civil = expansion.find(course => course.id === 'btech-in-civil-engineering');
  assert.match(civil.entranceExams[0], /JEE Main Paper 1/);
  assert.match(civil.practicalTraining, /Marshall stability/);
  const computing = expansion.find(course => course.id === 'btech-in-computer-science-and-engineering');
  assert.match(computing.practicalTraining, /Historical teaching algorithms should not be copied into production security/);
  const mining = expansion.find(course => course.id === 'btech-in-mining-engineering');
  assert.match(mining.eligibility, /NIT Raipur Mining Engineering is not given to PwD candidates/);
  assert.match(mining.faqs.find(faq => faq.question.includes('certified mine manager')).answer, /separate scheme-specific process/);
});

test('hospital administration uses its medical INI route without promoting related qualification gaps', () => {
  const hospital = expansion.find(course => course.id === 'md-hospital-administration');
  assert.equal(hospital.courseSpecificity, 'programme-reviewed');
  assert.match(hospital.programmeExample.name, /AIIMS|All India Institute of Medical Sciences/);
  assert.match(hospital.entranceExams[0], /INI-CET/);
  assert.match(hospital.eligibility, /MBBS.*internship/);
  assert.match(hospital.duration, /three-year/);
  assert.match(hospital.practicalTraining, /hospital control room/);
  assert.match(hospital.regulation, /not proof of equivalence/);
  assert.match(hospital.evidenceScope, /unrelated skin-disease sentence/);
  for (const id of ['md-health-administration', 'md-public-health-epidemiology']) {
    const course = expansion.find(item => item.id === id);
    assert.notEqual(course.courseSpecificity, 'programme-reviewed');
    assert.equal(course.evidenceReview.status, 'research-in-progress');
    assert.ok(course.evidenceReview.missingEvidence.length >= 2);
    assert.notEqual(course.lastVerifiedAt, '2026-10-22');
  }
  const health = reviews.find(review => review.courseId === 'md-health-administration');
  assert.match(health.evidenceScope, /Community Health Administration, not the retained title/);
  const epidemiology = reviews.find(review => review.courseId === 'md-public-health-epidemiology');
  assert.match(epidemiology.missingEvidence.join(' '), /do not import these from NIE's MPH or NCDC's MAE/);
});

test('Aerospace Medicine keeps AFMS obligations while a proposed Marine MD is not silently promoted', () => {
  const aerospace = expansion.find(course => course.id === 'md-aerospace-medicine');
  assert.equal(aerospace.courseSpecificity, 'programme-reviewed');
  assert.match(aerospace.programmeExample.name, /Indian Air Force, Bengaluru/);
  assert.match(aerospace.eligibility, /civilian Priority V.*five-year service\/bond/);
  assert.match(aerospace.entranceExams[0], /DGAFMS.*Priorities I\/II.*MCC.*III\/IV\/V/);
  assert.match(aerospace.practicalTraining, /acceleration\/spatial-disorientation/);
  assert.match(aerospace.evidenceScope, /2025-26 intake notification is not a 2026 vacancy guarantee/);
  assert.match(aerospace.duration, /three-year.*service liability is a separate/);
  assert.doesNotMatch(aerospace.entranceExams[0], /INI-CET/);
  const marine = expansion.find(course => course.id === 'md-marine-medicine');
  assert.notEqual(marine.courseSpecificity, 'programme-reviewed');
  assert.equal(marine.evidenceReview.status, 'research-in-progress');
  assert.match(marine.evidenceReview.missingEvidence.join(' '), /existing diploma.*proposed upgrade/);
  const review = reviews.find(item => item.courseId === 'md-marine-medicine');
  assert.match(review.sourcesChecked.find(source => source.id === 'marine-curriculum').scope, /proposed MD upgrade/);
});

test('arts honours reviews preserve subject-specific entry, practical and professional boundaries', () => {
  const ids = ['economics', 'english', 'geography', 'history', 'political-science', 'psychology'];
  for (const subject of ids) {
    const course = expansion.find(item => item.id === `b-a-hons-${subject}`);
    assert.equal(course.courseSpecificity, 'programme-reviewed');
    assert.match(course.evidenceScope, /not universal national/);
    assert.match(course.entranceExams.join(' '), /CUET/);
    assert.match(course.admissionProcess.join(' '), /CSAS/);
    assert.match(course.duration, /six.semester/);
    assert.match(course.duration, /four.year/);
    assert.equal(course.faqs.length, 12);
  }
  const economics = expansion.find(course => course.id === 'b-a-hons-economics');
  assert.match(economics.eligibility, /specifically requires.*Mathematics\/Applied Mathematics/);
  assert.match(economics.practicalTraining, /software.*not a promise/);
  const english = expansion.find(course => course.id === 'b-a-hons-english');
  assert.match(english.eligibility, /English from List A/);
  assert.match(english.practicalTraining, /no separate practical/);
  const englishReview = reviews.find(review => review.courseId === english.id);
  assert.match(englishReview.sourcesChecked.find(source => source.id === 'english-curriculum').scope, /267-272.*Category II begins on page 273/);
  const geography = expansion.find(course => course.id === 'b-a-hons-geography');
  assert.match(geography.practicalTraining, /fieldwork in semester IV and GIS in V/);
  assert.match(geography.mathematicsRequirement, /does not single out Mathematics as compulsory/);
  const history = expansion.find(course => course.id === 'b-a-hons-history');
  assert.match(history.practicalTraining, /compulsory excavation.*not established/);
  const politics = expansion.find(course => course.id === 'b-a-hons-political-science');
  assert.match(politics.subjects.join(' '), /bureaucracy and local governance/);
  const psychology = expansion.find(course => course.id === 'b-a-hons-psychology');
  assert.match(psychology.programmeExample.name, /Keshav/);
  assert.match(psychology.practicalTraining, /Biopsychology.*tutorial-based/);
  assert.match(psychology.regulation, /RCI.*recognised rehabilitation qualification.*CRR/);
  assert.match(psychology.regulation, /no evidence.*ordinary Keshav BA/);
});

test('clinical medical examples keep exact MD awards, public campuses and supervised scopes', () => {
  const subjects = {
    'md-emergency-medicine': /point-of-care ultrasound/,
    'md-family-medicine': /continuity of care/,
    'md-geriatrics': /Frailty, falls, delirium/,
    'md-immuno-haematology-and-blood-transfusion': /therapeutic apheresis/,
    'md-palliative-medicine': /non-oncological/,
    'md-physical-medicine-and-rehabilitation': /Orthoses, prostheses/,
    'md-psychiatry': /biopsychosocial/,
    'md-radiation-oncology': /teletherapy and brachytherapy/
  };
  for (const [id, subject] of Object.entries(subjects)) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.subjects.join(' '), subject, id);
    assert.match(course.eligibility, /MBBS/);
    assert.match(course.eligibility, /internship/);
    assert.match(course.entranceExams.join(' '), /NEET-PG/);
    assert.equal(course.faqs.length, 12);
  }
  const emergency = expansion.find(course => course.id === 'md-emergency-medicine');
  assert.match(emergency.programmeExample.name, /Kanyakumari Government Medical College/);
  assert.match(emergency.higherStudies[0], /Emergency Medicine.*feeders/);
  const family = expansion.find(course => course.id === 'md-family-medicine');
  assert.match(family.programmeExample.name, /Kozhikode/);
  assert.match(family.practicalTraining, /PHC\/CHC/);
  const geriatrics = expansion.find(course => course.id === 'md-geriatrics');
  assert.match(geriatrics.eligibility, /2026-27.*30 September 2026.*Maharashtra Medical Council/);
  assert.match(geriatrics.evidenceScope, /not.*verified open 2026 counselling seat/);
  assert.ok(geriatrics.primarySources.some(url => url.includes('/2026/10/NEET-PG-Admission-Brochure-2026-27-1.pdf')));
  const palliative = expansion.find(course => course.id === 'md-palliative-medicine');
  assert.match(palliative.programmeExample.name, /Mumbai/);
  assert.match(palliative.faqs.find(faq => faq.question.includes('another TMC campus')).answer, /Varanasi.*DNB/);
  const pmr = expansion.find(course => course.id === 'md-physical-medicine-and-rehabilitation');
  assert.match(pmr.eligibility, /BPT, MPT.*do not automatically replace MBBS/);
  const psychiatry = expansion.find(course => course.id === 'md-psychiatry');
  assert.match(psychiatry.practicalTraining, /explicitly supervised/);
  const oncology = expansion.find(course => course.id === 'md-radiation-oncology');
  assert.match(oncology.programmeExample.name, /Varanasi/);
  assert.match(oncology.regulation, /No universal title equivalence.*inferred/);
});

test('PTU Mechatronics distinguishes its award, admission channels and branch-specific options', () => {
  const course = expansion.find(item => item.id === 'btech-in-mechatronics-engineering');
  assert.equal(course.courseSpecificity, 'programme-reviewed');
  assert.match(course.evidenceScope, /prints B.Tech. \(Mechatronics\)/);
  assert.match(course.eligibility, /JoSAA thresholds must not be copied onto that separate route/);
  assert.match(course.practicalTraining, /two-credit internship.*eight-credit project/);
  assert.match(course.specialisationGuidance, /excludes Mechatronics students/);
  assert.match(course.duration, /different awards, not a shortened B.Tech/);
  assert.equal(course.programmeExample.publicStatusSource, 'https://dhte.py.gov.in/engineering-colleges');
  const automobile = expansion.find(item => item.id === 'btech-in-automobile-engineering');
  assert.notEqual(automobile.courseSpecificity, 'programme-reviewed');
  assert.match(automobile.evidenceReview.missingEvidence.join(' '), /qualifying-subject mapping/);
});

test('education examples separate diploma, graduate-entry and postgraduate qualification routes', () => {
  const diploma = expansion.find(course => course.id === 'diploma-in-elementary-education-d-el-ed');
  assert.equal(diploma.courseSpecificity, 'programme-reviewed');
  assert.match(diploma.programmeExample.name, /DIET|District Institute.*Darya Ganj/);
  assert.match(diploma.eligibility, /best five.*at least one language/);
  assert.match(diploma.eligibility, /Urdu in both Class 10 and Class 12/);
  assert.match(diploma.practicalTraining, /40 working days.*each year/);
  assert.match(diploma.entranceExams.join(' '), /Computer Based Test/);
  const med = expansion.find(course => course.id === 'master-of-education-m-ed');
  assert.equal(med.courseSpecificity, 'programme-reviewed');
  assert.match(med.eligibility, /D.El.Ed.*together with an undergraduate degree/);
  assert.match(med.entranceExams.join(' '), /COQP15/);
  assert.match(med.practicalTraining, /dissertation, allocated in semester 3/);
  const bped = expansion.find(course => course.id === 'bachelor-of-physical-education-b-p-ed');
  assert.equal(bped.courseSpecificity, 'programme-reviewed');
  assert.match(bped.duration, /graduate-entry.*two academic years.*four semesters/);
  assert.match(bped.duration, /four-year post-Class-12.*different eligibility/);
  assert.match(bped.eligibility, /50%.*sports participation/);
  assert.match(bped.practicalTraining, /Teaching-practice.*school-based/);
  const mped = expansion.find(course => course.id === 'master-of-physical-education-m-p-ed');
  assert.equal(mped.courseSpecificity, 'programme-reviewed');
  assert.match(mped.eligibility, /B.P.Ed.*at least 50%/);
  assert.match(mped.practicalTraining, /project meet, inter-department tournament and industrial visit/);
  assert.match(mped.practicalTraining, /approved synopsis and a viva/);
  assert.match(mped.faqs.find(faq => faq.question.includes('medical practice')).answer, /does not create a medical/);
});

test('MS specialty examples preserve exact awards, graded operations and dated feeder evidence', () => {
  const ids = ['ms-general-surgery', 'ms-obstetrics-and-gynaecology', 'ms-ophthalmology', 'ms-orthopaedics', 'ms-otorhinolaryngology', 'ms-traumatology-and-surgery'];
  for (const id of ids) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.eligibility, /MBBS/);
    assert.match(course.eligibility, /internship/);
    assert.match(course.entranceExams.join(' '), /NEET-PG/);
    assert.match(course.duration, /three.year/);
    assert.equal(course.faqs.length, 12);
  }
  const general = expansion.find(course => course.id === 'ms-general-surgery');
  assert.match(general.practicalTraining, /separate observed\/assisted lists/);
  const obstetrics = expansion.find(course => course.id === 'ms-obstetrics-and-gynaecology');
  assert.match(obstetrics.practicalTraining, /Introductory ART or ultrasound.*not proof/);
  const eye = expansion.find(course => course.id === 'ms-ophthalmology');
  assert.match(eye.practicalTraining, /assisted complex procedures/);
  const orthopaedics = expansion.find(course => course.id === 'ms-orthopaedics');
  assert.match(orthopaedics.practicalTraining, /arthroplasty, spine, tumour and pelvic procedures.*assisted/);
  const ent = expansion.find(course => course.id === 'ms-otorhinolaryngology');
  assert.match(ent.practicalTraining, /audiology and speech-therapy exposure/);
  const trauma = expansion.find(course => course.id === 'ms-traumatology-and-surgery');
  assert.match(trauma.programmeExample.name, /King George/);
  assert.match(trauma.programmeExample.scope, /537.*MSTS/);
  assert.match(trauma.evidenceScope, /Neither MS General Surgery nor MCh.*substituted/);
  assert.match(trauma.higherStudies.join(' '), /2025.*explicitly accepts MS Traumatology and Surgery/);
  assert.match(trauma.faqs.find(faq => faq.question.includes('linked curriculum PDF')).answer, /No.*HTML challenge/);
});

test('agricultural university examples keep their distinct school and experiential routes', () => {
  const community = expansion.find(course => course.id === 'b-sc-hons-community-science');
  assert.equal(community.courseSpecificity, 'programme-reviewed');
  assert.match(community.programmeExample.name, /Saifabad/);
  assert.match(community.eligibility, /BiPC.*MPC.*three-year Home Science diploma from SBTET/);
  assert.match(community.entranceExams.join(' '), /No EAPCET rank is required/);
  assert.match(community.duration, /electives in semester VII.*semester VIII/);
  const forestry = expansion.find(course => course.id === 'b-sc-hons-forestry');
  assert.equal(forestry.courseSpecificity, 'programme-reviewed');
  assert.match(forestry.practicalTraining, /Semester VII.*Forestry Work Experience.*semester VIII.*project\/dissertation/);
  const sericulture = expansion.find(course => course.id === 'b-sc-sericulture');
  assert.equal(sericulture.courseSpecificity, 'programme-reviewed');
  assert.match(sericulture.eligibility, /Do not extend.*vocational exception to Sericulture/);
  assert.match(sericulture.practicalTraining, /optional modules are not guaranteed/);
  const biotechnology = expansion.find(course => course.id === 'b-tech-biotechnology');
  assert.equal(biotechnology.courseSpecificity, 'programme-reviewed');
  assert.match(biotechnology.eligibility, /Biology-led rule is not a universal engineering admission rule/);
  assert.match(biotechnology.practicalTraining, /90-day.*semester VIII/);
  assert.match(biotechnology.mathematicsRequirement, /without school Mathematics/);
  assert.match(biotechnology.biologyRequirement, /Biology, or Botany and Zoology, is required/);
  assert.match(biotechnology.specialisationGuidance, /elective tracks.*Bioinformatics/);
});

test('crop, horticulture and food-plant examples retain campus and training limitations', () => {
  const agriculture = expansion.find(course => course.id === 'b-sc-hons-agriculture');
  assert.equal(agriculture.courseSpecificity, 'programme-reviewed');
  assert.match(agriculture.evidenceScope, /2017 syllabus.*not.*latest incoming-cohort revision/);
  assert.match(agriculture.practicalTraining, /Semester VII.*RAWE.*semester VIII.*modules/);
  assert.match(agriculture.specialisationGuidance, /Not every.*module.*every student/);
  const horticulture = expansion.find(course => course.id === 'b-sc-hons-horticulture');
  assert.equal(horticulture.courseSpecificity, 'programme-reviewed');
  assert.match(horticulture.eligibility, /exclusively for women/);
  assert.match(horticulture.evidenceScope, /not.*rule that all Horticulture colleges admit only women/);
  assert.match(horticulture.practicalTraining, /historical tea\/coffee internships/);
  for (const id of ['b-tech-dairy-technology', 'b-tech-food-technology']) {
    const course = expansion.find(item => item.id === id);
    assert.equal(course.courseSpecificity, 'programme-reviewed', id);
    assert.match(course.eligibility, /Mathematics, Physics, Chemistry and Biology/);
    assert.match(course.eligibility, /[Vv]ocational.*excluded|excludes the vocational/);
    assert.match(course.duration, /compulsory semester of in-plant training/);
    assert.match(course.entranceExams.join(' '), /normalized qualifying marks/);
    assert.match(course.programmeExample.name, /Food and Dairy Technology.*Koduveli/);
    assert.equal(course.faqs.length, 12);
  }
});

test('pharmacy examples separate entry qualifications, clinical authority and current selection', () => {
  const industrial = expansion.find(course => course.id === 'm-pharm-industrial-pharmacy');
  assert.equal(industrial.courseSpecificity, 'programme-reviewed');
  assert.match(industrial.eligibility, /years II-IV or semesters III-VIII/);
  assert.match(industrial.practicalTraining, /MIP105P.*MIP205P/);
  assert.match(industrial.duration, /not evidence of a separately guaranteed factory internship/);
  const analysis = expansion.find(course => course.id === 'm-pharm-pharmaceutical-analysis');
  assert.equal(analysis.courseSpecificity, 'programme-reviewed');
  assert.match(analysis.practicalTraining, /impurity profiling.*validation/);
  assert.match(analysis.faqs.find(faq => faq.question.includes('labels consistent')).answer, /reverses.*MPA105P and MPA205P/);
  const diploma = expansion.find(course => course.id === 'diploma-in-pharmacy-d-pharm');
  assert.equal(diploma.courseSpecificity, 'programme-reviewed');
  assert.match(diploma.duration, /two years plus 500 hours/);
  assert.match(diploma.eligibility, /individually in the three science subjects/);
  assert.match(diploma.practicalTraining, /simulated technique is not independent authority/);
  const pharmd = expansion.find(course => course.id === 'doctor-of-pharmacy-pharm-d');
  assert.equal(pharmd.courseSpecificity, 'programme-reviewed');
  assert.match(pharmd.eligibility, /2026-27.*17 by 31 December 2026/);
  assert.match(pharmd.evidenceScope, /Conflicting disability passages.*neither.*blanket exclusion/);
  assert.match(pharmd.duration, /five years of study and one year of internship/);
  assert.match(pharmd.practicalTraining, /six months in General Medicine and two months each in three other/);
  assert.ok(pharmd.primarySources.some(url => url.endsWith('Engg_Pharm.D_Six_Year_Prospectus_2026-27.pdf')));
  const phyto = expansion.find(course => course.id === 'm-pharm-phytopharmacy-and-phytomedicine');
  assert.equal(phyto.courseSpecificity, 'programme-reviewed');
  assert.match(phyto.entranceExams.join(' '), /exempt GPAT-qualified candidates from PGCET/);
  assert.match(phyto.entranceExams.join(' '), /non-GPAT applicants take PGCET/);
  assert.match(phyto.practicalTraining, /MPM105P.*MPM205P/);
  assert.match(phyto.futureScope, /laboratory result alone cannot establish clinical benefit/);
});

test('DU elementary education and arts examples keep degree-specific entry and practice scope', () => {
  const elementary = expansion.find(course => course.id === 'bachelor-of-elementary-education-b-el-ed');
  assert.equal(elementary.courseSpecificity, 'programme-reviewed');
  assert.match(elementary.duration, /four-year.*six-month internship/);
  assert.match(elementary.entranceExams.join(' '), /CUET-UG.*ITEP.*must not supply this course/);
  assert.match(elementary.specialisationGuidance, /limited subset.*viability/);
  const sociology = expansion.find(course => course.id === 'b-a-hons-sociology');
  assert.equal(sociology.courseSpecificity, 'programme-reviewed');
  assert.match(sociology.mathematicsRequirement, /not separately compulsory.*mean, median, mode/);
  assert.match(sociology.practicalTraining, /do not consistently identify a separate practical component/);
  assert.match(sociology.faqs.find(faq => faq.question.includes('compulsory NGO internship')).answer, /No such placement/);
  const ba = expansion.find(course => course.id === 'bachelor-of-arts-programme');
  assert.equal(ba.courseSpecificity, 'programme-reviewed');
  assert.match(ba.eligibility, /General Aptitude Test.*proration/);
  assert.match(ba.eligibility, /Mathematics.*Statistics, Computer Applications or Computer Science/);
  assert.match(ba.subjects.join(' '), /Political Science example.*Public Institutions/);
  assert.match(ba.practicalTraining, /No universal BA internship/);
  assert.match(ba.evidenceScope, /SOL and NCWEB.*outside this example/);
});

test('agricultural professional routes distinguish engineering, fisheries and veterinary admissions', () => {
  const engineering = expansion.find(course => course.id === 'b-tech-agricultural-engineering');
  assert.equal(engineering.courseSpecificity, 'programme-reviewed');
  assert.match(engineering.eligibility, /Category IIA requires Mathematics, Physics and Chemistry/);
  assert.match(engineering.admissionProcess.join(' '), /Coimbatore.*self-supporting.*Kumulur/);
  assert.match(engineering.practicalTraining, /no internship length is borrowed.*AIT/);
  const fisheries = expansion.find(course => course.id === 'bachelor-of-fisheries-science-b-f-sc');
  assert.equal(fisheries.courseSpecificity, 'programme-reviewed');
  assert.match(fisheries.practicalTraining, /eight-week in-plant.*eight-week rural fisheries.*four-week study tour/);
  assert.match(fisheries.practicalTraining, /conflicting semester labels/);
  assert.match(fisheries.eligibility, /Other-state.*must not be assumed.*public Ponneri/);
  assert.match(fisheries.mathematicsRequirement, /routes without Mathematics.*hypothesis testing/);
  const veterinary = expansion.find(course => course.id === 'bachelor-of-veterinary-science-and-animal-husbandry-bvsc-and-ah');
  assert.equal(veterinary.courseSpecificity, 'programme-reviewed');
  assert.match(veterinary.duration, /Five and a half years.*compulsory one-year internship/);
  assert.match(veterinary.entranceExams[0], /state quota.*qualifying-examination merit/);
  assert.match(veterinary.entranceExams[1], /VCI 15%.*NEET/);
  assert.match(veterinary.regulation, /provisional registration before the supervised internship/);
});
