#!/usr/bin/env node
import fs from 'node:fs/promises';

const DATA_PATH = 'data/study-abroad.json';
const REVIEW_DATE = '2026-08-16';
const data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
const countryIds = data.priorityCountryIds || data.countries.map(country => country.id);

const additionalSources = [
  source('daad-visa', 'DAAD Visas', 'https://www.daad.de/en/studying-in-germany/living-in-germany/visa/', 2, ['germany'], 'official-national-education-agency'),
  source('new-zealand-student-fund-requirements', 'Immigration New Zealand Student Fund Requirements', 'https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/providing-evidence-and-documents-to-support-your-visa-application/student-fund-requirements/', 1, ['new-zealand'], 'government-immigration'),
  source('new-zealand-fees-processing-times', 'Immigration New Zealand Fees, Decision Times and Where to Apply', 'https://www.immigration.govt.nz/process-to-apply/applying-for-a-visa/fees-processing-times-and-refunds/fees-decision-times-and-where-to-apply/', 1, ['new-zealand'], 'government-immigration'),
  source('netherlands-study-residence-permit', 'IND Student Residence Permit for Higher Education', 'https://ind.nl/en/residence-permits/study/student-residence-permit-for-university-or-higher-professional-education', 1, ['netherlands'], 'government-immigration'),
  source('netherlands-income-requirements-study', 'IND Income Requirements for Study', 'https://ind.nl/en/income-requirements-study', 1, ['netherlands'], 'government-immigration'),
  source('singapore-ihl-students-pass', 'ICA Student Pass for Institutes of Higher Learning', 'https://www.ica.gov.sg/reside/STP/apply/ihl', 1, ['singapore'], 'government-immigration'),
  source('italy-stay-information', 'Study in Italy Information for Your Stay', 'https://studyinitaly.esteri.it/Static/InformazioniSoggiorno', 2, ['italy'], 'official-national-education-agency'),
  source('uae-higher-education', 'UAE Higher Education', 'https://u.ae/en/information-and-services/education/higher-education', 1, ['uae'], 'government-education'),
  source('ielts-official', 'IELTS Official', 'https://ielts.org/', 2, [], 'official-exam-provider'),
  source('toefl-official', 'ETS TOEFL', 'https://www.ets.org/toefl.html', 2, [], 'official-exam-provider'),
  source('pte-academic-official', 'Pearson PTE Academic', 'https://www.pearsonpte.com/pte-academic/', 2, [], 'official-exam-provider'),
  source('duolingo-english-test-official', 'Duolingo English Test', 'https://englishtest.duolingo.com/', 2, [], 'official-exam-provider'),
  source('sat-official', 'College Board SAT', 'https://satsuite.collegeboard.org/sat', 2, [], 'official-exam-provider'),
  source('act-official', 'ACT Test', 'https://www.act.org/', 2, [], 'official-exam-provider'),
  source('gre-official', 'ETS GRE', 'https://www.ets.org/gre.html', 2, [], 'official-exam-provider'),
  source('gmat-official', 'GMAT Exam', 'https://www.mba.com/exams/gmat-exam', 2, [], 'official-exam-provider'),
  source('mcat-official', 'AAMC MCAT', 'https://students-residents.aamc.org/register-mcat-exam/register-mcat-exam', 2, [], 'official-exam-provider'),
  source('ucat-official', 'UCAT Consortium', 'https://www.ucat.ac.uk/', 2, [], 'official-exam-provider'),
  source('lnat-official', 'LNAT Consortium', 'https://lnat.ac.uk/', 2, [], 'official-exam-provider')
];

for (const entry of additionalSources) upsertById(data.sources, entry);

data.schemaVersion = 1;
data.libraryStatus = 'phase-2-india-student-decision-enrichment';
data.lastVerified = REVIEW_DATE;

upsertById(data.sections, {
  id: 'fees',
  title: 'Fees and Budget',
  purpose: 'Which official fee proof do I need?',
  path: '/study-abroad/fees/'
});

