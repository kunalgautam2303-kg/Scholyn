const VERIFIED_AT = '2026-09-04';
const NEXT_REVIEW_AT = '2026-10-04';

const PACKS = {
  "ssc": {
    "authority": "Staff Selection Commission",
    "url": "https://ssc.gov.in/",
    "category": "defence-public-services",
    "domain": "Government & Public Services",
    "mode": "Computer-based examination with additional stages where notified",
    "type": "recruitment"
  },
  "ibps": {
    "authority": "Institute of Banking Personnel Selection",
    "url": "https://www.ibps.in/",
    "category": "finance",
    "domain": "Banking & Finance",
    "mode": "Online examination with additional stages where notified",
    "type": "recruitment"
  },
  "sbi": {
    "authority": "State Bank of India",
    "url": "https://sbi.co.in/web/careers/current-openings",
    "category": "finance",
    "domain": "Banking & Finance",
    "mode": "Online recruitment examination with additional stages where notified",
    "type": "recruitment"
  },
  "rbi": {
    "authority": "Reserve Bank of India",
    "url": "https://opportunities.rbi.org.in/",
    "category": "finance",
    "domain": "Banking & Finance",
    "mode": "Online recruitment examination with additional stages where notified",
    "type": "recruitment"
  },
  "nabard": {
    "authority": "National Bank for Agriculture and Rural Development",
    "url": "https://www.nabard.org/careers-notices1.aspx?cid=693&id=26",
    "category": "finance",
    "domain": "Banking & Finance",
    "mode": "Online recruitment examination with additional stages where notified",
    "type": "recruitment"
  },
  "upsc": {
    "authority": "Union Public Service Commission",
    "url": "https://upsc.gov.in/examinations/active-exams",
    "category": "defence-public-services",
    "domain": "Government & Public Services",
    "mode": "Written or computer-based examination with further selection stages as notified",
    "type": "recruitment"
  },
  "rrb": {
    "authority": "Railway Recruitment Board",
    "url": "https://www.rrbcdg.gov.in/",
    "category": "defence-public-services",
    "domain": "Government & Public Services",
    "mode": "Computer-based examination with skill, aptitude, document or medical stages where notified",
    "type": "recruitment"
  },
  "army": {
    "authority": "Indian Army",
    "url": "https://joinindianarmy.nic.in/",
    "category": "defence-public-services",
    "domain": "Defence & Public Services",
    "mode": "Online Common Entrance Examination followed by recruitment stages as notified",
    "type": "recruitment"
  },
  "navy": {
    "authority": "Indian Navy",
    "url": "https://www.joinindiannavy.gov.in/",
    "category": "defence-public-services",
    "domain": "Defence & Public Services",
    "mode": "Computer-based/written selection and further recruitment stages as notified",
    "type": "recruitment"
  },
  "airforce": {
    "authority": "Indian Air Force",
    "url": "https://agnipathvayu.cdac.in/",
    "category": "defence-public-services",
    "domain": "Defence & Public Services",
    "mode": "Online selection test followed by further recruitment stages as notified",
    "type": "recruitment"
  },
  "coastguard": {
    "authority": "Indian Coast Guard",
    "url": "https://joinindiancoastguard.cdac.in/",
    "category": "defence-public-services",
    "domain": "Defence & Public Services",
    "mode": "Computer-based selection with further stages as notified",
    "type": "recruitment"
  },
  "nbems": {
    "authority": "National Board of Examinations in Medical Sciences",
    "url": "https://natboard.edu.in/",
    "category": "medicine",
    "domain": "Medicine & Healthcare",
    "mode": "Computer-based or authority-notified examination mode",
    "type": "entrance"
  },
  "aiapget": {
    "authority": "National Testing Agency / Ministry of AYUSH",
    "url": "https://exams.nta.ac.in/AIAPGET/",
    "category": "medicine",
    "domain": "AYUSH & Healthcare",
    "mode": "Computer-based test",
    "type": "entrance"
  },
  "jam": {
    "authority": "JAM Organising Institute / Participating IITs",
    "url": "https://jam2026.iitb.ac.in/",
    "category": "pure-sciences-research",
    "domain": "Pure Sciences & Research",
    "mode": "Computer-based test",
    "type": "entrance"
  },
  "jest": {
    "authority": "JEST Organising Institute",
    "url": "https://www.jest.org.in/",
    "category": "pure-sciences-research",
    "domain": "Pure Sciences & Research",
    "mode": "Computer-based test at designated centres",
    "type": "entrance"
  },
  "tifr": {
    "authority": "Tata Institute of Fundamental Research",
    "url": "https://www.tifr.res.in/academics/gs_admissions.php",
    "category": "pure-sciences-research",
    "domain": "Pure Sciences & Research",
    "mode": "Written/online screening and further stages as notified",
    "type": "entrance"
  },
  "isi": {
    "authority": "Indian Statistical Institute",
    "url": "https://admission.isical.ac.in/",
    "category": "pure-sciences-research",
    "domain": "Mathematics, Statistics & Research",
    "mode": "Written admission test with interviews for selected programmes",
    "type": "entrance"
  },
  "cmi": {
    "authority": "Chennai Mathematical Institute",
    "url": "https://www.cmi.ac.in/admissions/",
    "category": "pure-sciences-research",
    "domain": "Mathematics, Computer Science & Research",
    "mode": "Written entrance examination with interviews for selected programmes",
    "type": "entrance"
  },
  "cuetpg": {
    "authority": "National Testing Agency",
    "url": "https://exams.nta.ac.in/CUET-PG/",
    "category": "general",
    "domain": "University Admissions",
    "mode": "Computer-based test",
    "type": "entrance"
  },
  "csirnet": {
    "authority": "National Testing Agency / Council of Scientific and Industrial Research",
    "url": "https://csirnet.nta.ac.in/",
    "category": "pure-sciences-research",
    "domain": "Pure Sciences & Research",
    "mode": "Computer-based test",
    "type": "professional"
  },
  "dbt": {
    "authority": "Department of Biotechnology / Regional Centre for Biotechnology",
    "url": "https://rcb.res.in/DBTPG/",
    "category": "pure-sciences-research",
    "domain": "Biotechnology & Research",
    "mode": "Computer-based test",
    "type": "entrance"
  },
  "wbjee": {
    "authority": "West Bengal Joint Entrance Examinations Board",
    "url": "https://wbjeeb.nic.in/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "State entrance examination",
    "type": "entrance"
  },
  "mhcet": {
    "authority": "State Common Entrance Test Cell, Maharashtra",
    "url": "https://cetcell.mahacet.org/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "Computer-based state entrance examination",
    "type": "entrance"
  },
  "kcet": {
    "authority": "Karnataka Examinations Authority",
    "url": "https://cetonline.karnataka.gov.in/kea/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "State entrance examination",
    "type": "entrance"
  },
  "keam": {
    "authority": "Commissioner for Entrance Examinations, Kerala",
    "url": "https://cee.kerala.gov.in/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "State entrance/admission process",
    "type": "entrance"
  },
  "apeapcet": {
    "authority": "APSCHE / current AP EAPCET conducting university",
    "url": "https://cets.apsche.ap.gov.in/EAPCET/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "Computer-based state entrance test",
    "type": "entrance"
  },
  "tgeapcet": {
    "authority": "Telangana Council of Higher Education / current conducting university",
    "url": "https://eapcet.tgche.ac.in/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "Computer-based state entrance test",
    "type": "entrance"
  },
  "gujcet": {
    "authority": "Gujarat Secondary and Higher Secondary Education Board",
    "url": "https://gujcet.gseb.org/",
    "category": "engineering",
    "domain": "Engineering & Professional Admissions",
    "mode": "State entrance examination",
    "type": "entrance"
  },
  "comedk": {
    "authority": "COMEDK",
    "url": "https://www.comedk.org/",
    "category": "engineering",
    "domain": "Engineering Admissions",
    "mode": "Computer-based undergraduate entrance test",
    "type": "entrance"
  },
  "cusat": {
    "authority": "Cochin University of Science and Technology",
    "url": "https://admissions.cusat.ac.in/",
    "category": "general",
    "domain": "University Admissions",
    "mode": "Computer-based/common admission test as notified",
    "type": "entrance"
  },
  "met": {
    "authority": "Manipal Academy of Higher Education",
    "url": "https://www.manipal.edu/mu/admission/indian-students/online-entrance-exam-overview.html",
    "category": "general",
    "domain": "University Admissions",
    "mode": "Computer-based entrance test as notified",
    "type": "entrance"
  },
  "icai": {
    "authority": "Institute of Chartered Accountants of India",
    "url": "https://www.icai.org/post/examinations",
    "category": "finance",
    "domain": "Commerce & Finance",
    "mode": "Professional examination under current ICAI scheme",
    "type": "professional"
  },
  "icmai": {
    "authority": "Institute of Cost Accountants of India",
    "url": "https://icmai.in/studentswebsite/exam.php",
    "category": "finance",
    "domain": "Commerce & Finance",
    "mode": "Professional examination under current ICMAI scheme",
    "type": "professional"
  },
  "icsi": {
    "authority": "Institute of Company Secretaries of India",
    "url": "https://www.icsi.edu/exam/exams-cs-executive-professional/",
    "category": "finance",
    "domain": "Commerce & Finance",
    "mode": "Professional examination under current ICSI scheme",
    "type": "professional"
  }
};

