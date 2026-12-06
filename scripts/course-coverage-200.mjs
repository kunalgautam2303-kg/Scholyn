import { applyReviewedCourseSpecificity } from './reviewed-course-specificity.mjs';
import { applyCourseEvidenceReview } from './course-review-evidence.mjs';
const LAST_VERIFIED_AT = '2026-09-04';
const NEXT_REVIEW_AT = '2026-12-03';

const PACKS = {
  'nmc-mbbs': pack(
    'National Medical Commission (NMC)',
    'https://nmc.org.in/page/rules-regulations-rules-regulations-nmc',
    'NMC — Rules & Regulations',
    'https://nmc.org.in/storage/cms/rules-regulation-nmc/YTW423v3EsCFdtPv3I5qZkaNNhuXfub42UZITDRM.pdf',
    'NMC — Competency Based Medical Education Curriculum 2024',
    'MBBS admission follows the current NMC eligibility framework together with the national medical entrance and counselling rules applicable to the admission year. Students must verify the current official notice before applying.',
    'MBBS duration and compulsory training requirements follow the current NMC undergraduate medical education regulations and competency-based curriculum. Verify the active batch rules on official NMC and college pages.',
    'NEET-UG and the current competent-authority counselling route, subject to the rules in force for the admission year.',
    'MBBS education is regulated by the National Medical Commission. Verify recognition of the exact medical college, programme and current admission route before accepting a seat.'
  ),
  'nmc-pg': pack(
    'National Medical Commission (NMC)',
    'https://nmc.org.in/storage/cms/rules-regulation-nmc/V2DvjM4NiDLYroNAyPmg0KK95sLUTMnWbjTdcDO2.pdf',
    'NMC — Postgraduate Medical Education Regulations 2023',
    'https://nmc.org.in/page/information-desk-for-colleges-pg-curriculum',
    'NMC — Postgraduate Curricula',
    'Admission to a broad-specialty MD/MS programme requires the recognised medical qualification, registration and other conditions specified in current NMC postgraduate regulations, together with the applicable entrance and counselling rules.',
    'Broad-specialty postgraduate medical training follows the duration and residency requirements prescribed in current NMC postgraduate medical education regulations. Verify the exact programme and institution recognition for the active academic cycle.',
    'Use the current competent-authority postgraduate medical entrance and counselling route, including NEET-PG where applicable under active rules.',
    'The qualification and training standards are governed by the National Medical Commission postgraduate medical education framework. Recognition must be checked for the exact specialty and institution.'
  ),
  'dci-mds': pack(
    'National Dental Commission (NDC), with published erstwhile DCI regulations',
    'https://dciindia.gov.in/Rule_Regulation/MDS_Course_Regulations_2017.pdf',
    'DCI — MDS Course Regulations 2017',
    'https://dciindia.gov.in/GazetteList.aspx',
    'NDC - Current and erstwhile DCI Gazette regulations',
    'MDS admission requires a recognised BDS qualification, applicable registration and internship conditions, and the current requirements of the dental regulator and competent counselling authority. Check current NDC notices alongside the applicable published MDS regulations.',
    'The published DCI MDS regulations describe postgraduate training requirements. Check their current application, amendments and institution recognition through the National Dental Commission before admission.',
    'NEET-MDS and the current competent-authority counselling process, subject to the admission rules in force for the relevant academic year.',
    'Check MDS education and the exact specialty against current National Dental Commission information and the applicable published dental regulations, including erstwhile DCI documents. A historical regulation or an institution name alone does not establish current recognition.'
  ),
  'pci-dpharm': pack(
    'Pharmacy Council of India (PCI)',
    'https://pci.nic.in/pdf/Education_REGULATION_2020_12022021.pdf',
    'PCI — Education Regulations 2020 for Diploma Course in Pharmacy',
    'https://pci.nic.in/pdf/14-55_circular_23062021.pdf',
    'PCI — D.Pharm implementation circular',
    'D.Pharm eligibility and admission conditions follow Pharmacy Council of India Education Regulations and the current state, university or institution admission process. Verify the active official notice before applying.',
    'D.Pharm duration, practical training and course structure follow the current Pharmacy Council of India Education Regulations. Confirm the current approved institution and batch requirements.',
    'State government, central/public-university or other competent public-authority merit, entrance and counselling routes where applicable under current rules.',
    'D.Pharm is governed by Pharmacy Council of India education regulations. Confirm that the exact institution and course are currently approved before admission.'
  ),
  'pci-pharmd': pack(
    'Pharmacy Council of India (PCI)',
    'https://pci.nic.in/pdf/PharmD_regu_2008.pdf',
    'PCI — Pharm.D Regulations 2008',
    'https://pci.nic.in/FaQs.html',
    'PCI — Frequently Asked Questions',
    'Pharm.D admission follows qualification and subject requirements in Pharmacy Council of India regulations together with the current institution or competent-authority admission process.',
    'Pharm.D duration, clinical training and internship requirements follow PCI regulations. Verify current approval and programme structure of the exact institution before enrolling.',
    'State government, central/public-university or other competent public-authority entrance, merit and counselling routes where applicable under current rules.',
    'Pharm.D education is regulated by the Pharmacy Council of India. Verify current approval for the exact institution and programme.'
  ),
  'pci-mpharm': pack(
    'Pharmacy Council of India (PCI)',
    'https://pci.nic.in/pdf/SchemeM.PharmRevisedAPPENDIX-A1.pdf',
    'PCI — M.Pharm Revised Scheme and Syllabus',
    'https://www.pci.nic.in/pdf/10.pdf',
    'PCI — M.Pharm Course Regulations',
    'M.Pharm admission requires the relevant recognised pharmacy qualification and eligibility conditions specified by current PCI, university and institution rules for the selected specialisation.',
    'M.Pharm duration and semester structure follow the current Pharmacy Council of India postgraduate scheme and affiliating university curriculum. Verify the exact approved specialisation before admission.',
    'GPAT, university, state or institution selection routes where applicable under the current admission notice.',
    'M.Pharm standards and specialisation nomenclature are governed by the Pharmacy Council of India framework. Verify current approval for the exact institution and specialisation.'
  ),
  'ncte': pack(
    'National Council for Teacher Education (NCTE)',
    'https://web.ncte.gov.in/page/act-and-regulation',
    'NCTE — Act and Regulations',
    'https://ncte.gov.in/Website/OER/courses.aspx',
    'NCTE — Courses and Open Educational Resources',
    'Eligibility follows current NCTE programme norms together with affiliating university, board or institution requirements. The qualifying stage differs by teacher-education programme, so verify the exact current notice.',
    'Programme duration and school or practical components follow current NCTE norms for the specific teacher-education qualification. Verify the exact recognised programme and institution before applying.',
    'Government/public-university, state government or other competent public-authority entrance, merit and counselling routes where applicable under the current teacher-education admission notice.',
    'Teacher-education programmes require recognition under the National Council for Teacher Education framework. Verify the exact programme, institution and current recognition status.'
  ),
  'ncism-ug': pack(
    'National Commission for Indian System of Medicine (NCISM)',
    'https://ncismindia.org/under-ncism-act-2020.php',
    'NCISM — Regulations under NCISM Act 2020',
    'https://ncismindia.org/national%20examination%20regulations.pdf',
    'NCISM — National Examination Regulations',
    'Undergraduate Indian-system medicine admission follows current NCISM education regulations, qualifying-subject requirements and the national or competent-authority admission route applicable to the specific system.',
    'Course duration, professional phases and compulsory training follow the current NCISM undergraduate education regulation for the selected Indian system of medicine. Verify the active regulation and recognised institution.',
    'Use the current NCISM and competent-authority national entrance and counselling route for the selected programme; NEET applies to specified Indian-system undergraduate programmes under current regulations.',
    'The programme is regulated by the National Commission for Indian System of Medicine. Verify the exact system, college recognition and current education regulation.'
  ),
  'ncism-pg': pack(
    'National Commission for Indian System of Medicine (NCISM)',
    'https://www.ncismindia.org/NCISM(Minimum-Essential-Standards-Assessment-and-Rating-for-Postgraduate-Institutions-Minimum-Standards-for-Postgraduate-Education-in-Ayurveda)-Regulations-2024.pdf',
    'NCISM — Postgraduate Education in Ayurveda Regulations 2024',
    'https://www.ncismindia.org/guidelines.php',
    'NCISM — Guidelines and Regulations',
    'Admission to postgraduate Ayurveda specialties requires the recognised Ayurveda qualification, registration and other conditions in current NCISM regulations together with the applicable national or competent-authority selection process.',
    'Postgraduate Ayurveda training duration and specialty requirements follow current NCISM postgraduate education regulations. Verify the exact specialty and institution recognition for the active cycle.',
    'Use the current national or competent-authority Ayurveda postgraduate entrance and counselling process specified for the admission year.',
    'Postgraduate Ayurveda education and specialty nomenclature are governed by NCISM regulations. Verify the exact programme and recognised institution before admission.'
  ),
  'nch-bhms': pack(
    'National Commission for Homoeopathy (NCH)',
    'https://www.nch.org.in/cch-rules-and-regulations',
    'NCH — Rules and Regulations',
    'https://www.nch.org.in/upload/2ndScheduleupto2.7.2021.pdf',
    'NCH — Recognised Homoeopathy Qualifications',
    'BHMS admission follows current NCH undergraduate education rules, qualifying subject conditions and the national or competent-authority entrance and counselling framework applicable to the admission year.',
    'BHMS academic phases, clinical training and internship requirements follow current National Commission for Homoeopathy regulations. Verify the active batch regulation before admission.',
    'Use the current national medical or AYUSH entrance and competent-authority counselling route applicable to BHMS for the admission year.',
    'BHMS education is governed by the National Commission for Homoeopathy. Verify the exact institution and current recognition before accepting admission.'
  ),
  'nch-md': pack(
    'National Commission for Homoeopathy (NCH)',
    'https://nch.org.in/md-hom',
    'NCH — MD Homoeopathy Curriculum',
    'https://nch.org.in/upload/Gazetted-PG-regulation.pdf',
    'NCH — Postgraduate Degree Regulation',
    'MD Homoeopathy admission requires the recognised homoeopathy qualification, registration and other conditions prescribed by current NCH postgraduate regulation and competent admission authority.',
    'Postgraduate homoeopathy duration, specialty training and assessment follow current NCH postgraduate education regulation. Verify the exact specialty and recognised institution before applying.',
    'Use the current national or competent-authority postgraduate homoeopathy entrance and counselling route for the active admission cycle.',
    'MD Homoeopathy education is regulated by the National Commission for Homoeopathy. Verify the exact specialty, programme and institution recognition.'
  ),
  'vci-bvsc': pack(
    'Veterinary Council of India (VCI)',
    'https://vci.dahd.gov.in/sites/default/files/IVPR/MSVE-Gazette-2016.pdf',
    'VCI — Minimum Standards of Veterinary Education Regulations 2016',
    'https://www.vci.dahd.gov.in/archive-acts-rules',
    'VCI — Acts and Rules Archive',
    'BVSc and AH admission follows current veterinary education eligibility standards together with the national, state or competent-authority entrance and counselling route for the admission year.',
    'The professional curriculum, clinical training and internship requirements follow Veterinary Council of India minimum standards. Verify the exact current regulation and recognised college before admission.',
    'Use the current competent-authority veterinary entrance and counselling route, including national entrance requirements where applicable.',
    'Veterinary professional education is governed by Veterinary Council of India standards. Confirm recognition of the exact college and BVSc and AH programme.'
  ),
  'icar-vet-pg': pack(
    'Indian Council of Agricultural Research (ICAR)',
    'https://icar.gov.in/sites/default/files/Circulars/Accredited%20Agricultural%20Universities%20their%20Colleges%20and%20degree%20programmes%20%28SAUs%29-List%201-A%20-23.12.2025-3.pdf',
    'ICAR — Accredited Agricultural Universities, Colleges and Degree Programmes',
    'https://www.vci.dahd.gov.in/archive-acts-rules',
    'VCI — Acts and Rules Archive',
    'Postgraduate veterinary admission requires the relevant recognised veterinary qualification and eligibility conditions of the current university, ICAR and competent-authority admission framework.',
    'Programme duration, research work and specialty training follow the current accredited university curriculum and applicable veterinary or agricultural education requirements. Verify the exact programme before applying.',
    'ICAR, government/public-university or other competent public-authority postgraduate entrance and counselling routes where applicable under the current admission notice.',
    'Verify the programme against current ICAR accreditation information and the applicable Veterinary Council of India professional framework.'
  ),
  'ncahp': pack(
    'Ministry of Health and Family Welfare / NCAHP framework',
    'https://www.indiacode.nic.in/indiacode/handle/123456789/16824?view_type=browse',
    'India Code — National Commission for Allied and Healthcare Professions Act, 2021',
    'https://ncahp.abdm.gov.in/Curriculum',
    'NCAHP — Current profession-specific curricula, notices and corrigenda',
    'Eligibility varies by allied-health profession and awarding institution. Verify the current official programme curriculum, qualifying subjects and admission notice for the exact degree rather than assuming one national rule.',
    'Degree nomenclature and duration can vary across universities while national model curricula define profession and competency expectations. Verify the current institution curriculum and applicable allied-health regulation before applying.',
    'Government/public-university, state government or other competent public-authority merit and entrance routes where applicable to the exact allied-health programme.',
    'Check whether the exact qualification and profession fall within the NCAHP framework and which current curriculum, implementation notice and corrigenda apply. The national directory is not evidence that every similarly named degree has the same recognition, eligibility or clinical scope.'
  ),
  'icar-ug': pack(
    'Indian Council of Agricultural Research (ICAR)',
    'https://icar.gov.in/sites/default/files/2026-06/SIXTH%20DEANS%20COMMITTEE%20VOL%201%20FINAL%207-3-2026.pdf',
    'ICAR — Sixth Deans Committee, Volume I',
    'https://www.icar.gov.in/index.php/en/guidelines-circulars-notifications-education-division',
    'ICAR — Education Division Guidelines and Notifications',
    'Eligibility follows the current ICAR or university admission framework for the selected agricultural or allied degree, including qualifying subjects and any competent-authority entrance requirements.',
    'Programme duration and experiential learning components follow the current ICAR curriculum framework and awarding university regulations. Verify the exact accredited programme and current syllabus.',
    'ICAR, CUET, state, university or other competent-authority selection routes where applicable under the current admission notice.',
    'Agricultural higher education should be checked against current ICAR curriculum or accreditation information and the exact awarding university programme.'
  ),
  'aicte': pack(
    'All India Council for Technical Education (AICTE)',
    'https://aicte-qa.aicte-india.org/sites/default/files/APH%20Final.pdf',
    'AICTE — Approval Process Handbook 2024–2027',
    'https://aicte-qa.aicte-india.org/sites/default/files/ug-vol2.pdf',
    'AICTE — Model Curriculum for Undergraduate Engineering and Technology',
    'B.Tech admission eligibility follows current AICTE, affiliating university and competent-authority rules for the exact engineering branch. Required Class 12 subjects and lateral-entry conditions must be verified for the active cycle.',
    'The undergraduate engineering structure follows approved university and AICTE frameworks, but verify the exact duration, credits and lateral-entry rules for the target institution.',
    'JEE Main/JEE Advanced where applicable, together with relevant state-government or other public-authority engineering entrance, merit and counselling routes under current official admission rules.',
    'Technical programme approval and nomenclature should be verified under the AICTE framework together with the affiliating university and exact institution approval for the selected branch.'
  ),
  'nchmct': pack(
    'National Council for Hotel Management and Catering Technology (NCHMCT)',
    'https://nchm.gov.in/course',
    'NCHMCT — Courses',
    'https://nchm.gov.in/',
    'NCHMCT - Official programme and admissions directory',
    'Eligibility differs across NCHMCT degree, postgraduate, diploma and craftsmanship programmes. Use the current official course page and institute admission notice for the exact qualification.',
    'Programme duration and practical requirements vary by NCHMCT qualification. Verify the current course page, affiliated institute and academic schedule before applying.',
    'Use the current NCHMCT, NTA or other government/public competent-authority entrance or merit route specified for the exact programme and admission year.',
    'The course is part of the NCHMCT hospitality education framework. Verify the current programme, affiliated institute and admission notice directly from official sources.'
  ),
  'public-ug-general': pack(
    'University of Delhi and National Testing Agency (CUET-UG)',
    'https://admission.uod.ac.in/?UG-Admissions=',
    'University of Delhi — Undergraduate Admissions 2026',
    'https://cuet.nta.nic.in/',
    'NTA — Common University Entrance Test (UG) 2026',
    'Eligibility for general undergraduate programmes varies by government/public university and course. Check the exact Class 12 subject combination, language/domain requirements and minimum conditions in the current official university bulletin; where CUET-UG is used, take the subjects required by that university.',
    'Undergraduate programme duration and exit structure depend on the awarding public university and its current curriculum framework. Verify the exact programme structure, credits and award rules before applying.',
    'CUET (UG) where the target government/public university uses it, or the current merit/entrance route published by the relevant public institution or competent authority.',
    'These are university degrees rather than a single nationally licensed profession. Verify the exact programme, awarding public university, current admission bulletin and recognition status from official sources.'
  ),
  'public-pg-general': pack(
    'University of Delhi and National Testing Agency (CUET-PG)',
    'https://admission.uod.ac.in/',
    'University of Delhi — Admissions 2026',
    'https://exams.nta.nic.in/cuet-pg/',
    'NTA — Common University Entrance Test (PG)',
    'Postgraduate eligibility depends on the target public university and programme, including the required bachelor degree, subject background and any programme-specific conditions. Verify the current official postgraduate admission bulletin before applying.',
    'Postgraduate duration and credits depend on the awarding public university and active curriculum. Verify the exact programme structure and current academic regulations.',
    'CUET (PG) where the target government/public university uses it, or another current public-university/competent-authority admission route.',
    'Verify the exact postgraduate programme and awarding government/public university through current official admission and programme pages.'
  ),
  'aicte-management': pack(
    'All India Council for Technical Education (AICTE)',
    'https://aicte-qa.aicte-india.org/sites/default/files/APH%20Final.pdf',
    'AICTE — Approval Process Handbook 2024–2027',
    'https://iimcat.ac.in/',
    'Common Admission Test (CAT) — official IIM portal',
    'MBA/MMS eligibility follows current AICTE, university and institution rules. The AICTE Approval Process Handbook lists a bachelor degree of minimum three years with the applicable marks threshold for MBA/MMS; candidates must verify the active institution and admission notice.',
    'MBA/MMS is commonly a two-year postgraduate management route under the AICTE framework, while exact credits and academic structure depend on the awarding institution. Verify the current programme.',
    'CAT where applicable for participating public management institutions, together with state or other government/public-university management entrance, merit and counselling routes.',
    'Management programme approval, nomenclature and admission requirements should be verified for the exact government/public institution and awarding university under the current AICTE or applicable statutory framework.'
  ),
  'uceed-bdes': pack(
    'IIT Bombay UCEED and National Institute of Design',
    'https://www.uceed.iitb.ac.in/2026/',
    'UCEED 2026 — IIT Bombay',
    'https://admissions.nid.edu/',
    'NID Admissions 2026–27',
    'B.Des eligibility differs by public institution. UCEED 2026 permits Class XII candidates from any stream to appear for UCEED, while NID publishes its own B.Des eligibility and DAT rules. Verify the exact public institution and admission year before applying.',
    'B.Des programme structure and duration depend on the awarding public design institution. Verify the active curriculum, foundation/studio structure and degree rules on the institution website.',
    'UCEED for participating IIT/IIITDM B.Des programmes and NID DAT for National Institute of Design B.Des programmes, together with any other current government/public design admission route.',
    'B.Des is awarded by the relevant public institution. Verify the exact programme, campus, admission route and current degree/recognition information from the official institution.'
  ),
  'nift-design': pack(
    'National Institute of Fashion Technology (NIFT)',
    'https://nift.ac.in/admissions',
    'NIFT — Admissions and Prospectus 2026',
    'https://www.nift.ac.in/sites/default/files/inline-files/Admission-Prospectus-2026.pdf',
    'NIFT — Admission Prospectus 2026',
    'Eligibility depends on the NIFT programme. Check the 2026 prospectus for the exact qualifying examination, subject requirements and age/other conditions applicable to B.Des, B.F.Tech or postgraduate programmes.',
    'Programme duration and curriculum differ across NIFT design, fashion technology and postgraduate routes. Verify the exact programme structure and current prospectus before applying.',
    'NIFT Entrance Examination and the current NIFT seat-allocation/admission process for the relevant programme.',
    'NIFT is a statutory institute under the Ministry of Textiles. Verify programme availability, campus, eligibility and current admission rules through NIFT official sources.'
  ),
  'ceed-mdes': pack(
    'IIT Bombay CEED and National Institute of Design',
    'https://www.ceed.iitb.ac.in/',
    'CEED 2026 — IIT Bombay',
    'https://admissions.nid.edu/',
    'NID Admissions 2026–27',
    'M.Des eligibility depends on the target public design institution and prior qualification. CEED publishes examination eligibility, while each participating institute and NID publish programme-specific admission requirements.',
    'M.Des duration, studios, projects and specialisation structure depend on the awarding public design institution. Verify the exact current curriculum and admission notice.',
    'CEED for participating public M.Des programmes and NID DAT for National Institute of Design M.Des programmes, where applicable.',
    'Verify the exact public design institution, programme, admission route and current degree rules from official institutional sources.'
  )
};