data.studentNeedsModel = [
  need('country-fit', 'Country fit', ['Study level after Class 12 or graduation', 'Budget comfort', 'Weather, language and city fit', 'Post-study pathway realism'], ['Country official education agency', 'Government immigration source']),
  need('course-selection', 'Course and specialization choice', ['Exact programme title', 'Duration and credits', 'Prerequisite subjects', 'Professional recognition where required'], ['University course page', 'National course finder where official']),
  need('university-shortlist', 'College and university shortlist', ['Official name and campus', 'International admissions page', 'Application level', 'Programme page and fee page'], ['University official website', 'Government or national agency institution finder']),
  need('admission-route', 'Admissions and entrance route', ['Entry requirements', 'English proof', 'Academic tests', 'Portfolio, interview or work experience'], ['University admissions page', 'Official exam provider']),
  need('fees-budget', 'Fees and total budget', ['Tuition', 'Mandatory fees and deposits', 'Living-cost proof', 'Health cover, visa and travel'], ['University fee schedule', 'Government visa fee and financial evidence page']),
  need('scholarships-funding', 'Scholarships and funding', ['Eligibility', 'Award type', 'Deadline', 'Whether Indian applicants are included'], ['Scholarship provider page', 'University scholarship page']),
  need('visa-status', 'Visa and immigration status', ['Correct visa category', 'Accepted institution status', 'Financial proof', 'Biometrics, interview and arrival rules'], ['Government immigration source only']),
  need('arrival-careers', 'Arrival, work and career planning', ['Accommodation', 'Registration after arrival', 'Work permission', 'Internship and post-study route'], ['Government immigration source', 'University international office'])
];

data.indiaStudentDecisionJourney = [
  journey('Profile and passport readiness', ['Check passport validity, name consistency, transcripts and marksheets.', 'Create a document folder with scans, translations where required and parents or sponsor financial evidence.']),
  journey('Country and course shortlist', ['Shortlist destinations by degree duration, tuition, living-cost proof, intakes and work-right boundaries.', 'Use official country education portals before relying on rankings or social posts.']),
  journey('University and programme evidence', ['Open the official international admissions page for each university.', 'Save the exact programme page, entry requirements page, tuition or fee page and scholarship page.']),
  journey('Exams and academic proof', ['Confirm whether IELTS, TOEFL, PTE, Duolingo, SAT, ACT, GRE, GMAT, MCAT, UCAT or LNAT is required by the programme.', 'Book tests from official providers and align results with application deadlines.']),
  journey('Applications and offers', ['Submit applications through the university or official national portal.', 'Track conditional offer conditions, deposits, CAS, I-20, CoE, LOA, enrolment letter or equivalent document.']),
  journey('Visa and funds', ['Use only the government immigration source for visa category, fee, biometrics, interview, health insurance and financial proof.', 'Do not make irreversible travel payments until the official visa or permission is issued.']),
  journey('Arrival and compliance', ['Check immigration entry timing, student registration, residence card, local address, health cover and bank-account steps.', 'Stay within official work and study conditions throughout the programme.'])
];

data.feePlanningModel = {
  title: 'India-facing fee and budget evidence model',
  sourceLimitedNotice: 'Amounts are intentionally treated as volatile. Students must replace planning defaults with official university fee schedules and government visa or financial-evidence pages before applying.',
  components: [
    feeComponent('tuition', 'Official tuition or programme fee', 'Exact programme fee for the intake, level and campus.', 'University programme page or fee schedule.'),
    feeComponent('mandatory-fees', 'Mandatory university fees', 'Application fee, enrolment deposit, lab, library, technology, student services or other compulsory charges.', 'University fee schedule or offer letter.'),
    feeComponent('scholarship-discount', 'Scholarship or tuition discount', 'Award amount, renewal rule, eligibility and whether Indian applicants are included.', 'Scholarship provider or university scholarship page.'),
    feeComponent('living-cost-proof', 'Living-cost proof', 'Funds required for housing, food, transport and personal expenses where immigration rules require proof.', 'Government immigration financial-evidence page.'),
    feeComponent('health-cover', 'Health insurance or healthcare surcharge', 'Mandatory health cover, insurance enrolment or healthcare surcharge tied to the visa.', 'Government immigration or university international office page.'),
    feeComponent('visa-application', 'Visa application and biometrics', 'Application fee, biometrics, interview, VAC or service-provider charges where applicable.', 'Government immigration fee page or official visa application portal.'),
    feeComponent('travel-arrival', 'Travel and arrival setup', 'Flights, temporary accommodation, winter clothing, local SIM, transit and initial food or transport.', 'Student planning estimate supported by arrival guidance.'),
    feeComponent('exchange-buffer', 'Currency and contingency buffer', 'Exchange-rate movement, bank charges, refundable deposits and emergency reserve.', 'Student planning estimate; never presented as official university or visa cost.')
  ],
  minimumEvidenceBeforeApply: [
    'Official programme page or admission page for the selected intake.',
    'Official tuition or fee schedule for the selected programme.',
    'Official scholarship page if a discount is assumed.',
    'Government immigration page for visa fee, financial proof, health cover and work rights.',
    'Offer letter or admission confirmation before any visa record is treated as ready.'
  ]
};

