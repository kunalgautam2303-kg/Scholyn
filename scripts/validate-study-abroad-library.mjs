#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const dataPath = 'data/study-abroad.json';
const expectedCountryIds = [
  'usa',
  'united-kingdom',
  'canada',
  'australia',
  'germany',
  'ireland',
  'france',
  'new-zealand',
  'netherlands',
  'singapore',
  'italy',
  'uae'
];
const expectedRoutes = [
  'study-abroad/index.html',
  'study-abroad/countries/index.html',
  'study-abroad/cities/index.html',
  'study-abroad/universities/index.html',
  'study-abroad/courses/index.html',
  'study-abroad/fees/index.html',
  'study-abroad/scholarships/index.html',
  'study-abroad/exams/index.html',
  'study-abroad/visas/index.html',
  'study-abroad/application-process/index.html',
  'study-abroad/cost-calculator/index.html',
  'study-abroad/country-comparison/index.html',
  'study-abroad/university-comparison/index.html',
  'study-abroad/eligibility-checker/index.html',
  'study-abroad/application-planner/index.html',
  'study-abroad/guides/study-abroad-after-12th/index.html',
  'study-abroad/guides/study-abroad-after-graduation/index.html',
  'study-abroad/guides/documents/index.html',
  'study-abroad/application-resources/index.html',
  ...expectedCountryIds.map(id => `study-abroad/countries/${id}/index.html`)
];

const data = JSON.parse(await fs.readFile(dataPath, 'utf8'));

assert.equal(data.schemaVersion, 1, 'Study Abroad schema version must be 1.');
assert.equal(data.libraryStatus, 'phase-3-official-programme-fee-enrichment');
assert.deepEqual(data.priorityCountryIds, expectedCountryIds);
assert.equal(data.countries.length, expectedCountryIds.length);

const sourceIds = new Set(data.sources.map(source => source.id));
const officialHostPattern = /(gov|gouv|gc\.ca|canada\.ca|educationusa|britishcouncil|educanada|studyaustralia|daad|educationinireland|campusfrance|studywithnewzealand|studyinnl|ind\.nl|ica\.gov\.sg|universitaly|studyinitaly|irishimmigration|homeaffairs|travel\.state|u\.ae|ielts\.org|ets\.org|pearsonpte|englishtest\.duolingo|collegeboard|act\.org|mba\.com|aamc\.org|ucat\.ac\.uk|lnat\.ac\.uk)/i;
assert.ok(data.sources.length >= 20, 'Study Abroad source catalogue should include official sources.');
for (const source of data.sources) {
  const host = new URL(source.url).hostname.toLowerCase();
  const officialUniversitySource = /official-university/i.test(source.sourceType || '');
  const awardProvider = source.sourceType === "award-provider" &&
    ["www.chevening.org","usief.org.in","cscuk.fcdo.gov.uk","erasmus-plus.ec.europa.eu","inlaksfoundation.org","jntataendowment.org"].includes(host);
  assert.ok(["india.diplo.de","www.esteri.it","studyinitaly.esteri.it"].includes(host) || awardProvider || officialUniversitySource || officialHostPattern.test(host), `${source.id} should be an official or authoritative host/source type.`);
}
assert.deepEqual(data.sourcePolicy.tiers.map(tier => tier.tier), [1, 2, 3, 4]);
assert.ok(data.sourcePolicy.publicationRules.some(rule => /acceptance rates/i.test(rule)));
assert.ok(data.sourcePolicy.publicationRules.some(rule => /third-party/i.test(rule)));
assert.ok(data.studentNeedsModel.length >= 8, 'Student-needs model should cover the major India-facing decisions.');
assert.ok(data.indiaStudentDecisionJourney.length >= 7, 'India student decision journey should cover planning through arrival.');
assert.ok(data.feePlanningModel.components.length >= 8, 'Fee model should split tuition, mandatory fees, visa, health, living and travel components.');
assert.ok(data.feePlanningModel.minimumEvidenceBeforeApply.length >= 5, 'Fee model should require official evidence before applying.');
assert.equal(data.visaDecisionRecords.length, expectedCountryIds.length, 'Every priority country needs a visa decision record.');
assert.ok(data.examPlanningRecords.length >= data.exams.length, 'Every exam needs an official-provider planning record.');
assert.ok(data.courseFeePlanningRecords.length >= 10, 'Course-fee planning should cover major student course families.');
assert.ok(data.programmeFeeCoverageModel, 'Study Abroad needs an official programme-fee coverage model.');
assert.ok(data.officialProgrammeFeeRecords.length >= expectedCountryIds.length, 'Add at least one official programme-fee record per priority country.');
assert.equal(new Set(data.officialProgrammeFeeRecords.map(record => record.countryId)).size, expectedCountryIds.length, 'Official programme-fee records should cover every priority country.');
assert.equal(data.programmeFeeCoverageModel.priorityCountriesCovered, expectedCountryIds.length, 'Programme-fee coverage model should track all priority countries.');
assert.match(data.programmeFeeCoverageModel.completionBoundary, /every university route/i, 'Coverage model must preserve the remaining full-completion boundary.');