const DEFINITIONS = [];

add('nmc-mbbs', [
  'Bachelor of Medicine and Bachelor of Surgery (MBBS)'
]);

add('nmc-pg', [
  'MD Aerospace Medicine','MD Anatomy','MD Anaesthesiology','MD Biochemistry','MD Biophysics','MD Community Medicine',
  'MD Dermatology, Venereology and Leprosy','MD Emergency Medicine','MD Family Medicine','MD Forensic Medicine and Toxicology',
  'MD General Medicine','MD Geriatrics','MD Health Administration','MD Hospital Administration','MD Immuno Haematology and Blood Transfusion',
  'MD Laboratory Medicine','MD Marine Medicine','MD Public Health (Epidemiology)','MD Microbiology','MD Nuclear Medicine','MD Paediatrics',
  'MD Palliative Medicine','MD Pathology','MD Pharmacology','MD Physical Medicine and Rehabilitation','MD Physiology','MD Psychiatry',
  'MD Radiation Oncology','MD Radio-diagnosis','MD Respiratory Medicine','MD Sports Medicine','MD Tropical Medicine',
  'MS General Surgery','MS Obstetrics and Gynaecology','MS Ophthalmology','MS Orthopaedics','MS Otorhinolaryngology','MS Traumatology and Surgery'
]);