data.courseFeePlanningRecords = [
  courseFeeRecord('computer-science-software', 'Computer Science, Software Engineering and Cybersecurity', ['Bachelor', 'Master', 'Graduate certificate'], ['usa', 'canada', 'united-kingdom', 'australia', 'germany', 'ireland', 'netherlands', 'singapore']),
  courseFeeRecord('data-science-ai', 'Data Science, Artificial Intelligence and Analytics', ['Master', 'Graduate diploma', 'PhD'], ['usa', 'canada', 'united-kingdom', 'australia', 'germany', 'france', 'netherlands', 'ireland']),
  courseFeeRecord('engineering-technology', 'Engineering and Technology', ['Bachelor', 'Master', 'PhD'], ['usa', 'canada', 'united-kingdom', 'australia', 'germany', 'new-zealand', 'italy', 'uae']),
  courseFeeRecord('business-management-mba', 'Business, Management and MBA', ['Bachelor', 'Master', 'MBA'], ['usa', 'canada', 'united-kingdom', 'australia', 'france', 'singapore', 'uae', 'ireland']),
  courseFeeRecord('finance-economics-accounting', 'Finance, Economics and Accounting', ['Bachelor', 'Master', 'MBA'], ['united-kingdom', 'usa', 'canada', 'australia', 'france', 'singapore', 'netherlands', 'ireland']),
  courseFeeRecord('health-medicine-public-health', 'Health Sciences, Medicine and Public Health', ['Bachelor', 'Master', 'Professional degree'], ['usa', 'united-kingdom', 'canada', 'australia', 'new-zealand', 'ireland', 'italy']),
  courseFeeRecord('design-architecture-creative', 'Design, Fashion, Architecture and Creative Arts', ['Bachelor', 'Master', 'Portfolio pathway'], ['united-kingdom', 'usa', 'italy', 'france', 'australia', 'canada', 'singapore', 'uae']),
  courseFeeRecord('law-policy-international-relations', 'Law, Public Policy and International Relations', ['Bachelor', 'Master', 'Professional pathway'], ['united-kingdom', 'usa', 'canada', 'australia', 'netherlands', 'ireland', 'france']),
  courseFeeRecord('hospitality-tourism-sports', 'Hospitality, Tourism and Sports Management', ['Diploma', 'Bachelor', 'Master'], ['australia', 'new-zealand', 'canada', 'singapore', 'uae', 'france', 'italy']),
  courseFeeRecord('research-phd-doctoral', 'Research, PhD and Doctoral Pathways', ['PhD', 'Doctorate', 'Research master'], ['usa', 'united-kingdom', 'canada', 'australia', 'germany', 'france', 'netherlands', 'ireland'])
];

