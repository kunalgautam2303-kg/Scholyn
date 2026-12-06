#!/usr/bin/env node
import fs from 'node:fs/promises';

const dataPath = 'data/study-abroad.json';
const verifiedOn = '2026-08-16';

const officialSources = [
  {
    id: 'asu-computer-science-ms',
    title: 'Arizona State University Computer Science, MS',
    url: 'https://degrees.asu.edu/masters-phd/major/ASU00/ESCOMSCMS/computer-science-ms',
    tier: 1,
    countryIds: ['usa'],
    universityId: 'arizona-state-university',
    sourceType: 'official-university-programme',
    lastVerified: verifiedOn
  },
  {
    id: 'asu-international-cost-aid',
    title: 'Arizona State University International Tuition Cost and Financial Aid',
    url: 'https://admission.asu.edu/cost-aid/international',
    tier: 1,
    countryIds: ['usa'],
    universityId: 'arizona-state-university',
    sourceType: 'official-university-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'manchester-msc-advanced-computer-science',
    title: 'University of Manchester MSc Advanced Computer Science',
    url: 'https://www.manchester.ac.uk/study/masters/courses/list/21573/msc-advanced-computer-science/',
    tier: 1,
    countryIds: ['united-kingdom'],
    universityId: 'university-of-manchester',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'waterloo-mdsai',
    title: 'University of Waterloo Master of Data Science and Artificial Intelligence',
    url: 'https://uwaterloo.ca/future-graduate-students/programs/by-faculty/math/data-science-and-artificial-intelligence-master-data-science',
    tier: 1,
    countryIds: ['canada'],
    universityId: 'university-of-waterloo',
    sourceType: 'official-university-programme',
    lastVerified: verifiedOn
  },
  {
    id: 'waterloo-mdsai-tuition',
    title: 'University of Waterloo MDSAI Tuition',
    url: 'https://uwaterloo.ca/data-science/graduate-programs/master-data-science-and-artificial-intelligence/tuition',
    tier: 1,
    countryIds: ['canada'],
    universityId: 'university-of-waterloo',
    sourceType: 'official-university-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'melbourne-master-business-analytics',
    title: 'University of Melbourne Master of Business Analytics',
    url: 'https://study.unimelb.edu.au/find/courses/graduate/master-of-business-analytics/',
    tier: 1,
    countryIds: ['australia'],
    universityId: 'university-of-melbourne',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'tum-data-engineering-analytics',
    title: 'Technical University of Munich Data Engineering and Analytics MSc',
    url: 'https://www.tum.de/en/studies/degree-programs/detail/data-engineering-and-analytics-master-of-science-msc',
    tier: 1,
    countryIds: ['germany'],
    universityId: 'technical-university-of-munich',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'ucd-computer-science-conversion',
    title: 'University College Dublin MSc Computer Science Conversion',
    url: 'https://www.ucd.ie/courses/msc-computer-science-conversion',
    tier: 1,
    countryIds: ['ireland'],
    universityId: 'university-college-dublin',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'hec-master-management-fees',
    title: 'HEC Paris Master in Management Fees and Financing',
    url: 'https://www.hec.edu/en/master-s-programs/master-management/fees-and-financing',
    tier: 1,
    countryIds: ['france'],
    universityId: 'hec-paris',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'auckland-master-data-science',
    title: 'University of Auckland Master of Data Science',
    url: 'https://www.auckland.ac.nz/en/study/study-options/find-a-study-option/master-of-data-science-mdats.html',
    tier: 1,
    countryIds: ['new-zealand'],
    universityId: 'university-of-auckland',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'tu-delft-msc-computer-science',
    title: 'TU Delft MSc Computer Science',
    url: 'https://www.tudelft.nl/onderwijs/opleidingen/masters/cs/msc-computer-science',
    tier: 1,
    countryIds: ['netherlands'],
    universityId: 'tu-delft',
    sourceType: 'official-university-programme',
    lastVerified: verifiedOn
  },
  {
    id: 'tu-delft-tuition-fee-finances',
    title: 'TU Delft Tuition Fee and Finances',
    url: 'https://www.tudelft.nl/en/education/study-programme-orientation/practical-matters/tuition-fee-finances',
    tier: 1,
    countryIds: ['netherlands'],
    universityId: 'tu-delft',
    sourceType: 'official-university-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'nus-mcomp-specialisations-fees',
    title: 'NUS Master of Computing with Specialisations Fees and Scholarships',
    url: 'https://www.comp.nus.edu.sg/programmes/pg/misc/scholarships/',
    tier: 1,
    countryIds: ['singapore'],
    universityId: 'national-university-of-singapore',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'nus-mcomp-application',
    title: 'NUS Master of Computing Application Information',
    url: 'https://www.comp.nus.edu.sg/programmes/pg/mcs/application/',
    tier: 1,
    countryIds: ['singapore'],
    universityId: 'national-university-of-singapore',
    sourceType: 'official-university-admissions',
    lastVerified: verifiedOn
  },
  {
    id: 'polimi-computer-science-engineering',
    title: 'Politecnico di Milano Computer Science and Engineering MSc',
    url: 'https://www.polimi.it/en/education/laurea-magistrale-programmes/programme-detail/computer-science-and-engineering',
    tier: 1,
    countryIds: ['italy'],
    universityId: 'politecnico-di-milano',
    sourceType: 'official-university-programme',
    lastVerified: verifiedOn
  },
  {
    id: 'polimi-laurea-magistrale-tuition',
    title: 'Politecnico di Milano Laurea and Laurea Magistrale Tuition Fees',
    url: 'https://www.polimi.it/en/prospective-students/how-much-does-it-cost/laurea-laurea-magistrale-and-single-cycle-programmes',
    tier: 1,
    countryIds: ['italy'],
    universityId: 'politecnico-di-milano',
    sourceType: 'official-university-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'uowd-bachelor-computer-science-ai-big-data',
    title: 'University of Wollongong in Dubai Bachelor of Computer Science AI and Big Data',
    url: 'https://www.uowdubai.ac.ae/degrees/bachelors/computer-science/bachelor-computer-science-artificial-intelligence-big-data',
    tier: 1,
    countryIds: ['uae'],
    universityId: 'university-of-wollongong-dubai',
    sourceType: 'official-university-programme-fee',
    lastVerified: verifiedOn
  },
  {
    id: 'uowd-bachelors-degree-fees',
    title: 'University of Wollongong in Dubai Bachelor Degree Fees',
    url: 'https://www.uowdubai.ac.ae/join-uowd/fees/bachelors-degree',
    tier: 1,
    countryIds: ['uae'],
    universityId: 'university-of-wollongong-dubai',
    sourceType: 'official-university-fee',
    lastVerified: verifiedOn
  }
];