add('dci-mds', [
  'MDS Prosthodontics and Crown & Bridge','MDS Periodontology','MDS Oral and Maxillofacial Surgery',
  'MDS Conservative Dentistry and Endodontics','MDS Orthodontics and Dentofacial Orthopedics','MDS Oral Pathology and Microbiology',
  'MDS Public Health Dentistry','MDS Pediatric and Preventive Dentistry','MDS Oral Medicine and Radiology'
]);

add('pci-dpharm', ['Diploma in Pharmacy (D.Pharm)']);
add('pci-pharmd', ['Doctor of Pharmacy (Pharm.D)']);
add('pci-mpharm', [
  'M.Pharm Pharmaceutics','M.Pharm Industrial Pharmacy','M.Pharm Pharmaceutical Technology','M.Pharm Pharmaceutical Chemistry',
  'M.Pharm Pharmaceutical Analysis','M.Pharm Pharmaceutical Quality Assurance','M.Pharm Regulatory Affairs',
  'M.Pharm Pharmaceutical Biotechnology','M.Pharm Pharmacy Practice','M.Pharm Pharmacology','M.Pharm Pharmacognosy',
  'M.Pharm Phytopharmacy and Phytomedicine'
]);

add('ncte', [
  'Diploma in Preschool Education (DPSE)','Diploma in Elementary Education (D.El.Ed.)','Bachelor of Elementary Education (B.El.Ed.)',
  'Master of Education (M.Ed.)','Diploma in Physical Education (D.P.Ed.)','Bachelor of Physical Education (B.P.Ed.)',
  'Master of Physical Education (M.P.Ed.)'
]);