data.visaDecisionRecords = [
  visaRecord('usa', 'F-1 academic student visa or M-1 vocational route', ['Confirm the institution is SEVP-certified.', 'Receive Form I-20 from the school.', 'Complete SEVIS and DS-160 steps.', 'Schedule the visa interview from India and prepare financial evidence.', 'Carry passport, visa and Form I-20 for U.S. entry.'], ['usa-student-visa', 'usa-sevp-school-search', 'usa-study-in-the-states', 'uscis-students-employment', 'uscis-opt', 'uscis-stem-opt']),
  visaRecord('united-kingdom', 'Student visa', ['Confirm the university is a licensed student sponsor.', 'Receive CAS from the sponsor.', 'Prepare funds, English evidence, ATAS or TB evidence where applicable.', 'Apply online from outside the UK no earlier than the official window.', 'Use the eVisa or permission record as instructed after approval.'], ['uk-student-visa', 'study-uk']),
  visaRecord('canada', 'Study permit', ['Confirm the institution is a designated learning institution where required.', 'Collect letter of acceptance and financial evidence.', 'Check provincial attestation or current policy requirements before applying.', 'Apply through the official IRCC account and complete biometrics if required.', 'Maintain permit conditions and check PGWP rules before changing programme or school.'], ['canada-study-permit', 'educanada']),
  visaRecord('australia', 'Student visa subclass 500', ['Confirm admission and provider evidence.', 'Prepare Confirmation of Enrolment, Genuine Student evidence, English, health cover and financial evidence.', 'Apply through the official immigration account.', 'Check visa grant conditions before working or changing study load.', 'Keep health cover and enrolment active.'], ['australia-student-visa', 'study-australia']),
  visaRecord('germany', 'Student visa or prospective student visa', ['Confirm whether admission is final or still pending.', 'Use DAAD and German mission guidance for the correct student or prospective-student route.', 'Prepare admission evidence, financing proof, health insurance and accommodation plan.', 'Book the visa appointment early from India.', 'Complete city registration and residence steps after arrival where applicable.'], ['daad-visa', 'daad', 'daad-programmes']),
  visaRecord('ireland', 'Study visa or long-stay study permission', ['Confirm whether the course is longer than 90 days.', 'Prepare enrolment letter and fee-payment evidence.', 'Apply through the official Irish visa route if a visa is required.', 'Register immigration permission after arrival for longer stays.', 'Keep course attendance and permission conditions current.'], ['ireland-study-visa', 'education-ireland']),
  visaRecord('france', 'Student long-stay visa route', ['Secure admission or pre-enrolment evidence from the higher education institution.', 'Use France-Visas to check the correct category and required documents.', 'Prepare funding, accommodation, insurance and academic documents.', 'Follow the official application and service-provider process for India.', 'Complete validation or residence steps after arrival when required.'], ['france-visas-student', 'campus-france']),
  visaRecord('new-zealand', 'Fee Paying Student Visa', ['Receive an offer from an approved education provider.', 'Prepare tuition-fee and living-cost evidence from official Immigration New Zealand rules.', 'Apply online and upload health, character and funds documents.', 'Allow for official processing-time guidance before booking travel.', 'Apply for further permission before the current visa expires if study continues.'], ['new-zealand-study-visa', 'new-zealand-student-fund-requirements', 'new-zealand-fees-processing-times', 'study-new-zealand']),
  visaRecord('netherlands', 'Student residence permit through recognised sponsor', ['Choose a recognised educational institution.', 'The institution normally submits the residence-permit application to IND.', 'Provide proof of income for the required study period.', 'Check work, internship and orientation-year rules separately.', 'Collect the residence document and keep sponsor conditions valid.'], ['netherlands-ind-study', 'netherlands-study-residence-permit', 'netherlands-income-requirements-study', 'studyinnl']),
  visaRecord('singapore', "Student's Pass", ['Receive acceptance for full-time study at an eligible education institution.', 'Use the ICA Student Pass route for IHL or the appropriate school type.', 'Submit Student Pass application through the official system.', 'Use the in-principle approval for entry where applicable.', 'Complete formalities in Singapore and keep pass conditions valid.'], ['singapore-student-pass', 'singapore-ihl-students-pass']),
  visaRecord('italy', 'Study visa and post-arrival residence permit', ['Use Universitaly or the institution route for pre-enrolment where required.', 'Check the student visa route through Study in Italy and the Italian mission in India.', 'Prepare admission, accommodation, health insurance and financial documents.', 'Apply for the study visa before travel.', 'Apply for the residence permit within the official post-arrival window for stays over three months.'], ['study-in-italy-visa', 'italy-stay-information', 'universitaly']),
  visaRecord('uae', 'Student residence visa through university or sponsor route', ['Confirm admission to the UAE institution or branch campus.', 'Check whether the university, parent sponsor or eligible long-term route applies.', 'Prepare passport, admission evidence, medical fitness and Emirates ID steps where required.', 'Use official UAE government and institution instructions for fees and validity.', 'Renew or update residence status before expiry.'], ['uae-student-visa', 'uae-higher-education'])
];