const officialProgrammeFeeRecords = [
  {
    id: 'asu-computer-science-ms-official-fee-2026',
    universityId: 'arizona-state-university',
    countryId: 'usa',
    courseFamilyId: 'computer-science',
    programmeName: 'Computer Science, MS',
    studyLevel: "Master's",
    duration: 'Official ASU programme page; credit load and completion plan must be checked for the chosen campus and format.',
    campus: 'Tempe / Phoenix',
    intake: 'Programme intake and deadline are official-page specific; Indian students should verify the selected term before paying test, application or visa fees.',
    tuition: {
      currency: 'USD',
      amountText: 'Graduate international planning table lists base tuition USD 30,348 plus published mandatory fees and estimated living/insurance items.',
      period: 'academic-year planning estimate',
      academicYear: 'official ASU international cost table verified 2026-08-16',
      exactFromOfficialSource: true,
      sourceBoundary: 'ASU states exact tuition depends on programme, transfer credits and course load; use the ASU cost page as a planning baseline and the student account bill/I-20 for final figures.'
    },
    applicationFee: {
      amountText: 'Application fee is shown on ASU graduate admission pages and can differ by applicant situation.',
      sourceBoundary: 'Check the ASU application page for whether the applicant is billed the international-online or nonimmigrant-visa fee category.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Offer acceptance, deposit and I-20 funding amounts must come from the ASU applicant portal or official offer letter.'
    },
    entryRequirements: {
      academic: 'ASU School of Computing and Augmented Intelligence publishes graduate GPA and credential rules by programme.',
      english: 'English proficiency and waiver rules must be verified on ASU graduate admissions pages for Indian qualifications.',
      entranceExam: 'GRE and other requirements are programme and term specific.'
    },
    scholarships: {
      summary: 'ASU international aid and graduate funding options should be checked before using the COA estimate as net cost.',
      sourceBoundary: 'Do not assume a scholarship unless the official ASU page or award letter confirms the amount, renewal rule and eligibility.'
    },
    indiaApplicantNotes: [
      'Use the official programme page for MS Computer Science identity and the ASU cost table for annual planning numbers.',
      'Before visa planning, replace the cost table with the amount on the I-20 or official financial guarantee instructions.',
      'Confirm English test waiver, transcript upload and credential evaluation rules on ASU pages for Indian university records.'
    ],
    evidenceChecklist: [
      'Official programme page opened for the selected term',
      'Official tuition/cost page opened in the same application cycle',
      'Application fee and funding evidence checked before payment',
      'I-20/visa financial proof amount checked after admission'
    ],
    sourceIds: ['asu-computer-science-ms', 'asu-international-cost-aid'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and ASU international cost evidence are official; exact billable tuition remains source-limited until course load, residency/visa category and student account charges are known.'
  },
  {
    id: 'manchester-advanced-computer-science-msc-2026',
    universityId: 'university-of-manchester',
    countryId: 'united-kingdom',
    courseFamilyId: 'computer-science',
    programmeName: 'MSc Advanced Computer Science',
    studyLevel: "Master's",
    duration: '1 year full-time',
    campus: 'Manchester',
    intake: 'September 2026 entry',
    tuition: {
      currency: 'GBP',
      amountText: 'International, including EU, tuition GBP 39,400 per annum.',
      period: 'per annum',
      academicYear: '2026 entry',
      exactFromOfficialSource: true,
      sourceBoundary: 'The fee is taken from the official course profile; students must still verify deposits, CAS requirements and any fee updates before accepting an offer.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application fee, if any, must be checked on the University of Manchester application portal for the selected course.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'CAS deposit and payment timing must be checked on official Manchester offer/CAS guidance.'
    },
    entryRequirements: {
      academic: 'Course-specific academic entry rules are on the official programme page.',
      english: 'English-language requirement is programme specific and must be checked on Manchester official pages.',
      entranceExam: 'GRE/GMAT is not stored unless the official course page requires it.'
    },
    scholarships: {
      summary: 'Funding should be checked through Manchester course and international scholarship pages.',
      sourceBoundary: 'Scholarship amounts and India eligibility are not assumed unless the official scholarship page confirms them.'
    },
    indiaApplicantNotes: [
      'Use this exact course page for fee and course identity before comparing UK one-year MSc cost.',
      'Check CAS deposit and TB/visa document implications after an offer.',
      'Confirm whether Indian degree percentage/CGPA is accepted for the MSc route.'
    ],
    evidenceChecklist: [
      'Course page fee for 2026 entry',
      'Academic and English entry section',
      'International deposit/CAS instructions',
      'Scholarship eligibility page'
    ],
    sourceIds: ['manchester-msc-advanced-computer-science'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and tuition amount are official for 2026 entry; deposit, scholarship and final CAS financial proof remain source-limited until the official applicant guidance is opened.'
  },
  {
    id: 'waterloo-mdsai-official-fee-2025',
    universityId: 'university-of-waterloo',
    countryId: 'canada',
    courseFamilyId: 'computer-science',
    programmeName: 'Master of Data Science and Artificial Intelligence',
    studyLevel: "Master's",
    duration: 'Coursework professional master; terms and co-op structure must be verified on the official programme page.',
    campus: 'Waterloo',
    intake: 'Official programme intake; check Waterloo graduate admissions for the selected year.',
    tuition: {
      currency: 'CAD',
      amountText: 'Official Waterloo fee schedule lists MDSAI international tuition as CAD 6,210.00 per course, with incidental/co-op fees shown separately.',
      period: 'per course in the official graduate fee schedule',
      academicYear: 'Fall/Winter 2025 schedule visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'Waterloo states fee schedules are the up-to-date source; Indian students must verify the active 2026/2027 term before using this amount for proof of funds.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Check Waterloo graduate application fee pages for the current intake.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Deposit and payment timing must come from Waterloo official admission/offer instructions.'
    },
    entryRequirements: {
      academic: 'Waterloo publishes programme entry requirements on the future graduate students page.',
      english: 'English-language proof is programme/university specific; verify accepted tests and waiver rules officially.',
      entranceExam: 'GRE/other test assumptions are not stored unless Waterloo requires them for the selected MDSAI route.'
    },
    scholarships: {
      summary: 'The programme highlights Vector Institute recognition and scholarship/job-board access.',
      sourceBoundary: 'Scholarship value and applicant eligibility must be confirmed on official Waterloo/Vector pages.'
    },
    indiaApplicantNotes: [
      'Use per-course tuition carefully; total cost depends on the number of courses and terms.',
      'Canadian study permit proof should use the offer/fee schedule and current IRCC living-cost rules.',
      'Co-op fees, health insurance and incidental fees are separate checks.'
    ],
    evidenceChecklist: [
      'Official MDSAI programme page',
      'Official Waterloo graduate fee schedule for active term',
      'Co-op/incidental fee line checked',
      'IRCC proof-of-funds rule checked before visa submission'
    ],
    sourceIds: ['waterloo-mdsai', 'waterloo-mdsai-tuition'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and per-course tuition evidence are official; full programme cost is source-limited until course count, term fee schedule and incidental/co-op fees are calculated.'
  },
  {
    id: 'melbourne-master-business-analytics-2026',
    universityId: 'university-of-melbourne',
    countryId: 'australia',
    courseFamilyId: 'business-management',
    programmeName: 'Master of Business Analytics',
    studyLevel: "Master's",
    duration: '1 year full-time',
    campus: 'Parkville / Melbourne Business School',
    intake: 'See official how-to-apply section for the selected intake.',
    tuition: {
      currency: 'AUD',
      amountText: 'AUD 76,656 indicative total course fee for 2026.',
      period: 'indicative total course fee',
      academicYear: '2026',
      exactFromOfficialSource: true,
      sourceBoundary: 'The official page marks the amount as indicative; students must verify invoice, OSHC and deposit before using the number for visa or loan planning.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application fees and payment timing must be checked on the official University of Melbourne or Melbourne Business School application page.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount for this programme record.',
      sourceBoundary: 'Offer acceptance deposit and OSHC payment rules must be confirmed from official Melbourne international offer instructions.'
    },
    entryRequirements: {
      academic: 'Academic and quantitative preparation are programme-specific.',
      english: 'English proof and visa-study conditions must be checked on official Melbourne pages.',
      entranceExam: 'GMAT/GRE/interview assumptions are not stored unless the official programme page requires them.'
    },
    scholarships: {
      summary: 'Scholarship and funding links are available from official course and university pages.',
      sourceBoundary: 'Use only official award pages for amount, deadlines and Indian applicant eligibility.'
    },
    indiaApplicantNotes: [
      'The one-year duration changes total living-cost exposure compared with two-year routes.',
      'Add OSHC, visa charge, travel, laptop/materials and accommodation to the tuition figure.',
      'Confirm CRICOS/student visa conditions before applying.'
    ],
    evidenceChecklist: [
      'Official course page with 2026 indicative fee',
      'How-to-apply/intake dates',
      'OSHC and deposit evidence',
      'Australia subclass 500 financial and GTE/Genuine Student checks'
    ],
    sourceIds: ['melbourne-master-business-analytics'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and indicative total fee are official; exact invoiced fee, OSHC, deposit and visa-ready funds remain source-limited until offer/enrolment.'
  },
  {
    id: 'tum-data-engineering-analytics-msc-2026',
    universityId: 'technical-university-of-munich',
    countryId: 'germany',
    courseFamilyId: 'computer-science',
    programmeName: 'Data Engineering and Analytics, MSc',
    studyLevel: "Master's",
    duration: 'Master of Science; standard duration must be checked on the official TUM degree page.',
    campus: 'Munich',
    intake: 'Check the TUM degree page for semester intake and application period.',
    tuition: {
      currency: 'EUR',
      amountText: 'International students from third countries: EUR 6,000 per semester.',
      period: 'per semester',
      academicYear: 'TUM third-country tuition rule visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'TUM notes waivers/scholarships may apply; Indian students must confirm third-country fee status, semester contribution and visa blocked-account amount separately.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application handling fees, uni-assist/VPD requirements and document notarisation costs must be checked on official TUM pages.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Germany visa blocked-account/living-cost proof is separate from university tuition.'
    },
    entryRequirements: {
      academic: 'Course-specific academic suitability and prerequisites are on the TUM degree page.',
      english: 'English and/or German language proof must be checked on the TUM programme/admissions page.',
      entranceExam: 'GRE/APS/VPD requirements must be verified on TUM official instructions for applicants from India.'
    },
    scholarships: {
      summary: 'TUM links waiver and scholarship information for affected international students.',
      sourceBoundary: 'Fee waiver and scholarship assumptions require the official TUM decision or award rules.'
    },
    indiaApplicantNotes: [
      'Third-country tuition is separate from Germany living-cost proof.',
      'Indian applicants should check APS/VPD/document certification before deadline planning.',
      'Semester contribution and health insurance must be added to tuition.'
    ],
    evidenceChecklist: [
      'Official TUM degree page',
      'Third-country tuition fee line',
      'TUM waiver/scholarship rule',
      'German visa blocked-account source'
    ],
    sourceIds: ['tum-data-engineering-analytics', 'daad-visa'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and third-country tuition are official; VPD/APS, semester contribution, waiver and blocked-account figures remain official-source dependent.'
  },
  {
    id: 'ucd-computer-science-conversion-msc-2026',
    universityId: 'university-college-dublin',
    countryId: 'ireland',
    courseFamilyId: 'computer-science',
    programmeName: 'MSc Computer Science Conversion',
    studyLevel: "Master's",
    duration: 'Full-time MSc; final duration and timetable must be checked on the UCD course page.',
    campus: 'Dublin',
    intake: 'Official UCD course intake and closure timing apply.',
    tuition: {
      currency: 'EUR',
      amountText: 'Non-EU fee per year EUR 29,500.',
      period: 'per year',
      academicYear: 'official UCD course page visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'UCD states fees are subject to change; use the UCD Fees website and offer letter for final billing.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Check UCD Apply and UCD fees pages for current application/payment rules.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Deposit, acceptance and Irish visa fee/proof-of-funds figures must be verified from UCD and Irish Immigration sources.'
    },
    entryRequirements: {
      academic: 'Conversion-route academic requirements are on the official UCD course page.',
      english: 'English-language proof and waiver policy must be checked on official UCD admissions pages.',
      entranceExam: 'GRE/GMAT is not assumed unless UCD officially lists it.'
    },
    scholarships: {
      summary: 'UCD international scholarships and school awards must be checked separately.',
      sourceBoundary: 'Use official UCD scholarship pages for amount, deadline and nationality rules.'
    },
    indiaApplicantNotes: [
      'Conversion MSc is useful for students shifting into computer science; prerequisite rules matter.',
      'Ireland visa financial evidence must use official Immigration Service and university fee documents.',
      'Check whether applications remain open before paying document or test costs.'
    ],
    evidenceChecklist: [
      'Official UCD course page',
      'UCD fee page/offer billing',
      'English-language requirement',
      'Irish long-stay study visa finance rules'
    ],
    sourceIds: ['ucd-computer-science-conversion', 'ireland-study-visa'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and non-EU fee are official but subject to change; final amount, deposit and visa financial evidence remain source-limited.'
  },
  {
    id: 'hec-paris-master-management-2026',
    universityId: 'hec-paris',
    countryId: 'france',
    courseFamilyId: 'business-management',
    programmeName: 'Master in Management',
    studyLevel: "Master's",
    duration: 'Two-year Master in Management schedule shown by HEC Paris fee table.',
    campus: 'Jouy-en-Josas / Paris',
    intake: 'Check HEC Paris admissions rounds for selected intake.',
    tuition: {
      currency: 'EUR',
      amountText: 'Total tuition fees EUR 57,700, shown as EUR 28,850 for M1 2026/2027 and EUR 28,850 for M2/optional gap year 2027/2028.',
      period: 'programme fee schedule',
      academicYear: '2026/2027 entry fee schedule',
      exactFromOfficialSource: true,
      sourceBoundary: 'HEC service and administrative fees are part of the official schedule; living costs, visa costs and optional extra years must be added separately.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'HEC application fee/payment rules must be checked in the current official admissions round.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Deposit/acceptance payment is official-offer dependent.'
    },
    entryRequirements: {
      academic: 'Management programme admissions criteria are on official HEC pages.',
      english: 'Language/test requirements must be checked for the selected round.',
      entranceExam: 'GMAT/GRE/TAGE MAGE or waiver conditions, if any, must be verified officially.'
    },
    scholarships: {
      summary: 'HEC publishes financing and scholarship guidance.',
      sourceBoundary: 'Award amount and India eligibility require official scholarship-page or award-letter confirmation.'
    },
    indiaApplicantNotes: [
      'Use the fee schedule, not an unofficial ranking/blog fee estimate.',
      'France visa budgeting needs Campus France/France-Visas checks in addition to HEC tuition.',
      'Confirm management entrance-test rules before booking GMAT/GRE.'
    ],
    evidenceChecklist: [
      'Official HEC programme fee schedule',
      'Official admissions-round page',
      'Scholarship/financing page',
      'France student visa and Campus France procedure'
    ],
    sourceIds: ['hec-master-management-fees', 'campus-france', 'france-visas-student'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme fee schedule is official; application fee, deposit, visa proof and scholarship outcome remain source-limited until HEC and France-Visas pages are checked for the intake.'
  },
  {
    id: 'auckland-master-data-science-2026',
    universityId: 'university-of-auckland',
    countryId: 'new-zealand',
    courseFamilyId: 'computer-science',
    programmeName: 'Master of Data Science',
    studyLevel: "Master's",
    duration: 'Master of Data Science; duration and point load must be checked on the official course page.',
    campus: 'Auckland',
    intake: 'Check the official University of Auckland course page for semester intake dates.',
    tuition: {
      currency: 'NZD',
      amountText: 'International students NZD 55,214 to NZD 55,484 for 2026, plus Student Services Fee NZD 9.44 per point, estimated NZD 1,132.80 for 120 points.',
      period: '2026 indicative annual/programme fee display',
      academicYear: '2026',
      exactFromOfficialSource: true,
      sourceBoundary: 'Auckland states fees are indicative and confirmed on enrolment; visa/living-cost funds must be checked through Immigration New Zealand.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application and admission processing costs must be checked on Auckland official application pages.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Offer acceptance, deposit and insurance timing must be confirmed by Auckland official instructions.'
    },
    entryRequirements: {
      academic: 'Course admission requirements are on the official programme page.',
      english: 'English-language proof and waiver rules are University of Auckland official policy items.',
      entranceExam: 'GRE/GMAT is not assumed unless the official course page states it.'
    },
    scholarships: {
      summary: 'Auckland scholarship search and course pages should be checked for international awards.',
      sourceBoundary: 'Scholarship amount and nationality eligibility require official award rules.'
    },
    indiaApplicantNotes: [
      'Use the 2026 fee range plus Student Services Fee before estimating New Zealand funds.',
      'Immigration New Zealand proof-of-funds and fee-payment evidence must be checked separately.',
      'Confirm health insurance and living-cost assumptions before visa filing.'
    ],
    evidenceChecklist: [
      'Official Auckland course page fee block',
      'Student Services Fee note',
      'Programme entry and English requirements',
      'Immigration New Zealand student visa funding page'
    ],
    sourceIds: ['auckland-master-data-science', 'new-zealand-student-fund-requirements', 'new-zealand-study-visa'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and 2026 fee range are official but indicative; final enrolled fees, insurance and visa funds remain source-limited.'
  },
  {
    id: 'tu-delft-computer-science-msc-2026',
    universityId: 'tu-delft',
    countryId: 'netherlands',
    courseFamilyId: 'computer-science',
    programmeName: 'MSc Computer Science',
    studyLevel: "Master's",
    duration: '120 EC / 24 months',
    campus: 'Delft',
    intake: 'Check TU Delft admission and application pages for selected start date.',
    tuition: {
      currency: 'EUR',
      amountText: 'MSc non-EU tuition EUR 25,633 on the official TU Delft tuition fee and finances page.',
      period: 'per academic year',
      academicYear: 'official fee table visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'The fee table is central TU Delft guidance; students must verify programme classification, proof-of-funds and Dutch residence-permit income requirements.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application fee and payment method must be checked on official TU Delft application instructions.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Dutch residence-permit transfer, proof-of-funds and tuition payment deadlines are official-process dependent.'
    },
    entryRequirements: {
      academic: 'Programme admission requirements are on TU Delft programme pages.',
      english: 'English requirement must be checked for the selected MSc application route.',
      entranceExam: 'GRE/GMAT is not assumed unless TU Delft officially requires it for the programme.'
    },
    scholarships: {
      summary: 'TU Delft scholarship pages should be checked before reducing the listed fee.',
      sourceBoundary: 'Scholarship outcome and fee waiver are source-limited until official award confirmation.'
    },
    indiaApplicantNotes: [
      'Add Dutch residence-permit income requirements to tuition before judging affordability.',
      'Check whether Indian bachelor background maps to TU Delft admission requirements.',
      'Plan application deadlines early because document review can take time.'
    ],
    evidenceChecklist: [
      'Official MSc programme page',
      'Official TU Delft tuition fee table',
      'Admission/application instructions',
      'IND income requirement for study'
    ],
    sourceIds: ['tu-delft-msc-computer-science', 'tu-delft-tuition-fee-finances', 'netherlands-income-requirements-study'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme duration and central tuition table are official; application fee, exact proof-of-funds and scholarship offsets remain source-limited.'
  },
  {
    id: 'nus-master-computing-specialisation-2026',
    universityId: 'national-university-of-singapore',
    countryId: 'singapore',
    courseFamilyId: 'computer-science',
    programmeName: 'Master of Computing with Specialisations',
    studyLevel: "Master's",
    duration: 'Coursework master; duration depends on study load and specialisation.',
    campus: 'Singapore',
    intake: 'August intake; application period shown as 1 October 2025 to 31 January 2026 for the referenced cycle.',
    tuition: {
      currency: 'SGD',
      amountText: 'Tuition fees including prevailing 9% GST: SGD 67,144 for new students from Semester 1 AY2026/2027 onward.',
      period: 'programme tuition fee',
      academicYear: 'AY2026/2027',
      exactFromOfficialSource: true,
      sourceBoundary: 'NUS fee is programme-specific but other charges, living costs and Student Pass expenses must be added separately.'
    },
    applicationFee: {
      amountText: 'SGD 109 non-refundable online application fee including prevailing GST.',
      sourceBoundary: 'Use the current NUS Computing application page for the active intake before payment.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Acceptance fee and payment schedule must be checked in NUS offer/application instructions.'
    },
    entryRequirements: {
      academic: 'Specialisation entry rules are on NUS Computing pages.',
      english: 'English proof is applicant/profile specific and must be verified officially.',
      entranceExam: 'GRE/GMAT assumptions are not stored unless NUS lists them for the selected track.'
    },
    scholarships: {
      summary: 'NUS scholarships/fee rebates, if any, must be checked from official NUS pages.',
      sourceBoundary: 'Do not net scholarships from tuition without official award eligibility and amount.'
    },
    indiaApplicantNotes: [
      'Singapore Student Pass timing should be planned after offer acceptance.',
      'The published tuition includes GST, which matters for budget comparison.',
      'Application window is cycle-specific; verify active dates before test/application payment.'
    ],
    evidenceChecklist: [
      'Official NUS Computing fee page',
      'Official application page with fee and deadline',
      'Student Pass application guidance',
      'Scholarship/fee rebate rules if claimed'
    ],
    sourceIds: ['nus-mcomp-specialisations-fees', 'nus-mcomp-application', 'singapore-ihl-students-pass'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme tuition, GST and application fee are official for the referenced cycle; acceptance fee, Student Pass cost and scholarship offsets remain source-limited.'
  },
  {
    id: 'polimi-computer-science-engineering-msc-2026',
    universityId: 'politecnico-di-milano',
    countryId: 'italy',
    courseFamilyId: 'engineering',
    programmeName: 'Computer Science and Engineering, Laurea Magistrale',
    studyLevel: "Master's",
    duration: '2 years / 120 ECTS',
    campus: 'Milano Leonardo',
    intake: 'Check Politecnico di Milano foreign-qualification application rounds for the selected semester.',
    tuition: {
      currency: 'EUR',
      amountText: 'Official Laurea/Laurea Magistrale fee guidance shows annual fee calculation from EUR 157.04 up to a maximum of EUR 3,943.04 for a standard study plan, depending on fee band/economic documentation.',
      period: 'annual fee-band calculation',
      academicYear: 'official Polimi fee rules visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'Polimi fees depend on ISEE/fee-band rules and student status; Indian applicants must confirm international fee classification, administrative charges and DSU/scholarship effect before budgeting.'
    },
    applicationFee: {
      amountText: 'Mandatory non-refundable application fee is listed by Polimi for foreign-qualification applicants.',
      sourceBoundary: 'Check current foreign-qualification application instructions for the exact amount and payment route.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Enrolment payment, regional tax and visa-related financial proof must be verified from Polimi and Italian consular sources.'
    },
    entryRequirements: {
      academic: 'Foreign bachelor equivalence and Computer Science/Engineering prerequisites are official programme/application checks.',
      english: 'English-language certificate rules are official programme requirements.',
      entranceExam: 'Entrance test, portfolio or interview is not assumed unless Polimi states it for the selected route.'
    },
    scholarships: {
      summary: 'Polimi merit scholarships can include tuition-fee waiver and allowance for selected international MSc candidates.',
      sourceBoundary: 'Award availability, amount and deadlines must be confirmed on official Polimi scholarship calls.'
    },
    indiaApplicantNotes: [
      'Italian fee-band rules are different from flat tuition systems; do not compare without reading Polimi fee instructions.',
      'Use Universitaly/pre-enrolment and visa sources in parallel with programme admission.',
      'Check declaration of value/CIMEA/translation requirements for Indian documents.'
    ],
    evidenceChecklist: [
      'Official Polimi programme page',
      'Official Laurea Magistrale fee rule page',
      'Foreign-qualification application page',
      'Universitaly and Italy study-visa steps'
    ],
    sourceIds: ['polimi-computer-science-engineering', 'polimi-laurea-magistrale-tuition', 'universitaly', 'study-in-italy-visa'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and Polimi fee-band rules are official; the exact payable amount for an Indian applicant depends on classification, fee-band documents, scholarship and enrolment instructions.'
  },
  {
    id: 'uowd-computer-science-ai-big-data-2026',
    universityId: 'university-of-wollongong-dubai',
    countryId: 'uae',
    courseFamilyId: 'computer-science',
    programmeName: 'Bachelor of Computer Science: Artificial Intelligence and Big Data',
    studyLevel: "Bachelor's",
    duration: 'Advanced entry 3 years or integrated freshman year 4 years, depending on entry route.',
    campus: 'Dubai',
    intake: 'Check UOWD official programme/admissions page for available intake.',
    tuition: {
      currency: 'AED',
      amountText: 'Yearly fees AED 63,449 / USD 17,289, VAT 5% inclusive.',
      period: 'yearly fee',
      academicYear: 'official UOWD fee page visible at verification',
      exactFromOfficialSource: true,
      sourceBoundary: 'Yearly fee can vary by number of subjects enrolled; final cost depends on advanced-entry/freshman-year route and payment schedule.'
    },
    applicationFee: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Application fee and admissions payment must be checked on UOWD official admissions pages.'
    },
    deposit: {
      amountText: 'Not stored as a fixed amount.',
      sourceBoundary: 'Acceptance, visa and payment schedule details must be checked on UOWD official instructions.'
    },
    entryRequirements: {
      academic: 'Class 12/advanced-entry requirements are programme-route specific.',
      english: 'English proof is required according to UOWD admissions policy.',
      entranceExam: 'No entrance exam is stored unless UOWD requires it for the route.'
    },
    scholarships: {
      summary: 'UOWD bachelor academic merit scholarship can cover a percentage of tuition for eligible new students.',
      sourceBoundary: 'Scholarship percentage, trimester rules and exclusions must be checked on official UOWD scholarship pages.'
    },
    indiaApplicantNotes: [
      'Compare 3-year advanced entry and 4-year freshman route separately for total cost.',
      'UAE student residence visa and health/insurance requirements are separate from tuition.',
      'Check scholarship discount before calculating net yearly fee.'
    ],
    evidenceChecklist: [
      'Official UOWD programme page',
      'Official bachelor fee table',
      'Advanced-entry/freshman-year route requirement',
      'UAE student residence visa source'
    ],
    sourceIds: ['uowd-bachelor-computer-science-ai-big-data', 'uowd-bachelors-degree-fees', 'uae-student-visa'],
    lastVerified: verifiedOn,
    sourceLimitedNotice: 'Programme and yearly fee are official; total cost remains source-limited until route length, subject load, scholarship and visa costs are confirmed.'
  }
];

const data = JSON.parse(await fs.readFile(dataPath, 'utf8'));

data.lastVerified = verifiedOn;
data.libraryStatus = 'phase-3-official-programme-fee-enrichment';
data.sources = mergeById(data.sources || [], officialSources);
data.officialProgrammeFeeRecords = mergeById(data.officialProgrammeFeeRecords || [], officialProgrammeFeeRecords);
data.programmeFeeCoverageModel = {
  title: 'Official programme and fee coverage model',
  lastVerified: verifiedOn,
  currentOfficialProgrammeFeeRecords: data.officialProgrammeFeeRecords.length,
  priorityCountriesCovered: [...new Set(data.officialProgrammeFeeRecords.map(record => record.countryId))].length,
  studentPromise: 'Scholyn stores exact programme and fee values only when an official university page or official fee schedule has been verified. Otherwise the university route remains source-limited and points students to the official page.',
  completionBoundary: 'The first official programme-fee record now exists for every priority destination. Full completion still requires record-by-record expansion until every university route and major programme family has verified official programme and fee evidence.',
  requiredFieldsForEachRecord: [
    'Official programme title',
    'University and country',
    'Study level and duration',
    'Official programme URL',
    'Official tuition or official fee-boundary value',
    'Application fee or source-limited application-fee boundary',
    'Deposit or source-limited deposit boundary',
    'Entry, English and entrance-exam boundary',
    'Scholarship boundary',
    'India applicant notes',
    'Last verified date'
  ],
  nextExpansionPriorities: [
    'Add 3 to 5 high-demand programmes for every university already indexed',
    'Prioritise Computer Science, Data Science, Engineering, Business/MBA, Health Sciences, Design and Hospitality',
    'Store programme-level tuition only from official university fee pages or official offer/fee schedules',
    'Keep application fee, deposit, scholarship and deadline fields source-limited where the official page does not publish the value'
  ]
};

const byUniversityId = new Map(data.universities.map(university => [university.id, university]));
for (const record of data.officialProgrammeFeeRecords) {
  const university = byUniversityId.get(record.universityId);
  if (!university) continue;
  university.programmeFeeHighlightIds = unique([...(university.programmeFeeHighlightIds || []), record.id]);
  university.officialProgramSourceStatus = `Official programme-fee record stored: ${record.programmeName}. More programmes still require official-page verification.`;
  university.officialFeeSourceStatus = `Official fee evidence stored for ${record.programmeName}: ${record.tuition.amountText}`;
}

data.countries = data.countries.map(country => {
  const countryRecords = data.officialProgrammeFeeRecords.filter(record => record.countryId === country.id);
  return {
    ...country,
    officialProgrammeFeeRecordIds: countryRecords.map(record => record.id)
  };
});

await fs.writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`);

console.log(`Added ${officialProgrammeFeeRecords.length} official Study Abroad programme-fee records to ${dataPath}.`);

function mergeById(existing, additions) {
  const merged = new Map(existing.map(item => [item.id, item]));
  for (const item of additions) {
    merged.set(item.id, item);
  }
  return [...merged.values()];
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}