add('ncism-ug', [
  'Bachelor of Ayurvedic Medicine and Surgery (BAMS)','Bachelor of Unani Medicine and Surgery (BUMS)',
  'Bachelor of Siddha Medicine and Surgery (BSMS)','Bachelor of Sowa-Rigpa Medicine and Surgery (BSRMS)'
]);

add('ncism-pg', [
  'MD Ayurveda — Samhita and Siddhanta','MD Ayurveda — Ayurveda Biology','MD Ayurveda — Rachana Sharira',
  'MD Ayurveda — Kriya Sharira','MD Ayurveda — Dravyaguna Vijnana','MD Ayurveda — Rasashastra and Bhaishajya Kalpana',
  'MD Ayurveda — Roganidana - Vikritivijnana','MD Ayurveda — Agada Tantra and Vidhi Vaidyaka',
  'MD Ayurveda — Swasthavritta and Yoga','MD Ayurveda — Kaumarabhritya','MD Ayurveda — Kayachikitsa',
  'MD Ayurveda — Panchakarma','MS Ayurveda — Stree Roga - Prasuti Tantra','MS Ayurveda — Shalya Tantra',
  'MS Ayurveda — Shalakya Tantra - Netra'
]);

add('nch-bhms', ['Bachelor of Homoeopathic Medicine and Surgery (BHMS)']);
add('nch-md', [
  'MD Homoeopathy — Homoeopathic Materia Medica','MD Homoeopathy — Organon of Medicine and Homoeopathic Philosophy',
  'MD Homoeopathy — Homoeopathic Repertory and Case Taking','MD Homoeopathy — Homoeopathic Pharmacy',
  'MD Homoeopathy — Practice of Medicine','MD Homoeopathy — Pediatrics','MD Homoeopathy — Psychiatry'
]);