data.examPlanningRecords = [
  examRecord('ielts', 'IELTS Partners', ['ielts-official'], ['English-language proof for university admission, professional registration or immigration where accepted.'], countryIds),
  examRecord('toefl', 'ETS', ['toefl-official'], ['English-language proof for universities that accept TOEFL iBT scores.'], countryIds),
  examRecord('pte', 'Pearson', ['pte-academic-official'], ['Computer-based English proof for study, work or migration routes where accepted.'], countryIds),
  examRecord('duolingo', 'Duolingo', ['duolingo-english-test-official'], ['Online English proof only when the target university and visa route accept it.'], countryIds),
  examRecord('sat', 'College Board', ['sat-official'], ['Undergraduate admission evidence, strongest for U.S. applications and selected universities elsewhere.'], ['usa', 'canada', 'singapore', 'uae']),
  examRecord('act', 'ACT', ['act-official'], ['Undergraduate admission evidence, strongest for U.S. applications and selected universities elsewhere.'], ['usa', 'canada']),
  examRecord('gre', 'ETS', ['gre-official'], ['Graduate admission evidence for selected masters, PhD, business and law programmes.'], ['usa', 'canada', 'united-kingdom', 'australia', 'germany', 'netherlands', 'singapore']),
  examRecord('gmat', 'GMAC', ['gmat-official'], ['Graduate management admission evidence for MBA and business masters programmes.'], ['usa', 'canada', 'united-kingdom', 'australia', 'france', 'singapore', 'uae']),
  examRecord('mcat', 'AAMC', ['mcat-official'], ['Medical-school admission test for programmes that explicitly require MCAT.'], ['usa', 'canada']),
  examRecord('ucat', 'UCAT Consortium', ['ucat-official'], ['Medicine and dentistry selection test for universities that use UCAT or UCAT ANZ routes.'], ['united-kingdom', 'australia', 'new-zealand']),
  examRecord('lnat', 'LNAT Consortium', ['lnat-official'], ['Law admission test for universities that explicitly list LNAT as a requirement.'], ['united-kingdom'])
];

for (const exam of data.exams || []) {
  const planning = data.examPlanningRecords.find(record => record.examId === exam.id);
  if (!planning) continue;
  exam.officialSourceIds = planning.officialSourceIds;
  exam.sourceLimitedNotice = 'Check the official exam provider for registration, identification, fee, dates and score-sending rules, then check the target university for acceptance.';
}

const sourceIdsByCountry = new Map(data.visaDecisionRecords.map(record => [record.countryId, record.sourceIds]));
data.countries = data.countries.map(country => {
  const visaSourceIds = sourceIdsByCountry.get(country.id) || [];
  return {
    ...country,
    sourceIds: unique([...(country.sourceIds || []), ...visaSourceIds]),
    visa: {
      ...country.visa,
      sourceIds: unique([...(country.visa?.sourceIds || []), ...visaSourceIds])
    }
  };
});

data.universities = data.universities.map(university => ({
  ...university,
  studentCriticalFields: [
    'Exact programme title and campus',
    'Study level and duration',
    'International entry requirements for Indian qualifications',
    'English and entrance exam requirements',
    'Official tuition, mandatory fees and deposits',
    'Scholarship eligibility, amount and renewal rules',
    'Accommodation, arrival and international office contact',
    'Application deadline and application portal'
  ],
  officialProgramSourceStatus: 'Official admissions route indexed; exact programme availability must be verified on the university programme page for the chosen intake.',
  officialFeeSourceStatus: 'Source-limited until the university fee schedule or programme fee page is opened for the chosen intake, campus and level.',
  officialScholarshipSourceStatus: 'Scholarship claims remain source-limited until the university or provider page confirms Indian applicant eligibility and deadline.',
  indiaApplicantBoundary: 'For Indian students, convert marks, board results, degree classification, backlog rules, English waivers and financial documents only from the official university page or offer letter.'
}));

function source(id, title, url, tier, countryIds, sourceType) {
  return { id, title, url, tier, countryIds, sourceType, lastVerified: REVIEW_DATE };
}

