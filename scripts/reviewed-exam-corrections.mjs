// Reviewed stable facts for exams where generic templates previously gave the wrong route.
// Checked against the authorities on 2026-12-23. Annual fees/dates remain in cycle records.
const verified = '2026-12-23';
const review = '2027-03-23';
const icar = 'https://exams.nta.nic.in/ICAR/';
const icarBulletin = 'https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/05/202605091397132773.pdf';
const icai = 'https://www.icai.org/post/foundation-nset';
const icaiFAQ = 'https://icai-call-sahayata.icai.org/assets/pdf/About-CA-Course-Oro-FAQ.pdf';
const source = (id, label, url, claimsSupported) => ({
  id, label, name:label, url, sourceType:'official-exam-authority',
  claimsSupported, lastVerifiedAt:verified
});

export const reviewedExamCorrections = {
  'icar-aieea': {
    inventory: {
      name: 'ICAR AIEEA (PG)', fullName:'ICAR All India Entrance Examination for Admission (Postgraduate)',
      category:'agriculture-environment',domain:'Agriculture & Environment',level:'Postgraduate',
      mode:'Computer-based test (CBT)',scope:'national', officialWebsite:icar
    },
    base: {
      authorityName:'National Testing Agency (NTA), for Indian Council of Agricultural Research (ICAR)',
      overview:'ICAR AIEEA (PG) is a national entrance examination for master’s programmes in agriculture and allied sciences under the ICAR agricultural university system. It is not admission directly after Class 12; students seeking undergraduate ICAR quota seats should instead consult the CUET (ICAR-UG) bulletin. NTA conducts the examination and ICAR administers the admission and scholarship process.',
      eligibility:'A qualifying bachelor’s degree in the relevant discipline is needed for admission, not Class 12 alone. The 2026–27 PG bulletin generally requires a four-, five-, five-and-a-half- or six-year qualifying degree; selected courses at IARI, IVRI and NDRI have narrowly defined three-year degree exceptions. Verify the degree discipline, marks, completion deadline and university-specific conditions in the latest bulletin.',
      minimumMarks:'The minimum undergraduate marks or grade-point average varies by category and the admitting university; consult the current PG bulletin.',
      requiredSubjects:[], ageRules:'Consult the current PG bulletin for the minimum age and its reference date.',
      attempts:'Check whether any attempt rules apply in the current PG bulletin.',
      nationality:'The 2026–27 PG bulletin specifies Indian national candidates. Consult the current bulletin for applicable nationality and admission rules.',
      specialConditions:['Check the target subject-group eligibility table before choosing a test paper; a score does not override degree eligibility.'],
      frequency:'Annual cycle; consult the official notice for the current schedule.',
      syllabus:['Relevant ICAR postgraduate major subject group'],
      examPattern:'NTA conducts a computer-based multiple-choice test for the chosen major subject group. Use the current PG bulletin for duration, question count, marks and negative marking.',
      admissionOptions:['Master’s programmes in agriculture and allied sciences under the ICAR All India Quota','ICAR postgraduate scholarships subject to the current award conditions'],
      acceptedBy:['Participating agricultural universities and ICAR institutions in the current PG admission and counselling bulletin'],
      selectionProcess:['Confirm the qualifying degree and major subject group.','Apply for and appear in the NTA ICAR AIEEA (PG) examination.','Use the ICAR rank and meet the current counselling and university eligibility requirements.'],
      nextStepAfterResult:'Check the official ICAR PG counselling notice, register for applicable choices and complete document verification; qualifying the test alone does not guarantee admission.',
      counsellingAuthority:'Indian Council of Agricultural Research (ICAR)',
      applicationProcess:['Read the latest NTA ICAR PG information bulletin.','Check the intended subject group, academic eligibility and university requirements.','Submit the application through the official NTA portal.','Follow the admit card and examination instructions.'],
      preparationTips:['Choose the major subject group aligned with your qualifying degree.','Study ICAR’s syllabus for that group, rather than an undergraduate PCM syllabus.','Use official question papers or answer keys to practise and check weak areas.','Review the current pattern and ICAR counselling requirements.']
    },
    relatedExams:['CUET','CUET PG','GATE for PG'],
    examType:['agriculture-environment','admission'],
    sources:[
      source('official-icar-aieea','NTA ICAR AIEEA (PG) examination portal',icar,['Postgraduate purpose, agricultural university system and computer-based test.']),
      source('icar-aieea-pg-bulletin','NTA ICAR AIEEA (PG) 2026–27 bulletin',icarBulletin,['Chapters 2–3: qualifying degree duration and discipline, subject groups, eligibility exceptions and pattern.']),
      source('icar-cuet-ug-bulletin','ICAR CUET (UG) 2026–27 information bulletin','https://icar.org.in/sites/default/files/Circulars/CUET%20%28ICAR-UG%29%202026_IB_20260114.pdf',['Separate undergraduate admission route for eligible school leavers.'])
    ],
    syllabusSource:'icar-aieea-pg-bulletin'
  },
  'ca-foundation': {
    inventory:{
      name:'CA Foundation', fullName:'Chartered Accountancy Foundation',
      level:'Foundation',scope:'professional',mode:'Professional examination',officialWebsite:icai
    },
    base:{
      authorityName:'Institute of Chartered Accountants of India',
      overview:'CA Foundation is the first examination level of ICAI’s Chartered Accountancy programme under the New Scheme of Education and Training. Students can register after passing Class 10. They may sit the Foundation examination only after appearing in a recognised Class 12 examination and completing the prescribed minimum registration study period. Passing Foundation and Class 12 allows progression to the CA Intermediate Foundation route.',
      eligibility:'Register for the CA Foundation course after passing Class 10 or its recognised equivalent. Before sitting the Foundation examination, appear in Class 12 or its recognised equivalent and register with ICAI’s Board of Studies for at least four months by the first day of the exam month. Submit the separate examination form as required.',
      minimumMarks:'ICAI’s Foundation FAQ states Class 10 passage for registration and Class 12 appearance for the examination; consult current ICAI rules for any additional requirements.',
      requiredSubjects:[],
      ageRules:'Check the ICAI rules for the applicable registration and appearance conditions.',
      attempts:'ICAI specifies a registration validity period; consult the current Foundation FAQ and rules before planning repeated attempts.',
      nationality:'Use the recognised qualifying examination and equivalence requirements in ICAI’s current registration rules.',
      specialConditions:['Registration after Class 10 does not make a Class 10 or Class 11 student eligible to sit the Foundation exam.','Registering for the course and submitting the examination form are separate steps.'],
      frequency:'ICAI currently schedules three sessions a year; confirm dates and cutoffs in the current announcements.',
      syllabus:['Accounting','Business Laws','Quantitative Aptitude','Business Economics'],
      examPattern:'Under ICAI’s New Scheme, Accounting and Business Laws are subjective; Quantitative Aptitude and Business Economics are objective. Check ICAI’s current examination and marking instructions.',
      admissionOptions:['Progression to CA Intermediate after passing Foundation and the Class 12 qualifying examination'],
      acceptedBy:['Institute of Chartered Accountants of India (ICAI)'],
      selectionProcess:['Register for the Foundation course in the ICAI Self Service Portal.','Complete the prescribed registration study period and appear in Class 12 before the Foundation examination.','Submit the examination form and sit all prescribed papers.','After passing both Foundation and Class 12, follow the ICAI Intermediate registration route.'],
      nextStepAfterResult:'A student who passes Foundation and the recognised Class 12 examination can apply for CA Intermediate under ICAI’s Foundation route. Foundation alone is not a CA professional qualification.',
      counsellingAuthority:'Institute of Chartered Accountants of India (ICAI)',
      applicationProcess:['Read the ICAI Foundation eligibility FAQ.','Register with ICAI using the Self Service Portal after passing Class 10.','Check the current exam session’s study-period cutoff and complete Class 12 appearance.','Submit the separate examination form.','Follow ICAI’s exam instructions.'],
      preparationTips:['Use ICAI study material for the relevant exam session.','Practise Accounting and Business Laws written answers.','Work through Quantitative Aptitude and Business Economics objective questions.','Use official revision test papers and monitor ICAI announcements.']
    },
    relatedExams:['CA Intermediate','CA Final','CMA Foundation'],
    examType:['finance','professional qualification'],
    sources:[
      source('official-ca-foundation','ICAI Foundation New Scheme study resources',icai,['Foundation syllabus and study resources under ICAI’s New Scheme.']),
      source('icai-foundation-faq','ICAI New Scheme of Education and Training FAQs',icaiFAQ,['Section 2: Class 10 registration; Class 12 appearance; prescribed registration period; exam form and paper structure; section 3: progression to Intermediate.']),
      source('icai-foundation-cutoff','ICAI Foundation and Intermediate enrolment cutoff announcement','https://www.icai.org/post/bos-announ-cut-off-date-for-enrollment-in-foundation-intermediate-course',['Current scheme examination frequency and minimum registration study period.'])
    ],
    syllabusSource:'official-ca-foundation'
  }
};

export function reviewedInventory(item) {
  return {...item, ...reviewedExamCorrections[item.id]?.inventory};
}

export function reviewedBase(item, base) {
  const correction = reviewedExamCorrections[item.id];
  return correction ? {...base,...correction.inventory,...correction.base} : base;
}

export function applyReviewedExamCorrection(profile) {
  const correction = reviewedExamCorrections[profile.id];
  if (!correction) return profile;
  profile.examType = correction.examType;
  profile.relatedExams = correction.relatedExams;
  profile.sources = correction.sources;
  profile.lastVerifiedAt = verified;
  profile.nextReviewAt = review;
  profile.syllabusFramework.forEach(section=>{section.officialSyllabusSourceRef=correction.syllabusSource;});
  return profile;
}