add('vci-bvsc', ['Bachelor of Veterinary Science and Animal Husbandry (BVSc & AH)']);
add('icar-vet-pg', [
  'MVSc Veterinary Anatomy','MVSc Veterinary Physiology','MVSc Veterinary Biochemistry','MVSc Livestock Production and Management',
  'MVSc Poultry Science','MVSc Animal Genetics and Breeding','MVSc Animal Nutrition','MVSc Veterinary Microbiology',
  'MVSc Veterinary Parasitology','MVSc Veterinary Pathology','MVSc Veterinary Pharmacology and Toxicology',
  'MVSc Livestock Products Technology','MVSc Animal Reproduction, Gynecology and Obstetrics','MVSc Veterinary Medicine',
  'MVSc Veterinary Surgery and Radiology','PhD Veterinary Anatomy','PhD Veterinary Physiology','PhD Animal Nutrition','PhD Veterinary Medicine'
]);

add('ncahp', [
  'Bachelor of Optometry','Bachelor of Physiotherapy (BPT)','Bachelor of Occupational Therapy (BOT)',
  'B.Sc. Nutrition and Dietetics','B.Sc. Physician Assistant','B.Sc. Cardiac Care Technology',
  'B.Sc. Medical Laboratory Technology','B.Sc. Medical Radiology and Imaging Technology','B.Sc. Neuroscience Technology',
  'B.Sc. Health Information Management','B.Sc. Community Health','B.Sc. Radiotherapy Technology','B.Sc. Renal Dialysis Technology',
  'B.Sc. Operation Theatre and Anaesthesia Technology','B.Sc. Emergency and Trauma Care Technology'
]);

add('icar-ug', [
  'B.Sc. (Hons.) Agriculture','B.Sc. (Hons.) Horticulture','Bachelor of Fisheries Science (B.F.Sc.)',
  'B.Sc. (Hons.) Forestry','B.Sc. (Hons.) Community Science','B.Sc. Food Nutrition and Dietetics','B.Sc. Sericulture',
  'B.Tech Agricultural Engineering','B.Tech Dairy Technology','B.Tech Food Technology','B.Tech Biotechnology'
]);

add('aicte', [
  'BTech in Aeronautical Engineering','BTech in Agricultural Engineering','BTech in Artificial Intelligence and Data Science',
  'BTech in Artificial Intelligence and Machine Learning','BTech in Automobile Engineering','BTech in Biomedical Engineering',
  'BTech in Biotechnology','BTech in Chemical Engineering','BTech in Civil Engineering','BTech in Computer Engineering',
  'BTech in Computer Science and Engineering','BTech in Computer Science and Business Systems','BTech in Computer Science and Design',
  'BTech in Computer Science and Information Technology','BTech in Computer Science and Technology','BTech in Cyber Security',
  'BTech in Data Science','BTech in Electrical Engineering','BTech in Electrical and Electronics Engineering',
  'BTech in Electronics and Communication Engineering','BTech in Electronics and Computer Engineering','BTech in Electronics Engineering',
  'BTech in Food Technology','BTech in Industrial Engineering','BTech in Information Technology','BTech in Instrumentation Engineering',
  'BTech in Marine Engineering','BTech in Mechanical Engineering','BTech in Mechatronics Engineering','BTech in Metallurgical Engineering',
  'BTech in Mining Engineering','BTech in Petroleum Engineering','BTech in Production Engineering','BTech in Robotics and Automation',
  'BTech in Textile Engineering','BTech in Environmental Engineering','BTech in Construction Technology','BTech in Energy Engineering',
  'BTech in Printing Technology','BTech in Ceramic Engineering'
]);

add('nchmct', [
  'M.Sc. in Hospitality Administration','B.Sc. in Hospitality and Hotel Administration - Generic',
  'Post Graduate Diploma in Accommodation Operations & Management','Post Graduate Diploma in Dietetics & Hospital Food Service',
  'Diploma in Food Production','Diploma in Front Office Operation','Diploma in Food & Beverage Service',
  'Diploma in Housekeeping Operation','Diploma in Bakery & Confectionery',
  'Craftsmanship Certificate Course in Food Production & Patisserie',
  'Craftsmanship Certificate Course in Food & Beverage Service'
]);


add('public-ug-general', [
  'Bachelor of Business Administration (BBA)',
  'Bachelor of Management Studies (BMS)',
  'Bachelor of Commerce (B.Com)',
  'Bachelor of Commerce (Honours)',
  'Bachelor of Arts (Programme)',
  'B.A. (Hons.) English',
  'B.A. (Hons.) Psychology',
  'B.A. (Hons.) Political Science',
  'B.A. (Hons.) History',
  'B.A. (Hons.) Sociology',
  'B.A. (Hons.) Economics',
  'B.A. (Hons.) Geography'
]);

add('public-pg-general', [
  'Master of Commerce (M.Com)'
]);

add('aicte-management', [
  'Master of Business Administration (MBA/MMS)'
]);

add('uceed-bdes', [
  'Bachelor of Design (B.Des)'
]);

add('nift-design', [
  'B.Des Fashion Design',
  'B.Des Fashion Communication',
  'B.Des Textile Design',
  'B.Des Accessory Design',
  'B.Des Knitwear Design',
  'B.Des Leather Design',
  'B.Des Fashion Interiors',
  'Bachelor of Fashion Technology (B.F.Tech)',
  'Master of Fashion Management (M.F.M)',
  'Master of Fashion Technology (M.F.Tech)'
]);

add('ceed-mdes', [
  'Master of Design (M.Des)'
]);