for (const need of data.studentNeedsModel) {
  assert.ok(need.studentQuestions.length >= 4, `${need.id} needs student questions.`);
  assert.ok(need.officialSourceRules.length >= 1, `${need.id} needs official source rules.`);
  assert.match(need.sourceLimitedBoundary, /official source/i, `${need.id} needs a source boundary.`);
}

for (const record of data.visaDecisionRecords) {
  assert.ok(expectedCountryIds.includes(record.countryId), `${record.countryId} visa record is not a priority country.`);
  assert.ok(record.visaRoute, `${record.countryId} needs a visa route label.`);
  assert.ok(record.officialSequence.length >= 5, `${record.countryId} needs an official visa sequence.`);
  assert.ok(record.coreDocuments.length >= 6, `${record.countryId} needs core documents.`);
  assert.match(record.financialProofBoundary, /government/i, `${record.countryId} needs a government financial-proof boundary.`);
  assert.match(record.feeBoundary, /government|official/i, `${record.countryId} needs an official fee boundary.`);
  assert.match(record.workBoundary, /visa|official|conditions/i, `${record.countryId} needs a work boundary.`);
  assert.ok(record.indiaStudentNotes.length >= 3, `${record.countryId} needs India applicant notes.`);
  assert.ok(record.sourceIds.every(id => sourceIds.has(id)), `${record.countryId} visa decision source id missing.`);
}

for (const country of data.countries) {
  assert.ok(expectedCountryIds.includes(country.id), `Unexpected country id: ${country.id}`);
  assert.equal(country.slug, country.id);
  assert.ok(country.name);
  assert.ok(country.capital);
  assert.ok(country.currency);
  assert.ok(country.overview.length >= 80, `${country.id} needs a substantive overview.`);
  assert.ok(country.majorStudentCities.length >= 1, `${country.id} needs student cities.`);
  assert.ok(country.whyStudy.length >= 3, `${country.id} needs why-study points.`);
  assert.ok(country.rightForYou.length >= 3, `${country.id} needs fit guidance.`);
  assert.ok(country.cautions.length >= 3, `${country.id} needs caution guidance.`);
  assert.ok(country.educationSystem.afterClass12.length >= 2, `${country.id} needs after-Class-12 pathways.`);
  assert.ok(country.educationSystem.afterGraduation.length >= 2, `${country.id} needs postgraduate pathways.`);
  assert.ok(country.intakes.length >= 2, `${country.id} needs intake records.`);
  assert.equal(country.costProfile.planningEstimate, true, `${country.id} cost profile must be marked as planning estimate.`);
  assert.ok(country.visa.sourceLimitedNotice, `${country.id} needs a visa source-limited notice.`);
  assert.ok(country.work.sourceIds.every(id => sourceIds.has(id)), `${country.id} work source id missing.`);
  assert.ok(country.sourceIds.every(id => sourceIds.has(id)), `${country.id} source id missing.`);
  assert.ok(country.visa.sourceIds.every(id => sourceIds.has(id)), `${country.id} visa source id missing.`);
  assert.ok(data.visaDecisionRecords.some(record => record.countryId === country.id), `${country.id} needs a visa decision record.`);
  assert.ok((country.officialProgrammeFeeRecordIds || []).length >= 1, `${country.id} needs at least one official programme-fee record id.`);
  assert.ok(country.planningDefaults.annualTuitionInr > 0, `${country.id} planning default tuition missing.`);
  assert.ok(country.studentQueryMap.length >= 10, `${country.id} should answer common student query categories.`);
  assert.ok(country.studyLevelGuidance.length >= 4, `${country.id} needs route guidance by student stage.`);
  assert.ok(country.applicationPlan.length >= 4, `${country.id} needs an application plan.`);
  assert.ok(country.documentGuidance.length >= 4, `${country.id} needs document guidance.`);
  assert.ok(country.budgetGuidance.length >= 4, `${country.id} needs budget and scholarship guidance.`);
  assert.ok(country.visaStatusGuidance.length >= 4, `${country.id} needs visa and status checkpoints.`);
  assert.ok(country.workCareerGuidance.length >= 4, `${country.id} needs work and career guidance.`);
  assert.ok(country.commonMistakes.length >= 8, `${country.id} needs common mistake guidance.`);
  assert.ok(country.studentFaqs.length >= 12, `${country.id} needs a substantive student FAQ.`);
}

