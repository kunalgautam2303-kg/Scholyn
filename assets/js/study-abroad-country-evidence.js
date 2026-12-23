// Reviewed destination-card evidence for Indian students. No new catalogue,
// exchange-rate assumptions, visa guarantees or university fee quotations.
// The canonical catalogue supplies names, fields, intakes and editable INR examples.
// Recheck the linked authorities before using a work/visa rule for an application.
export const COUNTRY_EVIDENCE_CHECKED = '2026-12-23';
export const countryEvidence = Object.freeze({
  usa: {
    start: 'Aug–Sep',
    calendar: 'https://educationusa.state.gov/experience-studying-usa/us-educational-system/frequently-asked-questions-faqs',
    costSummary: 'Tuition and living costs vary by campus and city.',
    during: 'Up to 20 hours/week on campus in term',
    duringDetail: 'F-1 students need school authorization; off-campus employment, internships and practical training have separate eligibility and approval rules.',
    after: 'OPT up to 12 months; eligible STEM +24 months',
    afterDetail: 'Optional Practical Training must relate to the degree. Prior pre-completion training may reduce the remaining period; STEM extension requires a qualifying degree and employer.',
    cost: 'EducationUSA: tuition and living expenses vary widely by institution and city. Use the university’s own cost-of-attendance budget.',
    sources: [
      ['Student work · USCIS', 'https://www.uscis.gov/policy-manual/volume-2-part-f-chapter-6'],
      ['OPT · USCIS', 'https://www.uscis.gov/opt'],
      ['STEM OPT · USCIS', 'https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/students-and-employment/stem-opt'],
      ['Costs · EducationUSA', 'https://educationusa.state.gov/your-5-steps-us-study/finance-your-studies']
    ]
  },
  'united-kingdom': {
    start: 'Sep–Oct',
    calendar: 'https://study-uk.britishcouncil.org/plan-studies/choosing-course/modules-courses',
    costSummary: 'Living: £900–1,400/month depending on city.',
    during: 'Usually 20 hours/week in term for eligible degree students',
    duringDetail: 'The limit depends on course level, sponsor and Student permission. Some courses allow less or no work; check your conditions.',
    after: 'Graduate visa: 18 months from 2027',
    afterDetail: 'Eligible non-doctoral applicants applying by 31 Dec 2026 get 2 years; applications from 1 Jan 2027 get 18 months. Eligible doctoral graduates get 3 years.',
    cost: 'Study UK suggests £900–1,300/month outside London and £1,300–1,400 in London, before tuition.',
    sources: [
      ['Student work · GOV.UK', 'https://www.gov.uk/guidance/immigration-rules/immigration-rules-appendix-student'],
      ['Graduate visa · GOV.UK', 'https://www.gov.uk/graduate-visa'],
      ['Costs · British Council', 'https://study-uk.britishcouncil.org/moving-uk/cost-studying']
    ]
  },
  canada: {
    start: 'Sep',
    calendar: 'https://uwaterloo.ca/academic-calendar-curriculum-management-resources/news/2026-2027-undergraduate-studies-academic-calendar-published',
    costSummary: 'EduCanada: at least CAD 23k/year living alone.',
    during: 'Up to 24 hours/week off campus in term',
    duringDetail: 'Eligible students must satisfy study-permit and enrolment conditions; scheduled breaks have different rules.',
    after: 'PGWP up to 3 years for eligible graduates',
    afterDetail: 'Post-graduation work permit duration and eligibility depend on credential, programme, institution, passport validity and current language/field requirements.',
    cost: 'EduCanada 2026: average annual university tuition CAD 41,746 (undergraduate) or CAD 24,028 (graduate), plus a living-cost budget of at least CAD 23,000.',
    sources: [
      ['Student work · IRCC', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/work-off-campus.html'],
      ['PGWP · IRCC', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/after-graduation/about.html'],
      ['Costs · EduCanada', 'https://www.educanada.ca/programs-programmes/education_cost-cout_education.aspx?lang=eng']
    ]
  },
  australia: {
    start: 'Feb–Mar',
    calendar: 'https://www.studyaustralia.gov.au/en/plan-your-studies/australias-education-system',
    costSummary: 'Budget varies by city, course and health cover.',
    during: 'Usually 48 hours per fortnight in session',
    duringDetail: 'A fortnight is 14 days. Research master’s and doctoral students have different conditions; check subclass 500 and do not work before course commencement unless permitted.',
    after: 'Temporary Graduate visa (485), if eligible',
    afterDetail: 'The length depends on the stream and credential. Indian nationals have specific stay periods under the Australia–India agreement. Age, study and other requirements apply.',
    cost: 'Study Australia’s living-cost calculator varies by city and lifestyle; check programme tuition and Overseas Student Health Cover separately.',
    sources: [
      ['Student visa · Home Affairs', 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500'],
      ['Graduate visa · Home Affairs', 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/temporary-graduate-485/post-higher-education-work'],
      ['Costs · Study Australia', 'https://www.studyaustralia.gov.au/en_in/life-in-australia/living-and-education-costs.html']
    ]
  },
  germany: {
    start: 'Sep–Oct',
    calendar: 'https://www2.daad.de/deutschland/studienangebote/international-programmes/en/detail/3756/',
    costSummary: 'DAAD living guide: €900–1,200/month.',
    during: '140 full or 280 half days/year',
    duringDetail: 'These are the standard annual limits for international students with the relevant residence permission. Alternative calculation rules and exceptions apply.',
    after: 'Up to 18 months to seek qualifying work',
    afterDetail: 'Graduates of German higher education institutions may qualify for a job-search residence permit; apply for the correct residence title.',
    cost: 'DAAD suggests €900–1,200/month for living. Public tuition is often low, but semester contributions and programme/state exceptions apply.',
    sources: [
      ['Student work · Federal government', 'https://www.make-it-in-germany.com/en/study-vocational-training/studying-in-germany'],
      ['After graduation · Federal government', 'https://www.make-it-in-germany.com/en/staying-in-germany-after-studies'],
      ['Costs · DAAD', 'https://www.daad.de/en/studying-in-germany/living-in-germany/finances/']
    ]
  },
  ireland: {
    start: 'Sep',
    calendar: 'https://www.tcd.ie/academicregistry/calendar/',
    costSummary: 'Dublin PG example: €21–27k/year living alone.',
    during: 'Stamp 2: up to 20 hours/week in term',
    duringDetail: 'Eligible students may work longer in designated holiday periods. Stamp 2A does not confer the same employment rights.',
    after: 'Stamp 1G: 12 months; up to 24 at level 9+',
    afterDetail: 'Level 8 graduates may receive 12 months; level 9 or above can qualify for renewal for another 12 months, subject to conditions and overall residence limits.',
    cost: 'Dublin example: Trinity estimates postgraduate living costs of €21,050–27,050 per year, excluding fees; other cities and programmes differ.',
    sources: [
      ['Student work · Immigration Service', 'https://www.irishimmigration.ie/coming-to-study-in-ireland/what-are-my-study-options/planning-to-study-in-ireland/'],
      ['Graduate scheme · Immigration Service', 'https://www.irishimmigration.ie/my-situation-has-changed-since-i-arrived-in-ireland/third-level-graduate-programme/'],
      ['Dublin costs · Trinity College', 'https://www.tcd.ie/study/international/welcome/cost-of-living/'],
      ['Tuition · Education in Ireland', 'https://www.educationinireland.com/en/plan-your-study-abroad/undergraduate-tuition-fees']
    ]
  },
  france: {
    start: 'Sep–Oct',
    calendar: 'https://www.inde.campusfrance.org/faq/what-is-the-academic-calendar-in-france',
    costSummary: 'Campus France: around €800–1,000/month by city.',
    during: 'Up to 964 hours/year on eligible student status',
    duringDetail: 'Indian students should check their residence permission and employer obligations. Do not plan to cover all expenses with student earnings.',
    after: 'Job-search / business-creation residence route',
    afterDetail: 'Qualifying graduates may apply for a job-search or business-creation status. Indian graduates should check applicable bilateral APS provisions and the prefecture’s current requirements; this is not an open work guarantee.',
    cost: 'Campus France India gives an illustrative monthly budget around €1,000 in Paris and €800 elsewhere. Verify current housing costs and actual non-EU tuition.',
    sources: [
      ['Student work · France-Visas', 'https://france-visas.gouv.fr/en/etudiant'],
      ['Graduate route · Service Public', 'https://www.service-public.gouv.fr/particuliers/vosdroits/F17319'],
      ['APS · Campus France India', 'https://www.inde.campusfrance.org/getting-an-alumni-visa'],
      ['Budget · Campus France India', 'https://www.inde.campusfrance.org/faq/how-much-does-it-cost-to-live-in-france']
    ]
  },
  'new-zealand': {
    start: 'Feb–Mar',
    calendar: 'https://www.auckland.ac.nz/en/about-us/about-the-university/the-university/official-publications/university-calendar/current-calendar/general-information/introduction.html',
    costSummary: 'Auckland/Wellington example: NZD 20–27k/year living.',
    during: 'Up to 25 hours/week on eligible visas',
    duringDetail: 'Older visas with 20-hour conditions may require a variation. Eligibility and holiday hours depend on the course and actual visa conditions.',
    after: 'Up to 3 years; eligible Indian PhDs up to 4',
    afterDetail: 'Duration depends on qualification, study duration and visa eligibility; Indian citizens with qualifying NZ doctoral study have a specific up-to-four-year provision.',
    cost: 'Study with NZ gives bachelor’s tuition examples of NZD 35,000–55,000/year (updated Mar 2025); Auckland and Wellington living examples are NZD 20,000–27,000/year.',
    sources: [
      ['Student work · Immigration NZ', 'https://www.immigration.govt.nz/study/once-you-have-a-student-visa/working-on-a-student-visa/'],
      ['Graduate visa · Immigration NZ', 'https://www.immigration.govt.nz/visas/post-study-work-visa/'],
      ['Costs · Study with New Zealand', 'https://www.studywithnewzealand.govt.nz/en/plan-your-studies/cost-of-living']
    ]
  },
  netherlands: {
    start: 'Aug–Sep',
    calendar: 'https://www.uva.nl/en/education/academic-calendar',
    costSummary: 'Study in NL: €1,000–1,500/month living.',
    during: '16 hours/week or full-time June–August',
    duringDetail: 'For employment on a student residence permit, choose one option and the employer must obtain a Dutch work permit (TWV).',
    after: 'Orientation year: up to 1 year, if eligible',
    afterDetail: 'Eligible graduates can apply for the orientation-year residence permit; longer-term employment requires the appropriate residence status.',
    cost: 'Study in NL gives non-EU tuition ranges of €9–20k/year (bachelor’s), €12–30k (master’s), and living expenses of €1,000–1,500/month.',
    sources: [
      ['Student residence · IND', 'https://ind.nl/en/residence-permits/study/student-residence-permit-for-university-or-higher-professional-education'],
      ['Orientation year · IND', 'https://ind.nl/en/residence-permits/work/residence-permit-for-orientation-year'],
      ['Tuition · Study in NL', 'https://www.studyinnl.org/finances/tuition-fees'],
      ['Living · Study in NL', 'https://www.studyinnl.org/finances/daily-student-expenses-and-cost-of-living-in-the-netherlands']
    ]
  },
  singapore: {
    start: 'Aug',
    calendar: 'https://www.nus.edu.sg/registrar/calendar',
    costSummary: 'NUS budget example: S$1,000–1,700/month living.',
    during: 'Up to 16 hours/week at eligible institutions',
    duringDetail: 'Full-time Student’s Pass holders must attend an institution on MOM’s permitted list. Qualifying course internships have separate conditions.',
    after: 'Separate work pass required after studies',
    afterDetail: 'Eligible IHL graduates can apply for a Long-Term Visit Pass to seek employment; it is not employment authorization. An employer must arrange the appropriate work pass.',
    cost: 'NUS Business School’s living-cost examples vary from S$1,000–1,700/month for budget living to substantially more for private housing; tuition is separate.',
    sources: [
      ['Student work · MOM', 'https://www.mom.gov.sg/passes-and-permits/work-pass-exemption-for-foreign-students/'],
      ['Graduate job search · ICA', 'https://www.ica.gov.sg/information-and-e-services/long-term-visit-and-study/long-term-visit-pass/long-term-visit-pass-application-renewal/graduate-from-an-institute-of-higher-learning-seeking-employment-in-singapore'],
      ['Living costs · NUS', 'https://mscbiz.nus.edu.sg/expenses/']
    ]
  },
  italy: {
    start: 'Sep–Oct',
    calendar: 'https://www.universitaly.it/it/first-steps/',
    costSummary: 'Costs depend on fees, city and institution type.',
    during: '20 hours/week, up to 1,040 hours/year',
    duringDetail: 'Student residence permission is required and the permitted work conditions must be respected.',
    after: 'Up to 1 year to seek work, if eligible',
    afterDetail: 'Qualifying BA or MA graduates may apply to convert their study residence permit to a job-search permit; conditions apply.',
    cost: 'University of Bologna publishes programme-specific fees and city living-cost examples; private design schools can be substantially more expensive.',
    sources: [
      ['Student & graduate rules · EU portal', 'https://home-affairs.ec.europa.eu/policies/migration-and-asylum/eu-immigration-portal/student-italy_en'],
      ['Tuition · Bologna', 'https://www.unibo.it/en/study/enrolment-fees-and-other-procedures/degree-programmes/tuition-fees-and-exemptions/fees-and-exemptions-amounts-deadlines'],
      ['Living costs · Bologna', 'https://www.unibo.it/en/study/life-at-university-and-in-the-city/living-in-the-city/living-costs-in-bologna']
    ]
  },
  uae: {
    start: 'Aug–Sep',
    calendar: 'https://nyuad.nyu.edu/en/about/administration-and-governance/undergraduate-academic-calendar.html',
    costSummary: 'Compare actual campus tuition and housing budgets.',
    during: 'Student training/work permit may be required',
    duringDetail: 'MOHRE’s student training and employment permit is available to qualifying registered establishments. Check the applicable employer/free-zone and residence rules.',
    after: 'Separate employment/residence permission',
    afterDetail: 'A student visa alone does not authorize unlimited work after graduation. Check employer-sponsored or other eligible residence/work routes.',
    cost: 'NYU Abu Dhabi publishes an institution-specific cost-of-attendance budget. Fees and housing vary sharply between universities and emirates.',
    sources: [
      ['Student work · MOHRE', 'https://www.mohre.gov.ae/en/services/training-and-work-permit-for-students-2022'],
      ['Work residence · UAE government', 'https://u.ae/en/information-and-services/visa-and-emirates-id/residence-visas/residence-visa-for-working-in-the-uae'],
      ['Costs · NYU Abu Dhabi', 'https://nyuad.nyu.edu/en/apply/undergraduate/scholarships-and-financial-aid/cost-of-attendance.html']
    ]
  }
});