if (DEFINITIONS.length !== 219) {
  throw new Error('Course coverage definition count must be exactly 219; found ' + DEFINITIONS.length + '.');
}

export function buildReviewedCourseExpansion() {
  const courses = DEFINITIONS.map(definition => applyCourseEvidenceReview(applyReviewedCourseSpecificity(applyExactNutritionBoundary(buildProfile(definition)))));
  const ids = new Set(courses.map(function(course) { return course.id; }));
  if (ids.size !== courses.length) throw new Error('Course coverage expansion contains duplicate ids.');
  return courses;
}

function applyExactNutritionBoundary(course) {
  if (course.id !== 'b-sc-food-nutrition-and-dietetics') return course;
  // This exact non-honours award is not established by the agricultural pack.
  // Keep the incomplete public-provider review and its evidence gaps intact.
  const sources = [
    { name: 'Mangalore University: B.Sc. Food Nutrition and Dietetics syllabus, semesters I-IV, 2024-25', url: 'https://www.mangaloreuniversity.ac.in/upload/2025/ACC/UG/science/BScFND-syllabus-I-IV.pdf', sourceType: 'official-pdf', claims: ['exact non-honours title and semesters I-IV curriculum only'], scope: 'University curriculum evidence; not proof of a public teaching campus, full-award duration or clinical practice entitlement.' },
    { name: 'Shree Devi College: exact-title private-provider example', url: 'https://hm.sdc.ac.in/courses/b-sc-food-nutrition-and-dietetics/', sourceType: 'official-page', claims: ['named private-provider PCB entry and three-year/six-semester example only'], scope: 'A private affiliate of Mangalore University; not a public-campus example or a national eligibility/duration rule.' }
  ];
  return {
    ...course,
    overview: 'B.Sc. Food Nutrition and Dietetics is a source-backed Indian course guide anchored to Mangalore University\'s exact-title syllabus for semesters I-IV. That document describes nutrition, food science and related scientific learning. A university syllabus does not establish a public teaching campus. This framework guide retains its unresolved public-provider, admission, full-curriculum and professional-scope gaps; the related honours awards are distinct qualifications.',
    eligibility: 'The checked Shree Devi private-college example specifies PCB pre-university entry for its exact-title course. That is one private provider\'s requirement, not a public-university campus rule or national admission standard. Ask the intended teaching institution for its own cohort-specific accepted subjects, marks, selection route and award wording; the exact public-provider admission evidence remains an explicit research gap.',
    duration: 'The named Shree Devi private-provider example describes three years and six semesters. Mangalore University\'s inspected syllabus covers semesters I-IV and does not establish the full-award duration of an exact public-campus offering. The separately reviewed four-year honours programmes must not supply this non-honours record\'s duration.',
    regulation: 'The checked syllabus establishes an academic title and limited curriculum scope. It does not establish agricultural accreditation, a public teaching provider, professional registration or clinical-practice entitlement. Confirm the exact qualification, cohort and applicable professional authority separately; affiliation alone does not establish public ownership.',
    entranceExams: ['Obtain the intended institution\'s own admission notice for this exact non-honours award. No national agricultural entrance route is inferred from the related honours programmes.'],
    collegesOffering: ['Mangalore University publishes an exact-title syllabus; this is curriculum evidence rather than proof of an on-campus public offering.', 'Shree Devi is a documented private teaching example. The exact public teaching provider remains an evidence gap, and the separate MPUAT/TNAU honours programmes are not substituted.'],
    faqs: course.faqs.map((faq, index) => index === 0
      ? { ...faq, answer: 'Mangalore University publishes this exact non-honours title and a semesters I-IV syllabus. The guide remains at framework depth because an exact public teaching provider and its complete admission and curriculum evidence are still unresolved.' }
      : index === 11 ? { ...faq, answer: 'Read the linked Mangalore University syllabus for its exact title and limited curriculum scope. The Shree Devi page describes a private-provider example. Obtain the intended campus\'s own current admission and full curriculum documents; related honours programmes do not establish this award\'s rules.' } : faq),
    sources,
    primarySources: sources.map(source => source.url)
  };
}

function buildProfile(definition) {
  const sourcePack = PACKS[definition.group];
  if (!sourcePack) throw new Error('Missing source pack for ' + definition.group);
  const title = definition.title;
  const focus = focusOf(title);
  const id = slugify(title);

  return {
    id: id,
    slug: id,
    name: title,
    normalizedKey: normalize(title),
    aliases: aliasesFor(title),
    schemaVersion: 2,
    reviewStatus: 'approved',
    indexable: true,
    profileComplete: true,
    overview: title + ' is a source-backed Indian course guide anchored to the ' + sourcePack.authority + ' framework. The programme develops knowledge and applied capability in ' + focus + '; the exact curriculum, institution approval and admission route should be verified against current official sources for the intended college or university.',
    eligibility: sourcePack.eligibility,
    duration: sourcePack.duration,
    subjects: [
      focus + ' foundations and core concepts',
      focus + ' applied methods, practical or professional work',
      'Research, evidence, ethics and professional communication relevant to the field',
      'Institution-specific electives, projects, clinical, laboratory, studio or field components where applicable'
    ],
    admissionProcess: [
      'Confirm that the exact ' + title + ' qualification and institution are recognised or approved under the applicable current framework.',
      'Check the current official eligibility notice, qualifying-subject requirements and document rules.',
      'Complete the applicable government/public entrance, merit or counselling route for the active cycle.',
      'Before accepting admission, verify the exact curriculum, campus, approval status and current official student information.'
    ],
    entranceExams: [sourcePack.entrance],
    collegesOffering: [
      'Start with the current ' + sourcePack.authority + ' or competent-authority source, then confirm that ' + title + " is shown on the institution's own official programme page.",
      'Do not infer approval of this exact qualification from a similarly named programme, another campus or a different specialisation.'
    ],
    careerOptions: [
      'Entry-level or professional roles connected with ' + focus + ', subject to any registration, licensing or supervised-practice requirements.',
      'Specialist, research, academic, technical, clinical, public-service or industry pathways related to ' + focus + ' after the appropriate experience or further qualification.',
      'Further study and interdisciplinary progression where the target role requires advanced or additional recognised training.'
    ],
    futureScope: title + ' will continue to be shaped by evolving professional standards, digital tools, evidence-based practice and changing sector needs. Technology can improve analysis, documentation and workflow, while domain judgement, ethical responsibility and verified professional competence remain important in ' + focus + '.',
    fitGuidance: fitGuidanceFor(definition.group, title, focus),
    alternatives: alternativesFor(definition.group, title, focus),
    regulation: sourcePack.regulation,
    faqs: buildFaqs(title, focus, sourcePack, definition.group),
    sources: sourcePack.sources.map(function(source) {
      return { name: source.name, url: source.url, sourceType: source.sourceType, claims: source.claims.slice() };
    }),
    primarySources: sourcePack.sources.map(function(source) { return source.url; }),
    lastVerifiedAt: LAST_VERIFIED_AT,
    nextReviewAt: NEXT_REVIEW_AT
  };
}

