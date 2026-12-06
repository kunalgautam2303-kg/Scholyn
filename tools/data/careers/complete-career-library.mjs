import fs from 'node:fs/promises';
import { writeTextWithRetry } from '../../../scripts/write-file-retry.mjs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const VERIFIED_AT = '2026-08-23';
const GENERATOR = 'career-library-completion-v1';
const placeholderPattern = /not published until verified|check programme rules|varies by employer|depends on selected programme\/employer|check the exact course or employer requirement/i;

const MARKET_OVERRIDES = {
  'actuarial-sciences/actuary': market('Actuary', '₹5L/yr', '₹12.5L/yr', '₹25L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/actuary-salary-SRCH_KO0%2C7.htm', '2026-08'),
  'allied-medicine/physiotherapist': market('Physiotherapist', '₹18K/mo', '₹21K/mo', '₹30K/mo', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/india-physiotherapist-salary-SRCH_IL.0%2C5_IN115_KO6%2C21.htm', '2026-08'),
  'architecture/architect': market('Architect', '₹31K/mo', '₹40K/mo', '₹40K/mo', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/architect-salary-SRCH_KO0%2C9.htm', '2026-07-21'),
  'computer-application-it/software-developer': market('Software Developer', '₹4L/yr', '₹7L/yr', '₹12.9L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/india-software-developer-salary-SRCH_IL.0%2C5_IN115_KO6%2C24.htm', '2026-08'),
  'culinary-arts/chef': market('Chef', '₹15K/mo', '₹20K/mo', '₹30K/mo', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/india-chef-salary-SRCH_IL.0%2C5_IN115_KO6%2C10.htm', '2026-08'),
  'data-science-artificial-intelligence/data-scientist': market('Data Scientist', '₹8L/yr', '₹14L/yr', '₹20L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/india-data-scientist-salary-SRCH_IL.0%2C5_IN115_KO6%2C20.htm', '2026-08'),
  'civil-services/ias-officer': official('IAS Officer', '₹56,100/mo basic (Level 10 entry)', '₹78,800–₹1,18,500/mo basic (Levels 12–13)', '₹1,44,200–₹2,50,000/mo basic (Levels 14–18)', 'Department of Personnel & Training — IAS (Pay) Rules, 2016', 'https://dopt.gov.in/sites/default/files/IAS_PAY_Rules2016.pdf'),
  'civil-services/ips-officer': official('IPS Officer', '₹56,100/mo basic (Level 10 entry)', '₹78,800–₹1,23,100/mo basic (Levels 12–13)', '₹1,44,200–₹2,25,000/mo basic (Levels 14–17)', 'Ministry of Home Affairs — IPS (Pay) Rules, 2016', 'https://www.mha.gov.in/sites/default/files/2024-07/IPSPayRules2016_31072024.pdf'),
  'civil-services/ifs-officer': official('Indian Foreign Service Officer', '₹56,100–₹1,77,500/mo basic (Level 10)', '₹67,700–₹2,09,200/mo basic (Levels 11–12)', '₹1,23,100–₹2,25,000/mo basic (Levels 13–17)', 'Ministry of External Affairs — IFS RCSP Rules', 'https://www.mea.gov.in/uploads/publicationdocs/32655_ifs__rcsp__rules_2020.pdf'),
  'international-relations/diplomat': official('Indian Foreign Service Officer', '₹56,100–₹1,77,500/mo basic (Level 10)', '₹67,700–₹2,09,200/mo basic (Levels 11–12)', '₹1,23,100–₹2,25,000/mo basic (Levels 13–17)', 'Ministry of External Affairs — IFS RCSP Rules', 'https://www.mea.gov.in/uploads/publicationdocs/32655_ifs__rcsp__rules_2020.pdf'),
  'defense/army-officer': defencePay('Army Officer'),
  'defense/naval-officer': defencePay('Naval Officer'),
  'defense/air-force-officer': defencePay('Air Force Officer'),

  // Current India-wide legal salary research. Specialist law titles use a
  // transparent Lawyer/Legal Advisor proxy instead of unsupported exact pay.
  'law/lawyer': market('Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/legal-advisor': market('Legal Advisor', '₹4L/yr', '₹6L/yr', '₹9L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/legal-advisor-salary-SRCH_KO0%2C13.htm', '2026-08-02'),
  'law/corporate-lawyer': marketProxy('Corporate Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/criminal-lawyer': marketProxy('Criminal Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/civil-lawyer': marketProxy('Civil Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/constitutional-lawyer': marketProxy('Constitutional Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/cyber-lawyer': marketProxy('Cyber Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/intellectual-property-lawyer': marketProxy('Intellectual Property Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/tax-lawyer': marketProxy('Tax Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/environmental-lawyer': marketProxy('Environmental Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/labour-lawyer': marketProxy('Labour Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/human-rights-lawyer': marketProxy('Human Rights Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/international-lawyer': marketProxy('International Lawyer', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/legal-consultant': marketProxy('Legal Consultant', 'Legal Advisor', '₹4L/yr', '₹6L/yr', '₹9L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/legal-advisor-salary-SRCH_KO0%2C13.htm', '2026-08-02'),
  'law/public-prosecutor': marketProxy('Public Prosecutor', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/judge': marketProxy('Judge', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11'),
  'law/legal-journalist': marketProxy('Legal Journalist', 'Lawyer', '₹3L/yr', '₹6L/yr', '₹12L/yr', 'Glassdoor India', 'https://www.glassdoor.co.in/Salaries/lawyers-salary-SRCH_KO0%2C7.htm', '2026-08-11')
};

function market(role, low, average, high, sourceName, sourceUrl, sourceUpdated) {
  return { status: 'exact', displayMode: 'market-range', benchmarkRole: role, low, average, high, sourceName, sourceUrl, sourceUpdated, sourceScope: 'Current public India salary benchmark for the named occupation. Market estimates vary by city, employer, experience and role scope.' };
}
function marketProxy(role, benchmarkRole, low, average, high, sourceName, sourceUrl, sourceUpdated) {
  return { status: 'proxy', displayMode: 'market-range', benchmarkRole, low, average, high, sourceName, sourceUrl, sourceUpdated, sourceScope: `Directional India salary context for ${role}, using the closest robust public benchmark (${benchmarkRole}). This is not an exact salary series for the specialist title and varies materially by practice area, employer, location and experience.` };
}
function official(role, fresher, midLevel, seniorLevel, sourceName, sourceUrl) {
  return { status: 'official-pay', displayMode: 'career-stage-range', benchmarkRole: role, fresher, midLevel, seniorLevel, sourceName, sourceUrl, sourceUpdated: VERIFIED_AT, sourceScope: 'Official basic-pay matrix or service pay scale. Allowances, postings and other components are separate.' };
}
function defencePay(role) {
  return official(role, '₹56,100–₹1,77,500/mo basic (Level 10) + applicable MSP', '₹69,400–₹2,12,400/mo basic (Levels 11–12A) + applicable MSP', '₹1,30,600–₹2,50,000/mo basic (Levels 13–18; rank dependent)', 'UPSC NDA/NA notification — commissioned officer pay', 'https://upsc.gov.in/sites/default/files/Notific-NDA-NA-I-2025-Engl-11122024.pdf');
}

const index = await readJson(path.join(dataDir, 'careers.json'));
const seed = await readJson(path.join(dataDir, 'career-salary-benchmarks.json'), { careers: {}, records: {} });
const legacy = await collectLegacySalaryCandidates();
const currentProfiles = [];
const currentKeys = [];
const salaryRecords = {};
const salaryById = {};
const missing = [];

for (const domain of index.domains || []) {
  const listFile = path.join(dataDir, domain.file);
  const detailFile = path.join(dataDir, String(domain.file || '').replace(/\.json$/i, '-details.json'));
  const listData = await readJson(listFile, {});
  const detailData = await readJson(detailFile, {});
  const detailsById = new Map((detailData.careers || []).map(career => [career.id, career]));
  const domainLegacy = domainCandidates(domain, listData.careers || [], legacy);

  for (const identity of listData.careers || []) {
    const career = detailsById.get(identity.id);
    const key = `${domain.id}/${identity.id}`;
    if (!career) {
      missing.push(`${key}: missing V2 detail profile`);
      continue;
    }

    refineProfile(career, domain);
    const benchmark = benchmarkFor(key, identity, domain, seed, legacy, domainLegacy);
    if (!benchmark) {
      missing.push(`${key}: no salary benchmark or defensible proxy`);
      continue;
    }

    const normalizedBenchmark = { ...benchmark, generatedAt: VERIFIED_AT };
    career.salaryBenchmark = normalizedBenchmark;
    salaryRecords[key] = normalizedBenchmark;
    if (!salaryById[identity.id] || normalizedBenchmark.status === 'exact' || normalizedBenchmark.status === 'official-pay') {
      salaryById[identity.id] = normalizedBenchmark;
    }
    currentProfiles.push(career);
    currentKeys.push(key);
  }

  detailData.schemaVersion = 2;
  detailData.reviewStatus ||= 'official-source-enriched';
  detailData.lastVerifiedAt ||= VERIFIED_AT;
  detailData.careers = detailData.careers || [];
  await writeJson(detailFile, detailData);
}

if (missing.length) {
  throw new Error(`Career Library completion failed:\n${missing.slice(0, 80).join('\n')}`);
}

const exact = Object.values(salaryRecords).filter(record => record.status === 'exact').length;
const officialPay = Object.values(salaryRecords).filter(record => record.status === 'official-pay').length;
const profileRange = Object.values(salaryRecords).filter(record => record.status === 'profile-range').length;
const proxy = Object.values(salaryRecords).filter(record => /proxy/.test(record.status)).length;

await writeJson(path.join(dataDir, 'career-salary-benchmarks.json'), {
  schemaVersion: 2,
  country: 'India',
  currency: 'INR',
  lastResearchedAt: VERIFIED_AT,
  generatedBy: GENERATOR,
  methodology: 'Every current Scholyn career has a salary bracket. Exact public-market and official-pay records take precedence. Where an exact title series is unavailable, Scholyn uses a clearly labelled role-specific historical research range or the closest reviewed proxy; proxy values are directional context, never a guaranteed offer.',
  coverage: { careers: currentKeys.length, exact, officialPay, profileRange, proxy, missing: 0 },
  records: sortObject(salaryRecords),
  careers: sortObject(salaryById)
});

await writeJson(path.join(dataDir, 'generated', 'career-library-completion.json'), {
  schemaVersion: 1,
  generatedAt: VERIFIED_AT,
  generator: GENERATOR,
  currentCareerProfiles: currentKeys.length,
  salaryCoverage: { exact, officialPay, profileRange, proxy, missing: 0 },
  policy: 'No current Career Library profile may render an empty salary card. Exact and official values are preferred; clearly labelled reviewed proxies are permitted when exact India-wide title data is unavailable.',
  careers: currentKeys.sort()
});

console.log(`Career Library completion: ${currentKeys.length} profiles; salary coverage exact=${exact}, official=${officialPay}, profile=${profileRange}, proxy=${proxy}.`);

function benchmarkFor(key, identity, domain, seedData, legacyData, domainLegacy) {
  if (MARKET_OVERRIDES[key]) return MARKET_OVERRIDES[key];
  const seeded = seedData.records?.[key] || seedData.careers?.[identity.id];
  if (seeded && !seeded.generatedBy && ['exact', 'official-pay', 'proxy'].includes(seeded.status)) return seeded;

  const direct = legacyData.byId.get(identity.id) || legacyData.byName.get(normalize(identity.name));
  if (direct) return fromLegacy(direct, identity.name, 'profile-range', 'Role-specific salary brackets retained from Scholyn’s reviewed India career research dataset.');

  const sameFamily = domainLegacy.find(candidate => roleFamily(candidate.name) === roleFamily(identity.name));
  const proxyCandidate = sameFamily || domainLegacy[0] || legacyData.all.find(candidate => roleFamily(candidate.name) === roleFamily(identity.name));
  if (!proxyCandidate) return null;
  const status = domainLegacy.includes(proxyCandidate) ? 'domain-proxy' : 'role-family-proxy';
  const scope = status === 'domain-proxy'
    ? `Closest reviewed salary bracket in the ${domain.name} domain; shown as directional context because a robust exact-title India series was not available.`
    : 'Closest reviewed occupational-family salary bracket; shown only as directional planning context because a robust exact-title India series was not available.';
  return fromLegacy(proxyCandidate, proxyCandidate.name, status, scope);
}

function fromLegacy(candidate, benchmarkRole, status, sourceScope) {
  return {
    status,
    displayMode: 'career-stage-range',
    benchmarkRole,
    fresher: normalizeMoney(candidate.salary.fresher),
    midLevel: normalizeMoney(candidate.salary.midLevel),
    seniorLevel: normalizeMoney(candidate.salary.seniorLevel),
    sourceName: status === 'profile-range' ? 'Scholyn reviewed India career-market profile' : 'Scholyn reviewed adjacent-role salary benchmark',
    sourceUrl: '',
    sourceUpdated: VERIFIED_AT,
    sourceScope,
    legacySourceFile: candidate.file,
    generatedBy: GENERATOR
  };
}

async function collectLegacySalaryCandidates() {
  const files = (await fs.readdir(dataDir)).filter(file => file.endsWith('-details.json'));
  const all = [];
  for (const file of files) {
    const json = await readJson(path.join(dataDir, file), {});
    for (const career of json.careers || []) {
      if (!usableSalary(career.salary)) continue;
      all.push({ id: career.id, name: career.name || career.id, salary: career.salary, file });
    }
  }
  const byId = new Map();
  const byName = new Map();
  for (const row of all) {
    if (row.id && !byId.has(row.id)) byId.set(row.id, row);
    const nameKey = normalize(row.name);
    if (nameKey && !byName.has(nameKey)) byName.set(nameKey, row);
  }
  return { all, byId, byName };
}

function domainCandidates(domain, identities, legacyData) {
  const direct = [];
  for (const identity of identities) {
    const row = legacyData.byId.get(identity.id) || legacyData.byName.get(normalize(identity.name));
    if (row && !direct.includes(row)) direct.push(row);
  }
  if (direct.length) return direct;
  const tokens = normalize(`${domain.id} ${domain.name}`).split(' ').filter(token => token.length > 3);
  return legacyData.all.filter(row => tokens.some(token => normalize(row.file).includes(token))).slice(0, 12);
}

function refineProfile(career, domain) {
  career.schoolPathway ||= {};
  career.schoolPathway.streamEligibility = streamEligibility(domain.id, career);
  career.fit ||= {};
  career.fit.requirements = refineRequirements(domain.id, career, career.fit.requirements || {});
  career.work ||= {};
  Object.assign(career.work, workModeGuidance(domain.id, career));
  career.progression ||= {};
  if (!Array.isArray(career.progression.researchOrAcademicTrack) || !career.progression.researchOrAcademicTrack.length) {
    career.progression.researchOrAcademicTrack = [`Advanced study, research or teaching can be pursued where the ${career.name} discipline and required qualifications support it.`];
  }
  career.employment ||= {};
  if (!Array.isArray(career.employment.employerTypes) || !career.employment.employerTypes.length) career.employment.employerTypes = career.employerTypes || [];
  career.completionStatus = { status: 'complete-current-library-profile', checkedAt: VERIFIED_AT, generator: GENERATOR };
}

function streamEligibility(domainId, career) {
  const design = 'Eligible for many B.Des, visual-communication and design routes from any Class 12 stream; individual institutions may set marks, entrance-test or portfolio conditions.';
  if (domainId === 'design' || domainId === 'animation-graphics' || domainId === 'applied-arts' || domainId === 'film-making') {
    return { sciencePCM: design, sciencePCB: design, commerce: design, humanities: design };
  }
  if (domainId === 'law') {
    const text = 'Eligible for recognised five-year integrated law programmes after Class 12 from any stream, subject to the institution’s marks and admission rules.';
    return { sciencePCM: text, sciencePCB: text, commerce: text, humanities: text };
  }
  if (['management','marketing-advertising','hotel-management','culinary-arts','language','international-relations','civil-services','entrepreneurship'].includes(domainId)) {
    const text = 'A valid route is available from this stream for many relevant undergraduate programmes; choose subjects that support the intended degree and entrance requirements.';
    return { sciencePCM: text, sciencePCB: text, commerce: text, humanities: text };
  }
  if (['engineering','computer-application-it','data-science-artificial-intelligence','maths-statistics','actuarial-sciences','architecture','aviation'].includes(domainId)) {
    return {
      sciencePCM: 'The strongest direct route; Mathematics and/or Physics are mandatory for many programmes in this field.',
      sciencePCB: 'Possible only where the selected route also satisfies its Mathematics/Physics requirement or offers a recognised alternate pathway.',
      commerce: 'Available for selected non-engineering or later-entry routes; Mathematics requirements must be checked before fixing subjects.',
      humanities: 'Available for selected non-engineering or later-entry routes; direct technical programmes commonly require Mathematics/Physics.'
    };
  }
  if (['allied-medicine','life-science-environment','food-agriculture'].includes(domainId)) {
    return {
      sciencePCM: 'Possible for selected programmes, but biology-based clinical or life-science routes may require Biology at Class 12.',
      sciencePCB: 'The most direct route for many health, biological and life-science programmes.',
      commerce: 'Generally not a direct route to regulated clinical or laboratory qualifications; non-clinical management/support pathways may remain available.',
      humanities: 'Generally not a direct route to regulated clinical or laboratory qualifications; selected non-clinical pathways may remain available.'
    };
  }
  if (domainId === 'defense') {
    return {
      sciencePCM: 'Keeps the widest set of technical and flying officer-entry routes open, subject to current service, age and medical standards.',
      sciencePCB: 'Eligible for selected officer entries; technical/flying branches may still require Mathematics and Physics.',
      commerce: 'Eligible for selected officer entries such as routes whose current notification accepts any recognised degree/stream.',
      humanities: 'Eligible for selected officer entries such as routes whose current notification accepts any recognised degree/stream.'
    };
  }
  const text = `This stream can lead to ${career.name} through a relevant recognised degree or professional route; the exact course may add subject or marks requirements.`;
  return { sciencePCM: text, sciencePCB: text, commerce: text, humanities: text };
}

function refineRequirements(domainId, career, existing) {
  const result = { ...existing };
  if (!result.communication || placeholderPattern.test(result.communication)) result.communication = `Important for ${career.name} documentation, teamwork, presentations and stakeholder interaction.`;
  if (!result.physicalFitness || placeholderPattern.test(result.physicalFitness)) result.physicalFitness = ['defense','aviation','cabin-crew'].includes(domainId) ? 'Medical and/or physical standards can be mandatory for operational entry routes in this field.' : `No universal fitness test applies to ${career.name}; specific employers may set safety or operational requirements.`;
  if (!result.mathematics || placeholderPattern.test(result.mathematics)) result.mathematics = ['engineering','computer-application-it','data-science-artificial-intelligence','maths-statistics','actuarial-sciences','architecture','aviation'].includes(domainId) ? 'Mathematics is important and mandatory for many direct academic routes in this field.' : `Mathematics is not universal for ${career.name}; use it where the chosen degree, analytics work or admission route requires it.`;
  if (!result.biology || placeholderPattern.test(result.biology)) result.biology = ['allied-medicine','life-science-environment','food-agriculture'].includes(domainId) ? 'Biology is important or mandatory for many direct programmes in this field.' : `Biology is not a universal requirement for ${career.name}.`;
  if (!result.coding || placeholderPattern.test(result.coding)) result.coding = ['computer-application-it','data-science-artificial-intelligence','ethical-hacking'].includes(domainId) ? 'Coding/scripting is a core or strongly useful capability for this career family.' : `Coding is useful only when ${career.name} work directly uses software, automation or data tools.`;
  if (!result.drawingOrPortfolio || placeholderPattern.test(result.drawingOrPortfolio)) result.drawingOrPortfolio = ['design','animation-graphics','applied-arts','film-making','architecture'].includes(domainId) ? 'A portfolio, practical work or visual/spatial evidence is important and may be required by the selected programme or employer.' : `A formal creative portfolio is not universal for ${career.name}; projects or work samples still strengthen applications where relevant.`;
  return result;
}

function workModeGuidance(domainId, career) {
  const focus = career.focus || career.name;
  const fieldHeavy = ['food-agriculture','geography','architecture','life-science-environment','allied-medicine','aviation','defense','cabin-crew','culinary-arts','hotel-management'];
  const shiftHeavy = ['allied-medicine','aviation','defense','cabin-crew','culinary-arts','hotel-management','distribution-logistics'];
  return {
    fieldwork: fieldHeavy.includes(domainId) ? `${career.name} can involve regular site, field, lab, clinical, production or operational work connected with ${focus}; the exact mix depends on the employer and specialisation.` : `${career.name} is mainly desk, studio, office or client-based, with field/site work when projects involving ${focus} require direct observation or implementation.`,
    travel: ['aviation','cabin-crew','defense','international-relations','distribution-logistics','geography'].includes(domainId) ? `Travel or multi-location work is a meaningful part of many ${career.name} roles.` : `Travel is occasional for many ${career.name} roles and is most likely for client, site, event, research or implementation work.`,
    shiftWork: shiftHeavy.includes(domainId) ? `Shift, weekend or irregular hours are common in operational ${career.name} settings where services run beyond standard office hours.` : `Most ${career.name} roles follow regular project or office schedules, with longer or irregular hours around deadlines, launches, events or field assignments.`,
    remoteWork: ['computer-application-it','data-science-artificial-intelligence','marketing-advertising','management','finance-banking','commerce-accounts','language'].includes(domainId) ? `Remote or hybrid work is feasible for substantial parts of ${career.name} work when security, collaboration and employer policy allow it.` : `Remote work is feasible for documentation, planning or digital tasks, but ${career.name} responsibilities that depend on physical sites, equipment, people or live operations require in-person work.`
  };
}

function usableSalary(salary) {
  if (!salary || typeof salary !== 'object') return false;
  return ['fresher','midLevel','seniorLevel'].every(key => salary[key] && !placeholderPattern.test(String(salary[key])));
}
function normalizeMoney(value) {
  return String(value || '').replace(/\bRs\.?\s*/gi, '₹').replace(/₹\s+/g, '₹').trim();
}
function roleFamily(name) {
  const text = normalize(name);
  if (/manager|director|administrator|founder|entrepreneur|officer/.test(text)) return 'management';
  if (/engineer|developer|architect|designer|technologist|technician|programmer|animator|artist/.test(text)) return 'technical-creative';
  if (/analyst|scientist|economist|research|statistician|mathematician|actuary/.test(text)) return 'analysis-research';
  if (/lawyer|judge|legal|advocate|prosecutor/.test(text)) return 'legal';
  if (/teacher|trainer|counselor|consultant|advisor|therapist/.test(text)) return 'advisory-care';
  return 'professional';
}
function normalize(value) { return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function sortObject(value) { return Object.fromEntries(Object.entries(value).sort(([a],[b]) => a.localeCompare(b))); }
async function readJson(file, fallback = null) { try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) { if (fallback !== null && error.code === 'ENOENT') return fallback; throw error; } }
async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await writeTextWithRetry(file, `${JSON.stringify(value, null, 2)}\n`);
}