const DEFINITIONS = [
  {
    "p": "ssc",
    "id": "ssc-cgl",
    "name": "SSC CGL",
    "fullName": "Staff Selection Commission Combined Graduate Level Examination",
    "level": "Graduate recruitment",
    "purpose": "recruitment to Group B and Group C graduate-level posts in participating Central Government ministries, departments and organisations",
    "outcomes": [
      "Central Government graduate-level posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ssc",
    "id": "ssc-chsl",
    "name": "SSC CHSL",
    "fullName": "Staff Selection Commission Combined Higher Secondary (10+2) Level Examination",
    "level": "Class 12 recruitment",
    "purpose": "recruitment to notified higher-secondary-level Central Government posts",
    "outcomes": [
      "Central Government higher-secondary-level posts"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "ssc",
    "id": "ssc-mts-havaldar",
    "name": "SSC MTS & Havaldar",
    "fullName": "Staff Selection Commission Multi-Tasking Staff and Havaldar Examination",
    "level": "Secondary-level recruitment",
    "purpose": "recruitment to notified Multi-Tasking Staff and Havaldar posts",
    "outcomes": [
      "MTS and Havaldar posts"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "ssc",
    "id": "ssc-cpo",
    "name": "SSC CPO",
    "fullName": "SSC Sub-Inspector in Delhi Police and Central Armed Police Forces Examination",
    "level": "Graduate recruitment",
    "purpose": "recruitment of Sub-Inspectors in Delhi Police and participating Central Armed Police Forces",
    "outcomes": [
      "Sub-Inspector posts in Delhi Police and CAPFs"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ssc",
    "id": "ssc-gd-constable",
    "name": "SSC GD Constable",
    "fullName": "SSC Constable (General Duty) Examination",
    "level": "Secondary-level recruitment",
    "purpose": "recruitment to notified Constable GD and Rifleman GD posts in participating forces",
    "outcomes": [
      "Constable GD and Rifleman GD posts"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "ssc",
    "id": "ssc-junior-engineer",
    "name": "SSC Junior Engineer",
    "fullName": "Staff Selection Commission Junior Engineer Examination",
    "level": "Diploma/degree engineering recruitment",
    "purpose": "recruitment to notified Junior Engineer posts in civil, mechanical and electrical disciplines",
    "outcomes": [
      "Junior Engineer posts in participating Central Government organisations"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ssc",
    "id": "ssc-stenographer",
    "name": "SSC Stenographer",
    "fullName": "Staff Selection Commission Stenographer Grade C and D Examination",
    "level": "Class 12 recruitment",
    "purpose": "recruitment to notified Stenographer Grade C and D posts",
    "outcomes": [
      "Stenographer Grade C and Grade D posts"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "ibps",
    "id": "ibps-po-mt",
    "name": "IBPS PO/MT",
    "fullName": "IBPS Common Recruitment Process for Probationary Officers / Management Trainees",
    "level": "Graduate banking recruitment",
    "purpose": "common recruitment for Probationary Officer and Management Trainee positions in participating public-sector banks",
    "outcomes": [
      "Probationary Officer and Management Trainee roles"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ibps",
    "id": "ibps-csa",
    "name": "IBPS CSA",
    "fullName": "IBPS Common Recruitment Process for Customer Service Associates",
    "level": "Graduate banking recruitment",
    "purpose": "common recruitment for Customer Service Associate positions in participating public-sector banks",
    "outcomes": [
      "Customer Service Associate roles"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ibps",
    "id": "ibps-specialist-officers",
    "name": "IBPS Specialist Officers",
    "fullName": "IBPS Common Recruitment Process for Specialist Officers",
    "level": "Specialist graduate/professional recruitment",
    "purpose": "common recruitment for specialist officer positions notified by participating public-sector banks",
    "outcomes": [
      "Specialist Officer roles in participating banks"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ibps",
    "id": "ibps-rrb-officer-scale-i",
    "name": "IBPS RRB Officer Scale I",
    "fullName": "IBPS CRP RRB Officer Scale I",
    "level": "Graduate banking recruitment",
    "purpose": "common recruitment for Officer Scale I posts in participating Regional Rural Banks",
    "outcomes": [
      "Officer Scale I posts in RRBs"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "ibps",
    "id": "ibps-rrb-office-assistants",
    "name": "IBPS RRB Office Assistants",
    "fullName": "IBPS CRP RRB Office Assistants (Multipurpose)",
    "level": "Graduate banking recruitment",
    "purpose": "common recruitment for Office Assistant (Multipurpose) posts in participating Regional Rural Banks",
    "outcomes": [
      "Office Assistant (Multipurpose) posts in RRBs"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "sbi",
    "id": "sbi-po",
    "name": "SBI PO",
    "fullName": "State Bank of India Probationary Officer Recruitment",
    "level": "Graduate banking recruitment",
    "purpose": "recruitment to Probationary Officer positions in State Bank of India",
    "outcomes": [
      "Probationary Officer roles in SBI"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "sbi",
    "id": "sbi-junior-associates",
    "name": "SBI Junior Associates",
    "fullName": "State Bank of India Junior Associates (Customer Support & Sales) Recruitment",
    "level": "Graduate banking recruitment",
    "purpose": "recruitment to Junior Associate customer-support and sales positions in State Bank of India",
    "outcomes": [
      "Junior Associate roles in SBI"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "rbi",
    "id": "rbi-grade-b",
    "name": "RBI Grade B",
    "fullName": "Reserve Bank of India Officers in Grade B Direct Recruitment",
    "level": "Graduate/postgraduate central-bank recruitment",
    "purpose": "direct recruitment to notified Officer in Grade B cadres of the Reserve Bank of India",
    "outcomes": [
      "RBI Officer Grade B roles"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "rbi",
    "id": "rbi-assistant",
    "name": "RBI Assistant",
    "fullName": "Reserve Bank of India Assistant Recruitment",
    "level": "Graduate central-bank recruitment",
    "purpose": "recruitment to Assistant posts in the Reserve Bank of India",
    "outcomes": [
      "RBI Assistant roles"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "nabard",
    "id": "nabard-grade-a",
    "name": "NABARD Grade A",
    "fullName": "NABARD Assistant Manager in Grade A Recruitment",
    "level": "Graduate/postgraduate development-bank recruitment",
    "purpose": "recruitment to notified Assistant Manager Grade A disciplines in NABARD",
    "outcomes": [
      "Assistant Manager Grade A roles in NABARD"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-capf-ac",
    "name": "UPSC CAPF (AC)",
    "fullName": "Central Armed Police Forces (Assistant Commandants) Examination",
    "level": "Graduate officer recruitment",
    "purpose": "recruitment of Assistant Commandants in participating Central Armed Police Forces",
    "outcomes": [
      "Assistant Commandant roles in CAPFs"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-engineering-services",
    "name": "UPSC Engineering Services",
    "fullName": "Engineering Services Examination",
    "level": "Engineering graduate recruitment",
    "purpose": "recruitment to notified engineering services and posts of the Government of India",
    "outcomes": [
      "Engineering Services and notified technical posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-combined-medical-services",
    "name": "UPSC Combined Medical Services",
    "fullName": "Combined Medical Services Examination",
    "level": "Medical graduate recruitment",
    "purpose": "recruitment to notified medical officer and related medical service posts",
    "outcomes": [
      "Medical Officer and notified medical-service posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-ies-iss",
    "name": "UPSC IES/ISS",
    "fullName": "Indian Economic Service - Indian Statistical Service Examination",
    "level": "Postgraduate specialist recruitment",
    "purpose": "recruitment to the Indian Economic Service and Indian Statistical Service",
    "outcomes": [
      "Indian Economic Service and Indian Statistical Service posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-combined-geo-scientist",
    "name": "UPSC Combined Geo-Scientist",
    "fullName": "Combined Geo-Scientist Examination",
    "level": "Postgraduate scientific recruitment",
    "purpose": "recruitment to notified geoscience and related specialist posts",
    "outcomes": [
      "Notified geoscientist and specialist posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "upsc",
    "id": "upsc-indian-forest-service",
    "name": "UPSC Indian Forest Service",
    "fullName": "Indian Forest Service Examination",
    "level": "Graduate officer recruitment",
    "purpose": "selection to the Indian Forest Service through the UPSC examination route",
    "outcomes": [
      "Indian Forest Service officer roles"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "rrb",
    "id": "rrb-ntpc-graduate",
    "name": "RRB NTPC Graduate",
    "fullName": "Railway Recruitment Board NTPC Graduate Recruitment",
    "level": "Graduate railway recruitment",
    "purpose": "recruitment to notified Non-Technical Popular Categories graduate posts in Indian Railways",
    "outcomes": [
      "Graduate-level NTPC railway posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "rrb",
    "id": "rrb-ntpc-undergraduate",
    "name": "RRB NTPC Undergraduate",
    "fullName": "Railway Recruitment Board NTPC Undergraduate Recruitment",
    "level": "Class 12 railway recruitment",
    "purpose": "recruitment to notified Non-Technical Popular Categories undergraduate posts in Indian Railways",
    "outcomes": [
      "Undergraduate-level NTPC railway posts"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "rrb",
    "id": "rrb-alp",
    "name": "RRB ALP",
    "fullName": "Railway Recruitment Board Assistant Loco Pilot Recruitment",
    "level": "Technical railway recruitment",
    "purpose": "recruitment to Assistant Loco Pilot posts in Indian Railways",
    "outcomes": [
      "Assistant Loco Pilot posts"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "rrb",
    "id": "rrb-technician",
    "name": "RRB Technician",
    "fullName": "Railway Recruitment Board Technician Recruitment",
    "level": "Technical railway recruitment",
    "purpose": "recruitment to notified Technician grades in Indian Railways",
    "outcomes": [
      "Technician posts in Indian Railways"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "rrb",
    "id": "rrb-junior-engineer",
    "name": "RRB Junior Engineer",
    "fullName": "Railway Recruitment Board Junior Engineer Recruitment",
    "level": "Diploma/degree technical recruitment",
    "purpose": "recruitment to notified Junior Engineer and related technical posts in Indian Railways",
    "outcomes": [
      "Junior Engineer and related railway technical posts"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "rrb",
    "id": "rrb-level-1",
    "name": "RRB Level 1",
    "fullName": "Railway Recruitment Board Level 1 Recruitment",
    "level": "Entry-level railway recruitment",
    "purpose": "recruitment to notified Pay Level 1 posts in Indian Railways",
    "outcomes": [
      "Pay Level 1 railway posts"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "army",
    "id": "army-agniveer-cee",
    "name": "Army Agniveer CEE",
    "fullName": "Indian Army Agniveer Common Entrance Examination",
    "level": "Agniveer recruitment",
    "purpose": "online common entrance stage for notified Indian Army Agniveer recruitment categories",
    "outcomes": [
      "Indian Army Agniveer recruitment categories"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "navy",
    "id": "navy-agniveer-ssr",
    "name": "Navy Agniveer SSR",
    "fullName": "Indian Navy Agniveer Senior Secondary Recruit",
    "level": "Agniveer recruitment",
    "purpose": "selection for notified Indian Navy Agniveer SSR intake",
    "outcomes": [
      "Indian Navy Agniveer SSR"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "navy",
    "id": "navy-agniveer-mr",
    "name": "Navy Agniveer MR",
    "fullName": "Indian Navy Agniveer Matric Recruit",
    "level": "Agniveer recruitment",
    "purpose": "selection for notified Indian Navy Agniveer MR intake",
    "outcomes": [
      "Indian Navy Agniveer MR"
    ],
    "levelGroup": "after-class-10"
  },
  {
    "p": "airforce",
    "id": "agniveervayu",
    "name": "Agniveervayu",
    "fullName": "Indian Air Force Agniveervayu Selection Test",
    "level": "Agniveer recruitment",
    "purpose": "selection for notified Indian Air Force Agniveervayu intake",
    "outcomes": [
      "Indian Air Force Agniveervayu"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "coastguard",
    "id": "coast-guard-cgept",
    "name": "Coast Guard CGEPT",
    "fullName": "Indian Coast Guard Coast Guard Enrolled Personnel Test",
    "level": "Enrolled personnel recruitment",
    "purpose": "selection for notified Indian Coast Guard enrolled personnel posts such as Navik and Yantrik when advertised",
    "outcomes": [
      "Indian Coast Guard enrolled personnel roles"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "nbems",
    "id": "neet-mds",
    "name": "NEET MDS",
    "fullName": "National Eligibility cum Entrance Test for Master of Dental Surgery",
    "level": "Postgraduate dental entrance",
    "purpose": "national entrance route for postgraduate MDS admissions under the applicable rules",
    "outcomes": [
      "MDS postgraduate dental admission"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "nbems",
    "id": "neet-ss",
    "name": "NEET SS",
    "fullName": "National Eligibility cum Entrance Test Super Specialty",
    "level": "Super-specialty medical entrance",
    "purpose": "entrance route for notified DM, MCh and DrNB super-specialty admissions",
    "outcomes": [
      "Super-specialty medical admissions"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "nbems",
    "id": "fmge",
    "name": "FMGE",
    "fullName": "Foreign Medical Graduate Examination",
    "level": "Medical screening examination",
    "purpose": "screening examination route for eligible foreign medical graduates under the applicable Indian medical registration framework",
    "outcomes": [
      "FMGE qualification status for the applicable registration pathway"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "nbems",
    "id": "dnb-pdcet",
    "name": "DNB PDCET",
    "fullName": "Diplomate of National Board Post Diploma Centralized Entrance Test",
    "level": "Post-diploma medical entrance",
    "purpose": "entrance route for eligible candidates seeking notified post-diploma DNB programmes",
    "outcomes": [
      "Post Diploma DNB admissions"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "nbems",
    "id": "nbems-fet",
    "name": "NBEMS FET",
    "fullName": "NBEMS Fellowship Entrance Test",
    "level": "Postgraduate fellowship entrance",
    "purpose": "entrance route for notified NBEMS fellowship programmes",
    "outcomes": [
      "NBEMS fellowship programme admissions"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "aiapget",
    "id": "aiapget",
    "name": "AIAPGET",
    "fullName": "All India AYUSH Post Graduate Entrance Test",
    "level": "Postgraduate AYUSH entrance",
    "purpose": "national entrance route for notified postgraduate AYUSH programmes",
    "outcomes": [
      "Postgraduate AYUSH admissions"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "jam",
    "id": "iit-jam",
    "name": "IIT JAM",
    "fullName": "Joint Admission Test for Masters",
    "level": "Postgraduate science entrance",
    "purpose": "admission route for participating postgraduate science and related programmes at IITs and other admitting institutes under current JAM rules",
    "outcomes": [
      "Participating postgraduate science programmes"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "jest",
    "id": "jest",
    "name": "JEST",
    "fullName": "Joint Entrance Screening Test",
    "level": "Postgraduate/research screening",
    "purpose": "screening for participating PhD, Integrated PhD and MSc programmes in the subjects notified by JEST",
    "outcomes": [
      "Participating research and postgraduate programmes"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "tifr",
    "id": "tifr-graduate-school",
    "name": "TIFR Graduate School",
    "fullName": "TIFR Graduate School Admissions Entrance Test",
    "level": "Graduate/research entrance",
    "purpose": "admission screening for participating TIFR graduate and research programmes",
    "outcomes": [
      "TIFR graduate and research programme admissions"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "isi",
    "id": "isi-admission-test",
    "name": "ISI Admission Test",
    "fullName": "Indian Statistical Institute Admission Test",
    "level": "Undergraduate/postgraduate/research entrance",
    "purpose": "written-test route used for notified Indian Statistical Institute programmes and admission channels",
    "outcomes": [
      "ISI undergraduate, postgraduate and research admissions where the test channel applies"
    ],
    "levelGroup": "varies"
  },
  {
    "p": "cmi",
    "id": "cmi-entrance",
    "name": "CMI Entrance",
    "fullName": "Chennai Mathematical Institute Entrance Examination",
    "level": "Undergraduate/postgraduate/research entrance",
    "purpose": "written entrance route for notified CMI undergraduate, postgraduate and research programmes",
    "outcomes": [
      "CMI admissions in mathematics, computer science, data science and physics programmes where applicable"
    ],
    "levelGroup": "varies"
  },
  {
    "p": "cuetpg",
    "id": "cuet-pg",
    "name": "CUET PG",
    "fullName": "Common University Entrance Test Postgraduate",
    "level": "Postgraduate university entrance",
    "purpose": "common entrance route for postgraduate programmes at participating universities and institutions",
    "outcomes": [
      "Participating postgraduate university programmes"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "csirnet",
    "id": "csir-ugc-net",
    "name": "CSIR UGC NET",
    "fullName": "Joint CSIR-UGC National Eligibility Test",
    "level": "Postgraduate research/eligibility examination",
    "purpose": "eligibility assessment for Junior Research Fellowship and Lectureship/Assistant Professor routes in notified science subjects under current rules",
    "outcomes": [
      "JRF and eligibility outcomes under the Joint CSIR-UGC NET framework"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "dbt",
    "id": "gat-b",
    "name": "GAT-B",
    "fullName": "Graduate Aptitude Test - Biotechnology",
    "level": "Postgraduate biotechnology entrance",
    "purpose": "admission route for participating DBT-supported postgraduate biotechnology and allied programmes",
    "outcomes": [
      "Participating postgraduate biotechnology programmes"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "dbt",
    "id": "bet",
    "name": "BET",
    "fullName": "Biotechnology Eligibility Test",
    "level": "Postgraduate research fellowship eligibility",
    "purpose": "eligibility test associated with DBT-Junior Research Fellowship under the current programme rules",
    "outcomes": [
      "DBT-JRF eligibility outcomes"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "wbjee",
    "id": "wbjee",
    "name": "WBJEE",
    "fullName": "West Bengal Joint Entrance Examination",
    "level": "Undergraduate professional entrance",
    "purpose": "state entrance route for notified undergraduate engineering, technology, pharmacy and architecture admissions in West Bengal",
    "outcomes": [
      "Participating West Bengal undergraduate professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "mhcet",
    "id": "mht-cet-engineering",
    "name": "MHT CET",
    "fullName": "Maharashtra Common Entrance Test",
    "level": "Undergraduate professional entrance",
    "purpose": "state common entrance route for notified undergraduate engineering, technology and pharmacy admissions in Maharashtra",
    "outcomes": [
      "Participating Maharashtra professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "kcet",
    "id": "kcet",
    "name": "KCET",
    "fullName": "Karnataka Common Entrance Test",
    "level": "Undergraduate professional entrance",
    "purpose": "Karnataka common entrance route for notified undergraduate professional programmes under the current KEA framework",
    "outcomes": [
      "Participating Karnataka undergraduate professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "keam",
    "id": "keam",
    "name": "KEAM",
    "fullName": "Kerala Engineering Architecture Medical Entrance/Admission Framework",
    "level": "Undergraduate professional admission",
    "purpose": "Kerala admission and entrance framework for notified professional programmes, including the engineering entrance route",
    "outcomes": [
      "Participating Kerala professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "apeapcet",
    "id": "ap-eapcet",
    "name": "AP EAPCET",
    "fullName": "Andhra Pradesh Engineering, Agriculture and Pharmacy Common Entrance Test",
    "level": "Undergraduate professional entrance",
    "purpose": "state entrance route for notified engineering, agriculture and pharmacy programmes in Andhra Pradesh",
    "outcomes": [
      "Participating Andhra Pradesh professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "tgeapcet",
    "id": "tg-eapcet",
    "name": "TG EAPCET",
    "fullName": "Telangana Engineering, Agriculture and Pharmacy Common Entrance Test",
    "level": "Undergraduate professional entrance",
    "purpose": "state entrance route for notified engineering, agriculture and pharmacy programmes in Telangana",
    "outcomes": [
      "Participating Telangana professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "gujcet",
    "id": "gujcet",
    "name": "GUJCET",
    "fullName": "Gujarat Common Entrance Test",
    "level": "Undergraduate professional entrance",
    "purpose": "Gujarat common entrance route used in the current admission framework for notified professional programmes",
    "outcomes": [
      "Participating Gujarat professional programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "comedk",
    "id": "comedk-uget",
    "name": "COMEDK UGET",
    "fullName": "COMEDK Undergraduate Entrance Test",
    "level": "Undergraduate engineering entrance",
    "purpose": "entrance route for engineering admissions in participating COMEDK member institutions",
    "outcomes": [
      "Participating COMEDK engineering programmes"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "cusat",
    "id": "cusat-cat",
    "name": "CUSAT CAT",
    "fullName": "Cochin University of Science and Technology Common Admission Test",
    "level": "University entrance",
    "purpose": "admission test route for CUSAT programmes notified under the current admissions framework",
    "outcomes": [
      "CUSAT programmes using the CAT route"
    ],
    "levelGroup": "varies"
  },
  {
    "p": "met",
    "id": "manipal-met",
    "name": "Manipal MET",
    "fullName": "Manipal Entrance Test",
    "level": "University entrance",
    "purpose": "entrance test route for Manipal programmes that use MET under the current admission policy",
    "outcomes": [
      "Manipal programmes accepting MET"
    ],
    "levelGroup": "varies"
  },
  {
    "p": "icai",
    "id": "ca-intermediate",
    "name": "CA Intermediate",
    "fullName": "Chartered Accountancy Intermediate Examination",
    "level": "Professional examination",
    "purpose": "Intermediate-level examination in the Chartered Accountancy qualification pathway",
    "outcomes": [
      "Progression within the Chartered Accountancy qualification pathway"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "icai",
    "id": "ca-final",
    "name": "CA Final",
    "fullName": "Chartered Accountancy Final Examination",
    "level": "Professional examination",
    "purpose": "Final-level examination in the Chartered Accountancy qualification pathway",
    "outcomes": [
      "Final examination progression within the Chartered Accountancy pathway"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "icmai",
    "id": "cma-intermediate",
    "name": "CMA Intermediate",
    "fullName": "Cost and Management Accountancy Intermediate Examination",
    "level": "Professional examination",
    "purpose": "Intermediate-level examination in the Cost and Management Accountancy qualification pathway",
    "outcomes": [
      "Progression within the CMA qualification pathway"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "icmai",
    "id": "cma-final",
    "name": "CMA Final",
    "fullName": "Cost and Management Accountancy Final Examination",
    "level": "Professional examination",
    "purpose": "Final-level examination in the Cost and Management Accountancy qualification pathway",
    "outcomes": [
      "Final examination progression within the CMA pathway"
    ],
    "levelGroup": "after-graduation"
  },
  {
    "p": "icsi",
    "id": "cs-executive",
    "name": "CS Executive",
    "fullName": "Company Secretary Executive Programme Examination",
    "level": "Professional examination",
    "purpose": "Executive Programme examination in the Company Secretary qualification pathway",
    "outcomes": [
      "Progression within the Company Secretary qualification pathway"
    ],
    "levelGroup": "after-class-12"
  },
  {
    "p": "icsi",
    "id": "cs-professional",
    "name": "CS Professional",
    "fullName": "Company Secretary Professional Programme Examination",
    "level": "Professional examination",
    "purpose": "Professional Programme examination in the Company Secretary qualification pathway",
    "outcomes": [
      "Professional examination progression within the Company Secretary pathway"
    ],
    "levelGroup": "after-graduation"
  }
];


if (DEFINITIONS.length !== 65) throw new Error('Exam expansion must contain exactly 65 reviewed definitions; found ' + DEFINITIONS.length + '.');

export function buildReviewedExamExpansion() {
  const records = DEFINITIONS.map(buildRecord);
  const ids = new Set(records.map(record => record.id));
  if (ids.size !== records.length) throw new Error('Exam expansion contains duplicate ids.');
  return records;
}

function buildRecord(definition) {
  const pack = PACKS[definition.p];
  if (!pack) throw new Error('Missing Exam source pack: ' + definition.p);
  const outcomeText = definition.outcomes.join('; ');
  const professional = pack.type === 'professional';
  const recruitment = pack.type === 'recruitment';
  const selectionLabel = recruitment ? 'recruitment' : professional ? 'professional progression' : 'admission';
  return {
    id: definition.id,
    name: definition.name,
    fullName: definition.fullName,
    authorityName: pack.authority,
    category: pack.category,
    domain: pack.domain,
    level: definition.level,
    mode: pack.mode,
    officialWebsite: pack.url,
    description: definition.fullName + ' (' + definition.name + ') is the official route used for ' + definition.purpose + '. The stable Scholyn profile keeps annual dates, fees and changing cut-offs outside the evergreen record and directs students to ' + pack.authority + ' for the current cycle.',
    overview: definition.fullName + ' (' + definition.name + ') is an official ' + (recruitment ? 'recruitment' : professional ? 'professional examination' : 'entrance examination') + ' route administered or governed by ' + pack.authority + '. It is used for ' + definition.purpose + '. Recorded outcomes include ' + outcomeText + '. Candidates should verify current-cycle eligibility, application windows, fees, paper rules and subsequent ' + selectionLabel + ' stages on the official authority website because those details can change between cycles.',
    scope: definition.scope || (pack.category === 'engineering' && /state|board|council/i.test(pack.authority) ? 'state' : recruitment || professional ? 'national' : 'national'),
    examType: pack.type,
    levelGroup: definition.levelGroup,
    modeGroup: /computer|online/i.test(pack.mode) ? 'online' : /written|state entrance/i.test(pack.mode) ? 'varies' : 'varies',
    mathRequirement: definition.mathRequirement || 'not-stated',
    biologyRequirement: definition.biologyRequirement || 'not-stated',
    dossierStatus: 'official-source-reviewed-awaiting-cycle',
    verifiedCycleAvailable: false,
    eligibility: 'Eligibility for ' + definition.name + ' is defined by the current official notification and depends on the qualifying education, age, category, subject, experience, registration or service conditions applicable to the exact ' + selectionLabel + ' route. Candidates must verify the active notice before applying.',
    examPattern: pack.mode + '. The exact number of papers or sections, question types, marks, duration, negative-marking rules and qualifying stages are defined in the current official notification for ' + definition.name + '.',
    selectionStages: [
      definition.name + ' application and eligibility verification under the current official notice.',
      definition.name + ' examination or assessment according to the current official scheme.',
      'Result-based ' + selectionLabel + ', document verification, interview, physical/medical assessment, counselling or programme progression where the official route requires it.'
    ],
    syllabus: [
      'Official syllabus and subject framework',
      'Exam-specific aptitude, domain or professional knowledge prescribed by the authority',
      'Current paper, section and stage requirements'
    ],
    admissionOptions: definition.outcomes,
    applicationProcess: [
      'Read the current official ' + definition.name + ' notification or information bulletin.',
      'Register and submit the application only through the official authority route.',
      'Complete the examination or assessment and follow the current result-based ' + selectionLabel + ' process.'
    ],
    preparationTips: [
      'Start with the current official syllabus and examination scheme for ' + definition.name + '.',
      'Use official sample papers, previous papers, answer keys or practice resources where the authority provides them.',
      'Track errors by subject and question type, and practise under the timing and stage conditions in the current official pattern.',
      'Keep eligibility, documents and post-result stages in the preparation plan so a valid score is not lost through an application or verification error.'
    ],
    acceptedBy: [pack.authority + ' and the participating institutions, services or qualification routes named in the current official notice'],
    reviewStatus: 'official-source-enriched',
    lastVerifiedAt: VERIFIED_AT,
    nextReviewAt: NEXT_REVIEW_AT
  };
}