function need(id, title, studentQuestions, officialSourceRules) {
  return {
    id,
    title,
    studentQuestions,
    officialSourceRules,
    sourceLimitedBoundary: 'If an official source does not publish the answer, keep the field source-limited instead of filling it from counselling blogs or aggregators.'
  };
}

function journey(stage, actions) {
  return { stage, actions };
}

function feeComponent(id, label, studentQuestion, officialProof) {
  return {
    id,
    label,
    studentQuestion,
    officialProof,
    studentAction: 'Save the official source URL and update the budget only after checking the selected intake and programme.',
    sourceLimitedBoundary: 'Planning estimates are allowed for comparison, but they are not published as official fees.'
  };
}

function courseFeeRecord(id, title, levels, recordCountryIds) {
  return {
    id,
    title,
    levels,
    countryIds: recordCountryIds,
    programmeEvidenceNeeded: [
      'Official programme page with title, level, campus and duration.',
      'Entry requirements page that mentions Indian qualifications or international applicants.',
      'Application deadline or intake page for the target admission cycle.'
    ],
    feeEvidenceNeeded: [
      'Official tuition or fee schedule for the chosen programme.',
      'Mandatory fee, deposit and refund rules where published.',
      'Scholarship or tuition-discount page if the student assumes funding.'
    ],
    examChecks: [
      'English test accepted by the university and visa route.',
      'Academic or professional test required by the programme.',
      'Portfolio, interview, work-experience or prerequisite subject rule where listed.'
    ],
    sourceLimitedNotice: 'Do not publish exact fees, eligibility, duration or scholarship amounts for this pathway unless the official programme or fee page supports them.'
  };
}

function visaRecord(countryId, visaRoute, officialSequence, sourceIds) {
  return {
    countryId,
    visaRoute,
    officialSequence,
    coreDocuments: [
      'Passport and identity evidence',
      'Admission, enrolment or offer evidence',
      'Official visa form or account submission',
      'Financial evidence for tuition and living costs',
      'Academic records and English or entrance-test proof where required',
      'Health insurance, medical, TB, character or biometrics evidence where required'
    ],
    financialProofBoundary: 'Use the current government immigration page for funds, acceptable evidence, currency, sponsor and holding-period rules.',
    feeBoundary: 'Visa fees, service charges, healthcare surcharge, biometrics and priority fees are volatile; verify from the government or official application portal before payment.',
    workBoundary: 'Work permissions depend on course level, institution, term dates and visa conditions; do not infer them from older student stories.',
    dependantsBoundary: 'Dependants are restricted differently by country, level and funding type; verify from the government immigration page for the exact programme.',
    postStudyBoundary: 'Post-study work or stay-back options are separate immigration routes and can change; check the government source before choosing a course for that reason.',
    indiaStudentNotes: [
      'Check India-specific visa centre, biometric, interview, TB, document-upload and passport-return instructions.',
      'Match the name, date of birth and passport number across application, offer, test score and financial documents.',
      'Keep fee receipts, scholarship letters, loan sanction letters and sponsor affidavits traceable to official or bank-issued documents.'
    ],
    sourceIds,
    lastVerified: REVIEW_DATE
  };
}

function examRecord(examId, provider, officialSourceIds, useFor, priorityCountryIds) {
  return {
    examId,
    provider,
    officialSourceIds,
    useFor,
    priorityCountryIds,
    planningWhen: 'Start only after shortlisting countries and programmes, then book early enough for score reporting before application deadlines.',
    scoreBoundary: 'Score requirements belong to the target university or programme, not the exam provider alone.',
    feeBoundary: 'Registration fees, rescheduling, cancellation and score-send charges must be checked on the official provider page at booking time.',
    bookingBoundary: 'Book only through the official provider or an authorised test-registration flow, and check passport or ID rules for India.',
    sourceLimitedNotice: 'Acceptance is programme-specific. A test being popular in a country does not prove a selected university accepts it.'
  };
}

function upsertById(collection, entry) {
  const index = collection.findIndex(item => item.id === entry.id);
  if (index === -1) collection.push(entry);
  else collection[index] = { ...collection[index], ...entry };
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

await fs.writeFile(DATA_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
console.log(`Study Abroad student-needs enrichment written to ${DATA_PATH}.`);