function buildFaqs(title, focus, sourcePack, group) {
  const fit = fitGuidanceFor(group, title, focus);
  const alternatives = alternativesFor(group, title, focus);
  const alternativeText = alternatives.length
    ? 'Compare ' + alternatives.join(', ') + '. The right alternative depends on which part of ' + title + ' originally interested you.'
    : 'Compare adjacent courses that use the same interests in a different learning or career environment, and verify eligibility before changing direction.';

  return [
    q('What is ' + title + '?', title + ' is a recognised course route associated with ' + focus + '. Scholyn uses the current ' + sourcePack.authority + ' framework and the exact institution programme page as the decision sources for structure and recognition.'),
    q('How do I know if ' + title + ' is right for me?', fit),
    q('Who can apply for ' + title + '?', 'Eligibility for ' + title + ' depends on the current regulatory and admission rules for this qualification. Confirm the required prior qualification, subjects, registration or other conditions from the official notice.'),
    q('How long is ' + title + '?', 'The applicable duration for ' + title + ' is determined by the current regulatory or approved university curriculum. Verify the active batch structure, practical training and any internship or residency requirement before joining.'),
    q('What do students study in ' + title + '?', 'Study in ' + title + ' centres on ' + focus + ', supported by theory, applied or practical work, evidence, ethics and institution-specific projects or training. Check the exact semester-wise syllabus in the official curriculum.'),
    q('Is a government or public entrance route required for ' + title + '?', 'The selection route for ' + title + ' depends on the programme and admission year. Use the current government/public admission authority notice to confirm whether entrance testing, merit, counselling or another public route applies.'),
    q('What practical training is part of ' + title + '?', 'Practical exposure in ' + title + ' can include laboratory, clinical, field, studio, workshop, project, internship or supervised professional components depending on the discipline. Use the current official curriculum for the exact requirement.'),
    q('What careers can follow ' + title + '?', title + ' can support roles connected with ' + focus + ', but the exact career route depends on specialisation, experience and any registration or further qualification required by the profession or employer.'),
    q('What if I like the field but not this exact course?', alternativeText),
    q('Can ' + title + ' lead to higher study?', 'Yes. ' + title + ' may support advanced study, research or specialist education where the qualification is an accepted entry route. Check the eligibility of the specific postgraduate or professional programme planned next.'),
    q('How should I compare government/public institutions for ' + title + '?', 'Compare the current approval or recognition, curriculum depth, practical exposure, faculty and facilities, admission route, location and progression options using official sources for each government/public institution under consideration.'),
    q('Which official sources should I check for ' + title + '?', 'Start with the ' + sourcePack.authority + " sources linked on this guide and then check the exact institution's current programme and admission pages. Re-verify changing requirements for the academic cycle in which you plan to apply.")
  ];
}

function fitGuidanceFor(group, title, focus) {
  if (group === 'public-ug-general') {
    if (/business administration|management studies/i.test(title)) return 'Consider ' + title + ' if you enjoy business decisions, teams, markets, operations and solving practical organisational problems. Compare the actual curriculum because management degrees can differ substantially in quantitative, finance, marketing and entrepreneurship content.';
    if (/commerce/i.test(title)) return 'Consider ' + title + ' if accounting, finance, taxation, business, economics or commercial decision-making interests you. Check the Mathematics/Accountancy requirements of each public university instead of assuming every B.Com route has the same eligibility.';
    return 'Consider ' + title + ' if you enjoy reading, writing, evidence, interpretation and sustained study of people, society, ideas or a specific humanities/social-science subject. Choose the subject because you want to study it deeply, not because Humanities is treated as a default option.';
  }
  if (group === 'public-pg-general') return 'Consider ' + title + ' if you want deeper academic or professional study in commerce after an eligible bachelor degree. Compare specialisations, research/quantitative content and the exact public-university eligibility before applying.';
  if (group === 'aicte-management') return 'Consider ' + title + ' if you want postgraduate training in management, strategy, finance, marketing, operations, analytics or organisational leadership and are ready for case work, quantitative analysis, presentations and team projects.';
  if (group === 'uceed-bdes' || group === 'nift-design' || group === 'ceed-mdes') return 'Consider ' + title + ' if you enjoy observing users, generating ideas, making and testing things, visual or material exploration and improving work through critique. Design is project- and studio-heavy; drawing can help in some areas, but curiosity, process and problem-solving matter more than choosing the field only because you are “creative”.';
  if (group === 'aicte') return 'Consider ' + title + ' if you enjoy technical problem-solving and are willing to work with Mathematics, science, computing, design or branch-specific practical work. Do not choose it only because Engineering is popular; compare the actual subjects and the problems this branch solves.';
  if (group === 'nmc-mbbs' || group === 'nmc-pg') return 'Consider ' + title + ' if you are genuinely interested in healthcare, Biology and evidence-based clinical learning and are prepared for a demanding professional training pathway. The work carries responsibility, so choose it for the day-to-day field rather than prestige alone.';
  if (group === 'dci-mds') return 'Consider ' + title + ' if you are interested in oral health, precise clinical work and patient care and are comfortable combining scientific study with fine hands-on skills and professional training.';
  if (group.startsWith('pci-')) return 'Consider ' + title + ' if medicines, Chemistry, Biology, formulation, quality, regulation or patient-facing pharmacy work interest you. It fits students who are curious about how medicines are developed, tested, supplied or used.';
  if (group === 'ncahp') return 'Consider ' + title + ' if you want practical healthcare work and are comfortable learning through clinical, laboratory or patient-facing training. Compare the actual daily role of this profession with other allied-health options before deciding.';
  if (group === 'vci-bvsc' || group === 'icar-vet-pg') return 'Consider ' + title + ' if you are interested in animal health or animal science and are comfortable with Biology, practical work and field or clinical environments. Liking animals alone is not enough; compare the actual professional work.';
  if (group === 'icar-ug') return 'Consider ' + title + ' if you are interested in food systems, plants, animals, natural resources, environment, production or applied biological science. Many of these programmes involve field, laboratory or industry work, not only classroom study.';
  if (group === 'ncte') return 'Consider ' + title + ' if you enjoy explaining ideas, working with learners and helping people develop over time. Communication, patience and repeated practice matter more than choosing teacher education only because it seems like a safe qualification.';
  if (group === 'nchmct') return 'Consider ' + title + ' if you enjoy service, people, operations, food or fast-moving practical environments. Hospitality rewards communication and discipline, so compare the actual operational work rather than choosing it for the lifestyle image.';
  if (group === 'ncism-ug' || group === 'ncism-pg' || group === 'nch-bhms' || group === 'nch-md') return 'Consider ' + title + ' if you specifically want to study this healthcare system and are comfortable with its professional curriculum, clinical responsibilities and regulatory pathway. Do not treat it as a generic substitute for a different medical degree.';
  return 'Consider ' + title + ' when the subjects, learning style and career environment connected with ' + focus + ' match what you enjoy doing repeatedly. Do not choose it only because the title is popular or someone else recommended it.';
}