for (const section of data.sections) {
  assert.match(section.path, /^\/study-abroad\//, `${section.id} must stay in Study Abroad URL space.`);
}

assert.ok(data.universities.length >= expectedCountryIds.length, 'Add at least one official university route per priority country.');
assert.ok(data.universities.every(university => expectedCountryIds.includes(university.countryId)));
assert.ok(data.universities.length >= 100, 'University route directory should include a broad official-link set for Indian student shortlisting.');
assert.equal(new Set(data.universities.map(university => university.id)).size, data.universities.length, 'University route ids must be unique.');
assert.ok(data.universities.every(university => university.profileStatus === 'official-application-route'));
assert.ok(data.universities.every(university => /official/i.test(university.sourceLimitedNotice)));
for (const countryId of expectedCountryIds) {
  const countryUniversityCount = data.universities.filter(university => university.countryId === countryId).length;
  assert.ok(countryUniversityCount >= 8, `${countryId} needs at least 8 official university routes.`);
}
for (const university of data.universities) {
  assert.ok(university.officialWebsite, `${university.id} needs an official website.`);
  assert.ok(university.internationalAdmissionsUrl, `${university.id} needs an official admissions URL.`);
  assert.ok(new URL(university.officialWebsite), `${university.id} official website URL must be valid.`);
  assert.ok(new URL(university.internationalAdmissionsUrl), `${university.id} admissions URL must be valid.`);
  assert.ok(university.popularDegreeCategories.length >= 2, `${university.id} needs degree categories.`);
  assert.ok(university.applicationLevels.length >= 1, `${university.id} needs study level tags.`);
  assert.ok(university.studentCriticalFields.length >= 8, `${university.id} needs critical student fields.`);
  assert.match(university.officialProgramSourceStatus, /official/i, `${university.id} needs official program status.`);
  assert.match(university.officialFeeSourceStatus, /source-limited|official/i, `${university.id} needs fee source status.`);
  assert.match(university.indiaApplicantBoundary, /Indian students/i, `${university.id} needs India applicant boundary.`);
  for (const recordId of university.programmeFeeHighlightIds || []) {
    assert.ok(data.officialProgrammeFeeRecords.some(record => record.id === recordId), `${university.id} references missing programme-fee record ${recordId}.`);
  }
}
const universityCategories = new Set(data.universities.flatMap(university => university.popularDegreeCategories));
for (const category of ['Computer Science', 'Engineering', 'Business', 'Data Science', 'Health Sciences', 'Design', 'Law', 'Hospitality']) {
  assert.ok(universityCategories.has(category), `University route directory needs ${category} category coverage.`);
}

assert.ok(data.programPathways.length >= 6, 'Course pathway library needs starter pathways.');
assert.ok(data.scholarships.length >= 6, 'Scholarship library needs official-source starter records.');
assert.ok(data.exams.length >= 10, 'Exam integration should cover English, undergraduate, graduate and specialist tests.');
for (const exam of data.exams) {
  const planning = data.examPlanningRecords.find(record => record.examId === exam.id);
  assert.ok(planning, `${exam.id} needs an exam planning record.`);
  assert.ok(planning.officialSourceIds.every(id => sourceIds.has(id)), `${exam.id} exam source id missing.`);
  assert.match(planning.feeBoundary, /official provider/i, `${exam.id} needs official provider fee boundary.`);
  assert.match(planning.scoreBoundary, /university|programme/i, `${exam.id} needs university score boundary.`);
}
for (const record of data.courseFeePlanningRecords) {
  assert.ok(record.levels.length >= 2, `${record.id} needs levels.`);
  assert.ok(record.countryIds.length >= 5, `${record.id} needs country coverage.`);
  assert.ok(record.programmeEvidenceNeeded.length >= 3, `${record.id} needs programme evidence checks.`);
  assert.ok(record.feeEvidenceNeeded.length >= 3, `${record.id} needs fee evidence checks.`);
  assert.match(record.sourceLimitedNotice, /official/i, `${record.id} needs source-limited official boundary.`);
}

for (const record of data.officialProgrammeFeeRecords) {
  const university = data.universities.find(item => item.id === record.universityId);
  assert.ok(university, `${record.id} references a missing university.`);
  assert.equal(university.countryId, record.countryId, `${record.id} university and record country must match.`);
  assert.ok(expectedCountryIds.includes(record.countryId), `${record.id} country must be a priority country.`);
  assert.ok(record.programmeName.length >= 8, `${record.id} needs an official programme title.`);
  assert.ok(record.studyLevel, `${record.id} needs a study level.`);
  assert.ok(record.duration, `${record.id} needs duration or a duration boundary.`);
  assert.ok(record.intake, `${record.id} needs intake or intake boundary.`);
  assert.ok(record.tuition?.currency, `${record.id} needs tuition currency.`);
  assert.ok(record.tuition?.amountText, `${record.id} needs official tuition text.`);
  assert.equal(record.tuition.exactFromOfficialSource, true, `${record.id} tuition must be explicitly source-backed.`);
  assert.match(record.tuition.sourceBoundary, /official|source|verify|confirm|final|indicative|depends|programme-specific|separately/i, `${record.id} needs a tuition source boundary.`);
  assert.match(record.applicationFee?.sourceBoundary || '', /check|official|source|current|application/i, `${record.id} needs an application fee source boundary.`);
  assert.match(record.deposit?.sourceBoundary || '', /official|source|offer|check|visa|proof/i, `${record.id} needs a deposit source boundary.`);
  assert.ok(record.entryRequirements?.academic, `${record.id} needs academic-entry boundary.`);
  assert.ok(record.entryRequirements?.english, `${record.id} needs English-entry boundary.`);
  assert.ok(record.entryRequirements?.entranceExam, `${record.id} needs entrance-exam boundary.`);
  assert.ok(record.scholarships?.sourceBoundary, `${record.id} needs scholarship source boundary.`);
  assert.ok(record.indiaApplicantNotes.length >= 3, `${record.id} needs India applicant notes.`);
  assert.ok(record.evidenceChecklist.length >= 4, `${record.id} needs an evidence checklist.`);
  assert.equal(record.lastVerified, data.programmeFeeReviewDate, `${record.id} should share the programme fee verification date.`);
  assert.match(record.sourceLimitedNotice, /official|source-limited/i, `${record.id} needs a source-limited notice.`);
  assert.ok(record.sourceIds.every(id => sourceIds.has(id)), `${record.id} source id missing.`);
  for (const id of record.sourceIds) {
    const source = data.sources.find(item => item.id === id);
    assert.ok(source.countryIds.includes(record.countryId), `${record.id} source ${id} should include the record country.`);
  }
}
assert.ok(data.applicationJourney.length >= 12, 'Application process must cover the complete journey.');
assert.ok(data.documentChecklist.length >= 12, 'Document library must cover common student documents.');

for (const route of expectedRoutes) {
  const html = await fs.readFile(route, 'utf8');
  assert.match(html, /Study Abroad|study-abroad/i, `${route} should be a Study Abroad page.`);
  assert.match(html, /<link rel="canonical"/i, `${route} needs canonical metadata.`);
  if (route === "study-abroad/index.html") {
    assert.match(html, /study-abroad-v4\.js/i, "Study Abroad landing page must load the new renderer.");
    assert.match(html, /href="\.\/application-planner\/"/, "Keep the account-aware original planner reachable.");
  } else assert.match(html, /study-abroad-library\.js/i, `${route} must load the shared renderer.`);
}

const home = await fs.readFile('index.html', 'utf8');
assert.match(home, /study-abroad/i, 'Homepage should link to the Study Abroad Library.');

const renderer = await fs.readFile('assets/js/study-abroad-library.js', 'utf8');
assert.doesNotMatch(renderer, /guarantee(?:d)? admission/i, 'Study Abroad tools must not imply admission certainty.');
assert.match(renderer, /source-limited|sourceLimited/i, 'Renderer should preserve source-limited boundaries.');
assert.match(renderer, /studentFaqs|detailCardSection|studentQueryMap/i, 'Renderer should publish expanded country guidance fields.');
assert.match(renderer, /renderFees|feePlanningEvidenceSection|visaDecisionCard|examPlanningRecords/i, 'Renderer should publish fee, visa and exam planning records.');
assert.match(renderer, /officialProgrammeFeeRecords|officialProgrammeFeeSection|programmeFeeHighlight/i, 'Renderer should publish official programme-fee records.');

const studyAbroadSitemap = await fs.readFile('sitemap-study-abroad.xml', 'utf8');
assert.match(studyAbroadSitemap, /\/study-abroad\/fees\//, 'Study Abroad sitemap should include the fees route.');

const rootSitemap = await fs.readFile('sitemap.xml', 'utf8');
assert.match(rootSitemap, /sitemap-study-abroad\.xml/, 'Root sitemap index should include the Study Abroad sitemap.');

console.log(`Study Abroad Library validation passed for ${data.countries.length} countries, ${data.universities.length} university routes and ${expectedRoutes.length} pages.`);