function alternativesFor(group, title, focus) {
  if (group === 'public-ug-general') {
    if (/business administration|management studies/i.test(title)) return ['B.Com for a stronger commerce/accounting route', 'Economics for a more analytical social-science route', 'Integrated management programmes where a public institution offers them'];
    if (/commerce/i.test(title)) return ['BBA/BMS for a broader management route', 'Economics', 'Professional accountancy pathways alongside or after an eligible degree'];
    return ['Another B.A. honours subject that better matches your interests', 'A multidisciplinary B.A. programme', 'Law, design, management or communication routes where your interests are more applied'];
  }
  if (group === 'public-pg-general') return ['MBA/MMS for a management-focused postgraduate route', 'Economics or finance-related postgraduate study where eligible', 'Professional accountancy or analytics pathways'];
  if (group === 'aicte-management') return ['M.Com or Economics for a more academic commerce route', 'Public-policy or development programmes where eligible', 'Work experience before postgraduate management study if you are not ready to specialise'];
  if (group === 'uceed-bdes' || group === 'nift-design' || group === 'ceed-mdes') return ['Another design specialisation with a different studio focus', 'Architecture where technical spatial design is the stronger interest', 'Fine arts for a more art-practice-led route', 'Computing or engineering for students more interested in technical systems than design practice'];
  if (group === 'aicte') return ['BCA or B.Sc Computer Science for non-Engineering computing routes where eligibility fits', 'Design for product, interface or creative problem-solving interests', 'Science or business-technology routes depending on what attracted you to Engineering'];
  if (group === 'nmc-mbbs' || group === 'nmc-pg') return ['Nursing or allied-health programmes', 'Pharmacy', 'Life Sciences', 'Public Health'];
  if (group === 'dci-mds') return ['Medicine where eligibility and interest fit', 'Allied Health', 'Pharmacy', 'Life Sciences'];
  if (group.startsWith('pci-')) return ['Allied Health for patient-facing work', 'Chemistry or Life Sciences for laboratory interests', 'Biotechnology', 'Another recognised Pharmacy qualification at the appropriate level'];
  if (group === 'ncahp') return ['Another allied-health profession with a different day-to-day role', 'Nursing', 'Pharmacy', 'Life Sciences or Public Health'];
  if (group === 'vci-bvsc' || group === 'icar-vet-pg') return ['Agriculture or animal-science routes', 'Fisheries or Forestry', 'Life Sciences', 'Environmental or food-system pathways'];
  if (group === 'icar-ug') return ['Agriculture or Horticulture for crop and plant systems', 'Food or Dairy Technology for processing and industry', 'Forestry or environmental pathways', 'Life Sciences'];
  if (group === 'ncte') return ['A subject-specialist degree', 'Psychology or counselling-related study where eligible', 'Communication or educational-content pathways', 'Another recognised teacher-education route for a different learner stage'];
  if (group === 'nchmct') return ['Tourism and travel pathways', 'Business or management programmes', 'Event-management pathways', 'Culinary, bakery or food-production specialisations'];
  if (group === 'ncism-ug' || group === 'ncism-pg' || group === 'nch-bhms' || group === 'nch-md') return ['Other healthcare routes where eligibility fits', 'Allied Health', 'Pharmacy', 'Life Sciences'];
  return ['Adjacent courses connected with ' + focus, 'A broader degree in the same study area', 'An interdisciplinary route using the same interests'];
}

function q(question, answer) {
  return { question: question, answer: answer };
}

function pack(authority, url1, name1, url2, name2, eligibility, duration, entrance, regulation) {
  return {
    authority: authority,
    eligibility: eligibility,
    duration: duration,
    entrance: entrance,
    regulation: regulation,
    sources: [
      { name: name1, url: url1, sourceType: url1.toLowerCase().includes('.pdf') ? 'official-pdf' : 'regulator', claims: ['programme framework and recognition', 'eligibility, curriculum or regulatory requirements'] },
      { name: name2, url: url2, sourceType: url2.toLowerCase().includes('.pdf') ? 'official-pdf' : 'official-page', claims: ['current official programme guidance', 'curriculum, nomenclature or education standards'] }
    ]
  };
}

function add(group, titles) {
  titles.forEach(function(title) { DEFINITIONS.push({ group: group, title: title }); });
}

export function focusOf(title) {
  const value = title
    .replace(/^(MD Ayurveda —|MS Ayurveda —|MD Homoeopathy —|MDS|MD|MS|M\.Pharm|MVSc|PhD|BTech in)(?:\s+|$)/i, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[—–]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return value || 'the selected discipline';
}

function aliasesFor(title) {
  const values = new Set();
  values.add(title.replace(/\bBTech\b/g, 'B.Tech'));
  values.add(title.replace(/\bB\.Sc\.\b/g, 'BSc'));
  values.add(title.replace(/\bM\.Sc\.\b/g, 'MSc'));
  values.add(title.replace(/\bM\.Pharm\b/g, 'MPharm'));
  values.add(title.replace(/\bPhD\b/g, 'Ph.D.'));
  values.add(title.replace(/ & /g, ' and '));
  return Array.from(values).filter(function(value) { return value && value !== title; }).sort();
}

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value) {
  return normalize(value).replace(/\s+/g, '-');
}
