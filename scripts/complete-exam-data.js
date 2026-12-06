const fs = require("fs");
const path = require("path");

const dataDir = path.join(__dirname, "..", "data");

const readJSON = (fileName) => {
    const filePath = path.join(dataDir, fileName);
    const text = fs.readFileSync(filePath, "utf8").trim();
    return text ? JSON.parse(text) : {};
};

const writeJSON = (fileName, data) => {
    fs.writeFileSync(
        path.join(dataDir, fileName),
        `${JSON.stringify(data, null, 2)}\n`,
        "utf8"
    );
};

const slugify = (value) => value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const domainLabels = {
    engineering: "Engineering",
    medicine: "Medicine & Healthcare",
    design: "Design",
    law: "Law",
    management: "Management",
    finance: "Commerce & Finance",
    "commerce-finance": "Commerce & Finance",
    psychology: "Psychology",
    "ai-data-science": "AI & Data Science",
    "media-communication": "Media & Communication",
    architecture: "Architecture",
    education: "Education",
    sports: "Sports",
    "agriculture-environment": "Agriculture & Environment",
    "humanities-social-sciences": "Humanities & Social Sciences",
    "hospitality-tourism": "Hospitality & Tourism",
    "pure-sciences-research": "Pure Sciences & Research",
    "performing-arts": "Performing Arts",
    "defence-public-services": "Defence & Public Services",
    "vocational-skills": "Vocational & Skilled Careers",
    "computer-applications-it": "Computer Applications & IT",
    "cybersecurity-ethical-hacking": "Cybersecurity & Ethical Hacking"
};

const templates = {
    engineering: {
        overview: "Engineering entrance pathway used for admission into technology, engineering and applied science programs.",
        eligibility: "Usually Class 12 with Physics, Chemistry and Mathematics. Exact criteria vary by exam and institution.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Physics", "Chemistry", "Mathematics", "Aptitude", "Problem Solving"],
        pattern: "Objective questions, aptitude-based sections or institute-specific format depending on the exam.",
        acceptedBy: ["Engineering colleges", "Technology institutes", "Private universities", "Participating state and national institutions"],
        admissionOptions: ["B.Tech / B.E. programs", "Integrated engineering programs", "Architecture or planning pathways where applicable", "Engineering institute counselling based on rank"]
    },
    medicine: {
        overview: "Medical and healthcare entrance pathway used for admission into clinical, dental, allied health or postgraduate medical programs.",
        eligibility: "Usually Class 12 with Physics, Chemistry and Biology for undergraduate healthcare courses. PG exams require a relevant medical degree.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Biology", "Chemistry", "Physics", "Clinical Knowledge", "Aptitude"],
        pattern: "Objective questions based on science, medical knowledge or institute-specific requirements.",
        acceptedBy: ["Medical colleges", "Dental colleges", "Allied healthcare institutes", "Participating universities"],
        admissionOptions: ["MBBS / BDS where applicable", "Nursing or allied health programs where applicable", "MD / MS / MDS for postgraduate exams", "Counselling or recruitment routes notified by the official body"]
    },
    design: {
        overview: "Design entrance pathway used for admission into design, fashion, communication, product and creative programs.",
        eligibility: "Usually Class 12 in any stream for undergraduate programs. Portfolio or creative aptitude may be required.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Design Aptitude", "Drawing", "Visualization", "Creativity", "General Awareness"],
        pattern: "Creative aptitude tests, drawing tasks, portfolio review or studio tests depending on the institute.",
        acceptedBy: ["Design institutes", "Fashion institutes", "Creative universities", "Participating private colleges"],
        admissionOptions: ["B.Des programs", "M.Des programs", "Fashion/design/communication programs", "Portfolio or studio-test based admission where applicable"]
    },
    law: {
        overview: "Law entrance pathway used for admission into integrated law degrees, LL.B. programs and legal education institutions.",
        eligibility: "Class 12 for integrated law programs or graduation for 3-year LL.B. programs, depending on the exam.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Legal Reasoning", "English", "Logical Reasoning", "Current Affairs", "Quantitative Aptitude"],
        pattern: "Objective questions testing legal aptitude, reasoning, language and general awareness.",
        acceptedBy: ["National Law Universities", "Law schools", "Private universities", "State law colleges"],
        admissionOptions: ["5-year integrated law programs", "LL.B. programs where applicable", "LL.M. programs where applicable", "Law university counselling based on rank"]
    },
    management: {
        overview: "Management entrance pathway used for admission into BBA, integrated management, MBA and PGDM programs.",
        eligibility: "Class 12 for undergraduate management programs; graduation for MBA/PGDM exams.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Quantitative Aptitude", "Verbal Ability", "Logical Reasoning", "Data Interpretation", "Business Awareness"],
        pattern: "Computer-based objective tests with aptitude, reasoning, language and data interpretation sections.",
        acceptedBy: ["Business schools", "IIMs", "Private universities", "Management institutes"],
        admissionOptions: ["MBA / PGDM programs", "BBA or integrated management programs where applicable", "Business analytics or management-specialization programs", "Institute selection through test score, interview and profile"]
    },
    finance: {
        overview: "Commerce, finance or professional certification pathway used for accounting, banking, markets and advisory careers.",
        eligibility: "Class 12, graduation or professional-course eligibility depending on the exam or certification.",
        level: "Foundation / intermediate / professional depending on the credential",
        subjects: ["Accounting", "Business Law", "Economics", "Finance", "Quantitative Aptitude"],
        pattern: "Professional papers, objective tests or certification modules depending on the body conducting the exam.",
        acceptedBy: ["Professional bodies", "Banks", "Financial institutions", "Accounting firms", "Corporate finance teams"],
        admissionOptions: ["Professional certification route", "Accounting, finance or banking careers", "Intermediate/professional levels after foundation where applicable", "Recruitment or licensing pathways where applicable"]
    },
    general: {
        overview: "General entrance pathway used by universities or institutes for admission into one or more academic programs.",
        eligibility: "Eligibility varies by course, level and institution. Students should check the official notification before applying.",
        level: "Undergraduate / postgraduate / certification depending on the exam",
        subjects: ["Aptitude", "Subject Knowledge", "Language", "Reasoning", "General Awareness"],
        pattern: "Exam pattern varies by the conducting body and selected course.",
        acceptedBy: ["Participating universities", "Private institutes", "Government institutions", "Professional programs"],
        admissionOptions: ["Undergraduate programs in participating universities", "Postgraduate programs where applicable", "Course-specific university admission", "Institute counselling or merit-list based admission"]
    },
    education: {
        overview: "Education entrance or eligibility pathway used for teaching, teacher training, research and academic careers.",
        eligibility: "Eligibility depends on teaching level and program. Graduation, teacher training or postgraduate study may be required.",
        level: "Eligibility / undergraduate / postgraduate depending on the exam",
        subjects: ["Teaching Aptitude", "Child Development", "Subject Knowledge", "Pedagogy", "Reasoning"],
        pattern: "Objective or subject-based assessment depending on the teaching level and conducting body.",
        acceptedBy: ["Schools", "Teacher education colleges", "Universities", "Research institutions"],
        admissionOptions: ["Teacher eligibility route", "B.Ed / teacher training pathways where applicable", "Research eligibility or JRF where applicable", "School teaching recruitment eligibility"]
    },
    sports: {
        overview: "Sports entrance, trial or physical test pathway used for sports science, physical education, coaching and athlete development careers.",
        eligibility: "Eligibility may include Class 12, fitness standards, sports achievements or practical trials depending on the program.",
        level: "Undergraduate / certification / trials depending on the pathway",
        subjects: ["Physical Fitness", "Sports Knowledge", "Practical Skill", "Aptitude", "Interview"],
        pattern: "Physical tests, trials, practical assessment, written tests or interviews depending on the institution.",
        acceptedBy: ["Sports institutes", "Physical education colleges", "Sports academies", "Universities"],
        admissionOptions: ["Physical education programs", "Sports science or coaching programs", "Sports quota/trials where applicable", "Academy or university selection pathways"]
    },
    media: {
        overview: "Media and communication entrance pathway used for journalism, film, public relations and digital media programs.",
        eligibility: "Usually Class 12 for undergraduate programs and graduation for postgraduate media programs.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Media Awareness", "Writing", "Language", "General Knowledge", "Creativity"],
        pattern: "Aptitude test, writing task, interview, portfolio or institute-specific assessment.",
        acceptedBy: ["Media institutes", "Film schools", "Communication schools", "Participating universities"],
        admissionOptions: ["Journalism and mass communication programs", "Film/TV/radio/media diploma programs", "Advertising, PR or digital media pathways", "Institute interview or portfolio selection where applicable"]
    },
    "agriculture-environment": {
        overview: "Agriculture and environment entrance pathway used for admission into agricultural science, food, sustainability and allied programs.",
        eligibility: "Usually Class 12 with relevant science or agriculture subjects. Exact eligibility depends on the state, university and program.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Biology", "Agriculture", "Chemistry", "Physics", "Mathematics", "General aptitude"],
        pattern: "State, university or national tests generally assess science/agriculture knowledge and aptitude. Counselling rules vary by authority.",
        acceptedBy: ["Agricultural universities", "State agriculture colleges", "Food technology institutes", "Environmental science programs"],
        admissionOptions: ["B.Sc Agriculture", "B.Tech Food Technology", "Horticulture, forestry, fisheries and dairy programs", "Agribusiness and sustainability programs"]
    },
    "humanities-social-sciences": {
        overview: "Humanities, civil services and social-science selection pathway used for public administration, policy, history, sociology and allied careers.",
        eligibility: "Eligibility varies by exam. Class 12 is used for undergraduate admission routes, while civil/public-service exams usually require graduation.",
        level: "Undergraduate / recruitment / postgraduate depending on the route",
        subjects: ["General Studies", "Current Affairs", "Indian Polity", "History", "Geography", "Economy", "Reasoning"],
        pattern: "May include prelims, mains, interview, written aptitude tests or university admission stages depending on the route.",
        acceptedBy: ["Central services", "State services", "Public policy programs", "Humanities and social-science departments"],
        admissionOptions: ["Civil service and public administration routes", "Policy and governance programs", "B.A. / M.A. humanities and social-science courses", "Research and development-sector pathways"]
    },
    "hospitality-tourism": {
        overview: "Hospitality and tourism entrance pathway used for hotel management, culinary arts, travel and guest-experience programs.",
        eligibility: "Usually Class 12 or equivalent for undergraduate hospitality programs, with English or other subject rules as notified.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Numerical ability", "Reasoning", "English language", "General knowledge", "Service aptitude"],
        pattern: "Objective aptitude test, counselling and institute allotment depending on the official admission cycle.",
        acceptedBy: ["Hotel management institutes", "Hospitality universities", "Culinary programs", "Tourism and service-management institutes"],
        admissionOptions: ["B.Sc Hospitality and Hotel Administration", "BBA or diploma hospitality programs", "Culinary arts pathways", "Travel, tourism and event-management programs"]
    },
    "pure-sciences-research": {
        overview: "Pure science and research entrance pathway used for BS-MS, integrated MSc, research-oriented science and national institute programs.",
        eligibility: "Usually Class 12 with science subjects. Exact subject, marks, age and attempt rules are notified by the exam authority.",
        level: "Undergraduate / integrated science",
        subjects: ["Physics", "Chemistry", "Mathematics", "Biology", "Scientific reasoning"],
        pattern: "Computer-based or objective science test covering multiple science subjects, followed by counselling or merit-based seat allotment.",
        acceptedBy: ["IISERs", "NISER", "CEBS", "Science universities", "Research-oriented institutes"],
        admissionOptions: ["BS-MS dual degree", "Integrated MSc programs", "Research-linked undergraduate science programs", "Biology, chemistry, physics and mathematics pathways"]
    },
    "performing-arts": {
        overview: "Performing arts admission pathway using auditions, portfolio review, practical performance and institute-specific admission processes.",
        eligibility: "Eligibility varies by institution and course. Class 12 may be enough for undergraduate programs; advanced programs may need prior training or graduation.",
        level: "Undergraduate / diploma / postgraduate depending on the institution",
        subjects: ["Practical performance", "Voice or movement", "Theatre/music/dance knowledge", "Interview", "Portfolio or repertoire"],
        pattern: "Audition, practical test, workshop, interview, written awareness test or portfolio review depending on the institute.",
        acceptedBy: ["Drama schools", "Music and dance institutions", "Performing arts universities", "Film and theatre programs"],
        admissionOptions: ["Acting and theatre programs", "Dance and choreography programs", "Music performance programs", "Stagecraft, direction and production programs"]
    },
    "defence-public-services": {
        overview: "Defence and public-service examination route used for armed forces, civil services, central government and state government careers.",
        eligibility: "Eligibility depends on the exam and entry level. Defence entries may require Class 12 or graduation, age limits and medical fitness; public-service exams usually require graduation.",
        level: "Class 12 / graduate recruitment depending on the exam",
        subjects: ["General Ability", "Mathematics", "English", "General Studies", "Current Affairs", "Reasoning"],
        pattern: "Usually includes written examination and further selection such as SSB, interview, physical/medical tests, mains or document verification.",
        acceptedBy: ["Indian Armed Forces", "UPSC services", "Staff Selection Commission posts", "State government services", "Public-sector recruitment bodies"],
        admissionOptions: ["Officer entry routes", "Civil services and allied services", "Central government recruitment", "State administrative and police services", "Defence academies and training institutions"]
    },
    "vocational-skills": {
        overview: "Vocational and skill-development route used for diploma, ITI, B.Voc, NSQF-aligned qualifications and job-ready technical training.",
        eligibility: "Eligibility commonly starts after Class 10 or Class 12 depending on the trade, diploma or degree. State and institute rules vary.",
        level: "Certificate / diploma / undergraduate skill degree",
        subjects: ["Trade theory", "Practical skill", "Applied mathematics", "Employability skills", "Safety and workshop practice"],
        pattern: "Admission may be merit-based, entrance-based or counselling-based. Certification may include practical assessment and theory examination.",
        acceptedBy: ["ITIs", "Polytechnics", "Skill universities", "B.Voc colleges", "NSQF-aligned training providers"],
        admissionOptions: ["ITI trades", "Diploma engineering and applied technical programs", "B.Voc programs", "Apprenticeships", "NSQF-aligned certificate pathways"]
    },
    "computer-applications-it": {
        overview: "Computer applications and IT entrance pathway used for BCA, MCA, software, cloud, networking and application-development programs.",
        eligibility: "Class 12 is usually required for BCA routes; MCA national/state routes usually require a relevant bachelor's degree with mathematics criteria.",
        level: "Undergraduate / postgraduate depending on the exam",
        subjects: ["Mathematics", "Computer awareness", "Logical reasoning", "Analytical ability", "English"],
        pattern: "Objective computer-based or state/institute admission test followed by counselling or merit-list process.",
        acceptedBy: ["NITs", "IIITs", "Computer application departments", "IT universities", "Private and state colleges"],
        admissionOptions: ["BCA", "MCA", "B.Sc Computer Science", "Software and IT programs", "Cloud, networking and database pathways"]
    },
    "cybersecurity-ethical-hacking": {
        overview: "Cybersecurity certification or admission route used for cyber defence, ethical hacking, digital forensics and information-security careers.",
        eligibility: "Eligibility varies from beginner certificates after Class 12 to advanced professional certifications requiring IT/security experience.",
        level: "Certificate / diploma / undergraduate / professional certification",
        subjects: ["Networking", "Operating systems", "Cybersecurity fundamentals", "Ethical hacking", "Digital forensics", "Risk and compliance"],
        pattern: "May include online modules, proctored certification exams, lab/practical assessment or institute admission tests.",
        acceptedBy: ["Cybersecurity training bodies", "IT institutes", "Professional certification providers", "Universities", "Employers using security credentials"],
        admissionOptions: ["Cybersecurity certificate programs", "Ethical hacking and digital forensics courses", "BCA/B.Tech cyber specializations", "Professional security certifications"]
    }
};

const officialWebsites = {
    "AIIMS B.Sc Nursing": "https://www.aiimsexams.ac.in/",
    "AIIMS Exams": "https://www.aiimsexams.ac.in/",
    "AIIMS M.Sc Nursing": "https://www.aiimsexams.ac.in/",
    AILET: "https://nationallawuniversitydelhi.in/",
    "Bank Exams": "https://www.ibps.in/",
    BITSAT: "https://www.bitsadmission.com/",
    "CA Foundation": "https://www.icai.org/",
    CAT: "https://iimcat.ac.in/",
    CEED: "https://www.ceed.iitb.ac.in/",
    "CEPT Admissions": "https://admissions.cept.ac.in/",
    CFA: "https://www.cfainstitute.org/programs/cfa-program",
    CLAT: "https://consortiumofnlus.ac.in/",
    "CMA Foundation": "https://icmai.in/",
    CMAT: "https://exams.nta.ac.in/CMAT/",
    CPA: "https://nasba.org/",
    "CS Executive Entrance": "https://www.icsi.edu/",
    CTET: "https://ctet.nic.in/",
    CUET: "https://cuet.nta.nic.in/",
    FRM: "https://www.garp.org/frm",
    FTII: "https://www.ftii.ac.in/p/admission",
    "GATE for PG": "https://gate2026.iitg.ac.in/",
    "GATE Psychology (selected programs)": "https://gate2026.iitg.ac.in/",
    "ICAR AIEEA": "https://icar.nta.nic.in/",
    "IIMC Entrance": "https://iimc.gov.in/",
    "INI CET": "https://www.aiimsexams.ac.in/",
    "INI-CET": "https://www.aiimsexams.ac.in/",
    "INI-SS": "https://www.aiimsexams.ac.in/",
    "Institute Specific": "https://cbsecareerguidance.in/",
    "Institute Specific Admissions": "https://cbsecareerguidance.in/",
    IPMAT: "https://www.iimidr.ac.in/",
    "JEE Advanced": "https://jeeadv.ac.in/",
    "JEE Main": "https://jeemain.nta.nic.in/",
    "JEE Paper 2": "https://jeemain.nta.nic.in/",
    "LSAT India": "https://www.lsatindia.in/",
    MAT: "https://mat.aima.in/",
    "MH CET Law": "https://cetcell.mahacet.org/",
    "MITID DAT": "https://www.mitid.edu.in/admissions/",
    NATA: "https://www.nata.in/",
    NEET: "https://neet.nta.nic.in/",
    "NEET PG": "https://natboard.edu.in/",
    "NEET UG": "https://neet.nta.nic.in/",
    "NET/JRF": "https://ugcnet.nta.nic.in/",
    "NID DAT": "https://admissions.nid.edu/",
    "NIFT Entrance": "https://www.nift.ac.in/admission",
    "NISM Certifications": "https://www.nism.ac.in/certification/",
    NMAT: "https://www.mba.com/exams/nmat",
    NORCET: "https://www.aiimsexams.ac.in/",
    "Physical Education Tests": "https://www.lnipe.edu.in/",
    "Private Design Tests": "https://cbsecareerguidance.in/",
    SLAT: "https://www.set-test.org/slat.html",
    SNAP: "https://www.snaptest.org/",
    "Sports Trials": "https://sportsauthorityofindia.nic.in/",
    SRFTI: "https://srfti.ac.in/admission/",
    SRMJEEE: "https://www.srmist.edu.in/admission-india/",
    "State Law Entrance Tests": "https://cbsecareerguidance.in/",
    TET: "https://ctet.nic.in/",
    UCEED: "https://www.uceed.iitb.ac.in/",
    "University Entrance Exams": "https://cuet.nta.nic.in/",
    "University Entrance Tests": "https://cuet.nta.nic.in/",
    VITEEE: "https://viteee.vit.ac.in/",
    XAT: "https://xatonline.in/",
    "XIC OET": "https://www.xaviercomm.org/"
};

const overrides = {
    "JEE Main": {
        category: "engineering",
        fullName: "Joint Entrance Examination Main",
        level: "Undergraduate",
        mode: "Computer-based test",
        frequency: "Usually conducted in multiple sessions as notified by NTA",
        overview: "JEE Main is the national engineering entrance examination conducted by the National Testing Agency for admission to NITs, IIITs, Centrally Funded Technical Institutions and other participating institutions. It is also the qualifying examination for JEE Advanced.",
        eligibility: "Students should have passed or be appearing in Class 12 or equivalent with Physics, Mathematics and the required additional subjects as per the latest information bulletin. Candidates must also satisfy year-of-appearance and institute-specific admission rules.",
        syllabus: ["Physics", "Chemistry", "Mathematics", "Numerical problem solving", "Aptitude and drawing/planning for Paper 2 pathways"],
        examPattern: "JEE Main is conducted as a computer-based test for B.E./B.Tech admissions. Questions are primarily objective and numerical-answer type from Physics, Chemistry and Mathematics. Paper 2 pathways for architecture/planning include aptitude, mathematics and drawing or planning components as notified.",
        acceptedBy: ["NITs", "IIITs", "CFTIs", "State engineering colleges", "Participating private universities"],
        admissionOptions: [
            "B.Tech / B.E. programs in engineering branches such as Computer Science, Mechanical, Civil, Electrical, Electronics, Chemical and related fields",
            "NITs, IIITs, CFTIs and participating engineering institutes through JoSAA/CSAB or institute/state counselling",
            "JEE Advanced eligibility route for admission to IIT B.Tech programs",
            "B.Arch and B.Planning routes through JEE Main Paper 2 where applicable",
            "Private and state universities that accept JEE Main rank or score"
        ],
        applicationProcess: [
            "Read the latest NTA JEE Main information bulletin.",
            "Register online, choose paper/session and complete the application form.",
            "Upload documents, pay the fee and download the admit card.",
            "Appear for the exam and check score/rank after results.",
            "Use the rank for JoSAA, CSAB, state or institute counselling as applicable."
        ],
        preparationTips: [
            "Build NCERT-level clarity first, then practice higher-level JEE questions.",
            "Keep separate formula and mistake notebooks for Physics, Chemistry and Mathematics.",
            "Solve previous years' JEE Main papers under timed conditions.",
            "Practice numerical-answer questions carefully because calculation errors cost marks.",
            "Revise weak chapters weekly instead of waiting for the final month."
        ]
    },
    "JEE Advanced": {
        category: "engineering",
        fullName: "Joint Entrance Examination Advanced",
        level: "Undergraduate",
        mode: "Computer-based test",
        frequency: "Usually once a year",
        overview: "JEE Advanced is the entrance examination for undergraduate admission to the Indian Institutes of Technology. Only eligible candidates who qualify JEE Main within the required rank criteria can appear for it.",
        eligibility: "Candidates must qualify JEE Main and meet the latest JEE Advanced eligibility rules, including performance category, age, number of attempts and Class 12 appearance requirements.",
        syllabus: ["Physics", "Chemistry", "Mathematics", "Advanced problem solving", "Multi-concept application"],
        examPattern: "The exam is computer-based and usually includes two compulsory papers. Question formats can include single correct, multiple correct, numerical and comprehension-style problems, with marking schemes announced in the exam instructions.",
        acceptedBy: ["Indian Institutes of Technology", "Selected institutes using JEE Advanced scores"],
        admissionOptions: [
            "IIT B.Tech programs across engineering branches such as Computer Science, Electrical, Mechanical, Civil, Chemical, Aerospace, Metallurgy and related disciplines",
            "Integrated M.Tech or dual-degree programs at IITs where offered",
            "B.S. or integrated science programs at IITs where offered",
            "Architecture admission at IITs through architecture-specific process where applicable",
            "Seat allotment through JoSAA based on rank, category, choices and seat availability"
        ],
        preparationTips: [
            "Move beyond formula use and practice multi-step conceptual problems.",
            "Analyze every mock test for topic-level weaknesses.",
            "Revise inorganic and organic chemistry regularly to avoid memory gaps.",
            "Practice mixed-topic papers to improve decision-making during the exam.",
            "Read marking instructions carefully because negative marking can vary by section."
        ]
    },
    BITSAT: { category: "engineering", fullName: "BITS Admission Test", level: "Undergraduate", mode: "Computer-based test" },
    VITEEE: { category: "engineering", fullName: "VIT Engineering Entrance Examination", level: "Undergraduate", mode: "Computer-based test" },
    SRMJEEE: { category: "engineering", fullName: "SRM Joint Engineering Entrance Examination", level: "Undergraduate", mode: "Computer-based test" },
    "JEE Paper 2": { category: "architecture", fullName: "JEE Main Paper 2", level: "Undergraduate", mode: "Computer-based and drawing/aptitude format depending on paper" },
    NATA: {
        category: "architecture",
        fullName: "National Aptitude Test in Architecture",
        level: "Undergraduate architecture",
        mode: "Aptitude-based test",
        frequency: "As notified by the Council of Architecture",
        overview: "NATA assesses aptitude for admission to B.Arch programs by testing architectural awareness, visual reasoning, drawing, observation, logical thinking and mathematics-related ability.",
        eligibility: "Candidates should meet the latest Council of Architecture eligibility rules for B.Arch admission, including Class 12 or equivalent subject and qualifying criteria where applicable.",
        syllabus: ["Architectural aptitude", "Drawing and visual composition", "Mathematics", "Logical reasoning", "General aptitude", "Observation skills"],
        examPattern: "NATA evaluates aptitude for architecture through questions and tasks based on visual perception, logical reasoning, mathematics, drawing/design thinking and architectural awareness as per the latest brochure.",
        acceptedBy: ["Architecture colleges in India", "B.Arch programs following Council of Architecture rules", "Participating universities"],
        admissionOptions: [
            "Bachelor of Architecture (B.Arch) programs",
            "Architecture schools and universities following Council of Architecture admission norms",
            "Design, planning or built-environment pathways where institutes use NATA score",
            "Institute/state counselling based on score, eligibility and portfolio or academic rules where applicable"
        ],
        preparationTips: [
            "Practice sketching, perspective, proportion and composition.",
            "Study buildings, materials, city spaces and basic architecture vocabulary.",
            "Revise Class 11 and 12 mathematics relevant to aptitude questions.",
            "Practice visual reasoning and pattern-based questions.",
            "Review the latest NATA brochure before final mock tests."
        ]
    },
    "NEET UG": {
        category: "medicine",
        fullName: "National Eligibility cum Entrance Test Undergraduate",
        level: "Undergraduate",
        mode: "Offline pen-and-paper objective test",
        frequency: "Usually once a year",
        overview: "NEET UG is the common national entrance examination for undergraduate medical education, including MBBS, BDS and other notified medical courses in participating institutions. AIIMS MBBS admission is also through NEET UG; there is no separate AIIMS MBBS entrance exam.",
        eligibility: "Students must have passed or be appearing in Class 12 with Physics, Chemistry, Biology/Biotechnology and English, and must satisfy the age and qualifying-mark criteria in the latest official notification.",
        syllabus: ["Physics", "Chemistry", "Botany", "Zoology", "NCERT Class 11 topics", "NCERT Class 12 topics"],
        examPattern: "NEET UG is an offline MCQ-based examination covering Physics, Chemistry, Botany and Zoology. Negative marking applies according to the official scheme in the latest information bulletin.",
        acceptedBy: ["AIIMS campuses", "Government medical colleges", "Dental colleges", "Central universities", "Participating private and deemed universities"],
        admissionOptions: [
            "MBBS admission in AIIMS, government medical colleges, central universities and participating private/deemed universities",
            "BDS admission in dental colleges",
            "AYUSH courses such as BAMS, BHMS, BUMS and BSMS where included in counselling rules",
            "Veterinary or allied medical programs where the relevant authority accepts NEET UG",
            "Seat allotment through MCC, state counselling or institution counselling based on NEET rank and category"
        ],
        applicationProcess: [
            "Register for NEET UG on the official NTA portal.",
            "Complete the application form with category, academic and document details.",
            "Download admit card when released.",
            "Appear for the examination and obtain a qualifying score or rank.",
            "Participate in MCC, state or institution counselling for seat allotment."
        ],
        preparationTips: [
            "Complete NCERT Biology thoroughly with multiple revisions.",
            "Practice Physics numerical problems daily.",
            "Revise Chemistry through NCERT theory plus question practice.",
            "Solve previous years' NEET papers and full-length mock tests.",
            "Analyze mistakes after each test and revise short notes frequently."
        ]
    },
    NEET: { category: "medicine", fullName: "National Eligibility cum Entrance Test", level: "Undergraduate", mode: "Pen-and-paper objective test" },
    "NEET PG": { category: "medicine", fullName: "National Eligibility cum Entrance Test Postgraduate", level: "Postgraduate", mode: "Computer-based test" },
    "INI CET": { category: "medicine", fullName: "Institute of National Importance Combined Entrance Test", level: "Postgraduate", mode: "Computer-based test" },
    "AIIMS Exams": {
        category: "medicine",
        fullName: "AIIMS Exams Portal and AIIMS-linked Examinations",
        level: "Undergraduate / postgraduate / recruitment depending on exam",
        mode: "Varies by examination",
        overview: "AIIMS Exams is the official examination portal for AIIMS-linked admissions and recruitment. There is no separate AIIMS MBBS entrance exam now; MBBS admission to AIIMS campuses is through NEET UG. Other AIIMS-related examinations include INI-CET, INI-SS, AIIMS nursing entrance tests and NORCET.",
        eligibility: "For AIIMS MBBS, students must qualify NEET UG and satisfy the official eligibility criteria including Class 12 with Physics, Chemistry, Biology/Biotechnology and English. For INI-CET, INI-SS, nursing and NORCET, eligibility depends on the specific course or recruitment notification.",
        syllabus: ["NEET UG for AIIMS MBBS", "INI-CET for PG medical seats", "INI-SS for super-specialty courses", "AIIMS Nursing entrance tests", "NORCET for Nursing Officer recruitment"],
        examPattern: "AIIMS does not conduct a separate MBBS entrance exam. NEET UG is a pen-and-paper MCQ exam for undergraduate medical admission. INI-CET, INI-SS, nursing exams and NORCET follow separate AIIMS notifications and patterns.",
        acceptedBy: ["AIIMS campuses", "Institutes of National Importance", "Participating medical institutions", "AIIMS nursing programs"],
        admissionOptions: [
            "AIIMS MBBS admission through NEET UG, not through a separate AIIMS MBBS entrance exam",
            "MD, MS, MDS, DM (6 years) and MCh (6 years) admission through INI-CET",
            "DM, MCh and MD Hospital Administration super-specialty admission through INI-SS",
            "AIIMS B.Sc Nursing and M.Sc Nursing programs through AIIMS nursing entrance processes",
            "Nursing Officer recruitment through NORCET"
        ],
        applicationProcess: [
            "Identify the correct AIIMS-linked exam: NEET UG for MBBS, INI-CET for PG, INI-SS for super-specialty, nursing entrance or NORCET.",
            "Read the latest official notification on the relevant official portal.",
            "Register online and complete the application form.",
            "Upload documents, pay the fee and download admit card when released.",
            "Appear for the exam and participate in counselling, admission or recruitment process as applicable."
        ],
        preparationTips: [
            "For AIIMS MBBS, prepare through NEET UG and focus strongly on NCERT Biology.",
            "Revise Physics concepts and practice numerical questions regularly.",
            "For Chemistry, combine NCERT theory with daily problem practice.",
            "Solve previous NEET papers and full-length mock tests.",
            "For INI-CET/INI-SS/NORCET/nursing exams, follow the exact syllabus in the official AIIMS notification."
        ]
    },
    "INI-CET": {
        category: "medicine",
        fullName: "Institute of National Importance Combined Entrance Test",
        level: "Postgraduate medical entrance",
        mode: "Computer-based test",
        overview: "INI-CET is used for admission to postgraduate medical courses such as MD, MS, MDS, DM (6 years) and MCh (6 years) at AIIMS and other Institutes of National Importance.",
        eligibility: "Candidates generally need a relevant MBBS/BDS degree, internship completion and registration requirements as specified in the official notification.",
        syllabus: ["MBBS/BDS curriculum", "Clinical subjects", "Pre-clinical subjects", "Para-clinical subjects", "Dental subjects for MDS pathways"],
        examPattern: "Computer-based objective examination. Exact question count, marking scheme, sessions and counselling rules should be checked from the latest AIIMS notification.",
        acceptedBy: ["AIIMS", "JIPMER", "NIMHANS", "PGIMER", "Other Institutes of National Importance"],
        admissionOptions: [
            "MD programs in clinical, pre-clinical and para-clinical medical specialties",
            "MS surgical specialty programs",
            "MDS dental postgraduate programs",
            "DM (6 years) and MCh (6 years) programs where notified",
            "Postgraduate medical seats at AIIMS and other Institutes of National Importance"
        ]
    },
    CLAT: {
        category: "law",
        fullName: "Common Law Admission Test",
        level: "Undergraduate / postgraduate",
        mode: "Objective entrance test",
        frequency: "Usually once a year",
        overview: "CLAT is a national-level law entrance examination for admission to undergraduate and postgraduate law programs offered by National Law Universities and other participating institutions.",
        eligibility: "For the undergraduate program, candidates generally need Class 12 or equivalent with the required minimum marks. For postgraduate law, candidates need an LL.B. or equivalent qualification as per the latest notification.",
        syllabus: ["English Language", "Current Affairs including General Knowledge", "Legal Reasoning", "Logical Reasoning", "Quantitative Techniques"],
        examPattern: "CLAT UG is an objective comprehension-based test covering language, current affairs, legal reasoning, logical reasoning and quantitative techniques. PG pattern and eligibility follow the official consortium notification.",
        acceptedBy: ["National Law Universities", "Law schools using CLAT scores", "Participating private universities"],
        admissionOptions: [
            "5-year integrated law programs such as B.A. LL.B., B.B.A. LL.B., B.Com LL.B., B.Sc. LL.B. where offered",
            "LL.M. programs through CLAT PG",
            "National Law University admission through counselling and rank-based seat allotment",
            "Private law schools and universities that accept CLAT scores"
        ],
        preparationTips: [
            "Read newspapers and legal-current-affairs summaries consistently.",
            "Practice passage-based legal and logical reasoning questions.",
            "Build speed in comprehension without losing accuracy.",
            "Revise basic quantitative techniques and data interpretation.",
            "Attempt mock tests and analyze wrong reasoning patterns."
        ]
    },
    AILET: { category: "law", fullName: "All India Law Entrance Test", level: "Undergraduate / postgraduate", mode: "Objective entrance test" },
    "LSAT India": { category: "law", fullName: "Law School Admission Test India", level: "Undergraduate / postgraduate", mode: "Aptitude-based law test" },
    "MH CET Law": { category: "law", fullName: "Maharashtra Common Entrance Test for Law", level: "Undergraduate", mode: "Objective test" },
    SLAT: { category: "law", fullName: "Symbiosis Law Admission Test", level: "Undergraduate", mode: "Objective test" },
    UCEED: {
        category: "design",
        fullName: "Undergraduate Common Entrance Examination for Design",
        level: "Undergraduate",
        mode: "Computer-based and design aptitude assessment",
        frequency: "Usually once a year",
        overview: "UCEED is an undergraduate design entrance examination used for B.Des admission at IIT Bombay, IIT Delhi, IIT Guwahati, IIT Hyderabad, IIITDM Jabalpur and participating institutes as notified.",
        eligibility: "Candidates should satisfy the latest UCEED age, attempt and Class 12 or equivalent appearance criteria. Students from different streams may be eligible subject to the official rules.",
        syllabus: ["Visualization", "Observation", "Design sensitivity", "Analytical reasoning", "Creativity", "Drawing and communication"],
        examPattern: "UCEED includes computer-based design aptitude sections and a drawing/design component as specified for the session. It tests visual reasoning, observation, creativity, logic and communication.",
        acceptedBy: ["IIT Bombay", "IIT Delhi", "IIT Guwahati", "IIT Hyderabad", "IIITDM Jabalpur", "Participating design institutes"],
        admissionOptions: [
            "B.Des programs at participating IITs and design institutes",
            "Product design, visual communication, interaction design, mobility design or related design pathways where offered",
            "Design institute admission based on UCEED rank, portfolio/studio requirements and institute rules",
            "Participating institute seats notified for the current admission cycle"
        ],
        preparationTips: [
            "Practice observation drawing and visual communication regularly.",
            "Solve design aptitude and reasoning questions from past papers.",
            "Study everyday products, posters, layouts and interfaces critically.",
            "Improve speed for visual puzzles and spatial reasoning.",
            "Review official sample papers and marking rules before mocks."
        ]
    },
    CEED: { category: "design", fullName: "Common Entrance Examination for Design", level: "Postgraduate", mode: "Design aptitude assessment" },
    "NID DAT": { category: "design", fullName: "National Institute of Design Design Aptitude Test", level: "Undergraduate / postgraduate", mode: "Prelims, mains, studio test/interview depending on program" },
    "NIFT Entrance": { category: "design", fullName: "National Institute of Fashion Technology Entrance Examination", level: "Undergraduate / postgraduate", mode: "Creative aptitude, general ability and situation/studio tests" },
    "MITID DAT": { category: "design", fullName: "MIT Institute of Design Design Aptitude Test", level: "Undergraduate / postgraduate", mode: "Design aptitude and portfolio/interview process" },
    "Private Design Tests": { category: "design", fullName: "Private Design Entrance Tests", mode: "Institute-specific design aptitude and portfolio tests" },
    CAT: { category: "management", fullName: "Common Admission Test", level: "Postgraduate", mode: "Computer-based test" },
    XAT: { category: "management", fullName: "Xavier Aptitude Test", level: "Postgraduate", mode: "Computer-based test" },
    MAT: { category: "management", fullName: "Management Aptitude Test", level: "Postgraduate", mode: "Computer-based / paper-based depending on session" },
    CMAT: { category: "management", fullName: "Common Management Admission Test", level: "Postgraduate", mode: "Computer-based test" },
    NMAT: { category: "management", fullName: "NMAT by GMAC", level: "Postgraduate", mode: "Computer-based test" },
    SNAP: { category: "management", fullName: "Symbiosis National Aptitude Test", level: "Postgraduate", mode: "Computer-based test" },
    IPMAT: { category: "management", fullName: "Integrated Programme in Management Aptitude Test", level: "Undergraduate / integrated management", mode: "Aptitude test" },
    "CA Foundation": { category: "finance", fullName: "Chartered Accountancy Foundation", level: "Foundation", mode: "Professional examination" },
    "CMA Foundation": { category: "finance", fullName: "Cost and Management Accountancy Foundation", level: "Foundation", mode: "Professional examination" },
    "CS Executive Entrance": { category: "finance", fullName: "Company Secretary Executive Entrance Test", level: "Foundation / executive entrance", mode: "Professional entrance test" },
    CFA: { category: "finance", fullName: "Chartered Financial Analyst Program", level: "Professional certification", mode: "Professional examination" },
    CPA: { category: "finance", fullName: "Certified Public Accountant Examination", level: "Professional certification", mode: "Professional examination" },
    FRM: { category: "finance", fullName: "Financial Risk Manager Certification", level: "Professional certification", mode: "Professional examination" },
    "NISM Certifications": { category: "finance", fullName: "National Institute of Securities Markets Certifications", level: "Certification", mode: "Certification examination" },
    "Bank Exams": { category: "finance", fullName: "Banking Recruitment Examinations", level: "Recruitment", mode: "Objective recruitment tests" },
    CUET: {
        category: "general",
        fullName: "Common University Entrance Test",
        level: "Undergraduate / postgraduate depending on version",
        mode: "Computer-based test",
        frequency: "Usually once a year for each admission cycle",
        overview: "CUET is a common entrance test used by central universities and other participating universities for admission to undergraduate or postgraduate programs, depending on the CUET version and course.",
        eligibility: "Eligibility depends on the selected university, course and subject combination. Students should check both the CUET information bulletin and the admission rules of each target university.",
        syllabus: ["Language test", "Domain-specific subjects", "General test", "Reasoning", "Quantitative aptitude", "Current awareness"],
        examPattern: "CUET is conducted as a computer-based test with language, domain-subject and general-test sections. Candidates choose subjects according to their target course and university requirements.",
        acceptedBy: ["Central universities", "State universities", "Deemed universities", "Private universities", "Other participating institutions"],
        admissionOptions: [
            "Undergraduate programs such as B.A., B.Sc., B.Com, BBA, BCA, B.Voc and other university-specific courses",
            "Honours and major programs in humanities, science, commerce, languages, social sciences and interdisciplinary fields",
            "Participating central, state, deemed and private university admissions",
            "Course-specific admission based on CUET subject combination, university eligibility and merit list",
            "Postgraduate admission where the relevant CUET PG route is used"
        ],
        applicationProcess: [
            "Check target university and course subject requirements.",
            "Register for CUET and select the correct language, domain and general-test papers.",
            "Complete application, fee payment and correction steps if opened.",
            "Download admit card or city intimation as released.",
            "Use CUET scores for university-specific counselling or admission forms."
        ],
        preparationTips: [
            "Match your preparation to the exact subjects required by target universities.",
            "Revise NCERT or domain subjects for Class 12 level concepts.",
            "Practice language comprehension and vocabulary daily.",
            "Work on reasoning, arithmetic and current awareness for the general test.",
            "Track each university's separate admission portal after results."
        ]
    },
    "University Entrance Tests": { category: "general", fullName: "University Entrance Tests", mode: "Institution-specific tests" },
    "University Entrance Exams": { category: "general", fullName: "University Entrance Examinations", mode: "Institution-specific tests" },
    "Institute Specific": { category: "general", fullName: "Institute-specific Admission Process", mode: "Varies by institute" },
    "Institute Specific Admissions": { category: "general", fullName: "Institute-specific Admissions", mode: "Varies by institute" },
    "GATE for PG": { category: "engineering", fullName: "Graduate Aptitude Test in Engineering for PG Admissions", level: "Postgraduate", mode: "Computer-based test" },
    "GATE Psychology (selected programs)": { category: "psychology", fullName: "GATE Psychology for Selected Programs", level: "Postgraduate", mode: "Computer-based test" },
    "NET/JRF": { category: "education", fullName: "National Eligibility Test / Junior Research Fellowship", level: "Postgraduate / research eligibility", mode: "Objective test" },
    CTET: { category: "education", fullName: "Central Teacher Eligibility Test", level: "Teacher eligibility", mode: "Objective test" },
    TET: { category: "education", fullName: "Teacher Eligibility Test", level: "Teacher eligibility", mode: "Objective test" },
    "IIMC Entrance": { category: "media", fullName: "Indian Institute of Mass Communication Entrance Process", level: "Postgraduate / diploma", mode: "Entrance test and/or admission process" },
    "XIC OET": { category: "media", fullName: "Xavier Institute of Communications Online Entrance Test", level: "Postgraduate / diploma", mode: "Online entrance test" },
    FTII: { category: "media", fullName: "Film and Television Institute of India Admission Process", level: "Postgraduate / diploma", mode: "Entrance test, audition or interview depending on course" },
    SRFTI: { category: "media", fullName: "Satyajit Ray Film and Television Institute Admission Process", level: "Postgraduate / diploma", mode: "Entrance test and admission process" },
    "CEPT Admissions": { category: "architecture", fullName: "CEPT University Admissions", level: "Undergraduate / postgraduate", mode: "Institute-specific admission process" },
    "ICAR AIEEA": { category: "engineering", fullName: "ICAR All India Entrance Examination for Admission", level: "Undergraduate / postgraduate", mode: "Entrance examination" },
    "Physical Education Tests": { category: "sports", fullName: "Physical Education Entrance Tests", mode: "Physical, written and practical assessment" },
    "Sports Trials": { category: "sports", fullName: "Sports Trials", mode: "Performance trial and skill assessment" },
    "State Law Entrance Tests": { category: "law", fullName: "State Law Entrance Tests", mode: "State-specific legal education entrance tests" }
};

const additionalExamNames = [
    "INI-SS",
    "AIIMS B.Sc Nursing",
    "AIIMS M.Sc Nursing",
    "GMAT",
    "GPAT",
    "Institute Entrance",
    "NORCET",
    "State Pharmacy Entrance",
    "State Polytechnic Entrance"
];

Object.assign(overrides, {
    "INI-SS": {
        category: "medicine",
        fullName: "Institute of National Importance Super-Speciality Entrance Test",
        level: "Super-specialty postgraduate",
        mode: "Computer-based test",
        overview: "INI-SS is conducted for admission to super-specialty courses such as DM, MCh and MD Hospital Administration at AIIMS and other participating Institutes of National Importance.",
        eligibility: "Candidates need the required postgraduate medical qualification for the chosen super-specialty course, as specified in the official notification.",
        syllabus: ["Specialty-specific medical knowledge", "Clinical decision making", "Super-specialty subject areas"],
        examPattern: "Computer-based test with specialty-specific questions. The exact structure and counselling process vary by session and should be checked from the official AIIMS notification.",
        acceptedBy: ["AIIMS", "Participating Institutes of National Importance", "Super-specialty medical departments"]
    },
    "AIIMS B.Sc Nursing": {
        category: "medicine",
        fullName: "AIIMS B.Sc Nursing Entrance Examination",
        level: "Undergraduate nursing",
        mode: "Computer-based / institute-notified mode",
        overview: "AIIMS B.Sc Nursing entrance is used for admission to undergraduate nursing programs offered by AIIMS institutes.",
        eligibility: "Students generally need Class 12 with science subjects including Biology, subject to the latest AIIMS nursing prospectus.",
        syllabus: ["Physics", "Chemistry", "Biology", "General Knowledge", "Aptitude"],
        examPattern: "The pattern is notified by AIIMS for the relevant nursing admission session and may include science and aptitude-based questions.",
        acceptedBy: ["AIIMS nursing colleges", "AIIMS undergraduate nursing programs"]
    },
    "AIIMS M.Sc Nursing": {
        category: "medicine",
        fullName: "AIIMS M.Sc Nursing Entrance Examination",
        level: "Postgraduate nursing",
        mode: "Computer-based / institute-notified mode",
        overview: "AIIMS M.Sc Nursing entrance is used for postgraduate nursing admission in AIIMS institutions.",
        eligibility: "Candidates generally need a relevant B.Sc Nursing or equivalent qualification and registration requirements as specified in the prospectus.",
        syllabus: ["Nursing foundations", "Medical-surgical nursing", "Community health nursing", "Research aptitude", "Specialty nursing areas"],
        examPattern: "The exam pattern and seat process are notified by AIIMS for the relevant session.",
        acceptedBy: ["AIIMS postgraduate nursing programs"]
    },
    NORCET: {
        category: "medicine",
        fullName: "Nursing Officer Recruitment Common Eligibility Test",
        level: "Recruitment examination",
        mode: "Computer-based test",
        overview: "NORCET is used for recruitment of Nursing Officers in AIIMS and participating institutions.",
        eligibility: "Candidates need the required nursing qualification, registration and other criteria stated in the official NORCET notification.",
        syllabus: ["Nursing subjects", "General awareness", "Aptitude", "Reasoning", "Professional knowledge"],
        examPattern: "Computer-based recruitment test. The latest notification gives exact question distribution, qualifying criteria and recruitment process.",
        acceptedBy: ["AIIMS", "Participating central medical institutions", "Nursing Officer recruitment panels"]
    }
});

Object.assign(officialWebsites, {
    AFCAT: "https://afcat.cdac.in/",
    Auditions: "https://nsd.gov.in/delhi/",
    "B.Voc Admissions": "https://www.ugc.gov.in/pdfnews/8508026_guidelines-on-b-voc_final.pdf",
    CDS: "https://upsc.gov.in/",
    "Civil Services Exam": "https://upsc.gov.in/",
    "Cybersecurity Certifications": "https://www.nielit.gov.in/",
    "IISER Aptitude Test": "https://www.iiseradmission.in/",
    GMAT: "https://www.mba.com/exams/gmat-exam",
    GPAT: "https://exams.nta.ac.in/GPAT/",
    "ITI Admissions": "https://dgt.gov.in/",
    "Institute Entrance": "https://cbsecareerguidance.in/",
    "NCHM JEE": "https://nchm.gov.in/",
    NDA: "https://upsc.gov.in/",
    NEST: "https://www.nestexam.in/",
    "NIMCET for MCA": "https://nimcet.admissions.nic.in/",
    "NSQF Certifications": "https://ncvet.gov.in/national-skills-qualification-framework/nsqf-notification/",
    "Polytechnic Entrance Tests": "https://www.aicte-india.org/",
    "SSC Exams": "https://ssc.gov.in/",
    "State Agriculture Entrance Tests": "https://icar.nta.nic.in/",
    "State Pharmacy Entrance": "https://www.pci.nic.in/",
    "State Polytechnic Entrance": "https://www.aicte-india.org/",
    "State PSC": "https://upsc.gov.in/",
    "State Public Service Exams": "https://upsc.gov.in/",
    "UPSC CSE": "https://upsc.gov.in/"
});

Object.assign(overrides, {
    AFCAT: {
        category: "defence-public-services",
        fullName: "Air Force Common Admission Test",
        level: "Graduate officer entry",
        mode: "Computer-based test followed by AFSB and medical assessment",
        frequency: "Usually twice a year as notified by the Indian Air Force",
        overview: "AFCAT is the Indian Air Force officer-entry examination for flying branch and ground duty branches, except entries handled through NDA, CDS and other special routes.",
        eligibility: "Eligibility depends on branch. Candidates usually need graduation or engineering qualifications, age limits, nationality requirements and medical fitness as specified in the AFCAT notification.",
        syllabus: ["English", "General Awareness", "Numerical Ability", "Reasoning and Military Aptitude", "Engineering Knowledge Test where applicable"],
        examPattern: "AFCAT is conducted as an online objective test. Shortlisted candidates go through Air Force Selection Board stages, document verification and medical examination before final merit.",
        admissionOptions: [
            "Flying Branch officer entry where notified",
            "Ground Duty Technical branches for eligible engineering graduates",
            "Ground Duty Non-Technical branches such as administration, logistics, accounts and education where notified",
            "Indian Air Force training academy entry based on written score, AFSB performance, medical fitness and merit"
        ],
        applicationProcess: [
            "Open the AFCAT official portal and read the current advertisement.",
            "Confirm branch-wise age, education and medical eligibility.",
            "Register, fill the form and upload required documents.",
            "Download admit card and appear for the online test.",
            "Attend AFSB, medical examination and final merit/allotment if shortlisted."
        ],
        preparationTips: [
            "Practice speed-based English, reasoning and numerical ability daily.",
            "Revise defence awareness, current affairs and basic science.",
            "For technical entries, revise core engineering fundamentals.",
            "Prepare for AFSB through communication, group tasks and officer-like qualities.",
            "Maintain physical fitness and keep documents ready early."
        ],
        acceptedBy: ["Indian Air Force", "Air Force Academy", "Flying Branch entries", "Ground Duty Technical and Non-Technical branches"]
    },
    Auditions: {
        category: "performing-arts",
        fullName: "Performing Arts Audition and Practical Admission Route",
        level: "Undergraduate / diploma / postgraduate depending on institute",
        mode: "Audition, practical test, workshop, portfolio or interview",
        frequency: "Varies by institute and admission cycle",
        overview: "Auditions are used by performing arts schools and departments to assess acting, theatre, dance, music, voice, movement and stage potential.",
        eligibility: "Eligibility depends on the institute and program. Students may need Class 12, graduation, prior training, a portfolio, repertoire, performance video or language requirements.",
        syllabus: ["Prepared performance", "Improvisation", "Voice and speech", "Movement or dance", "Music or rhythm", "Interview and portfolio discussion"],
        examPattern: "The process may include a recorded submission, live audition, written awareness test, workshop, group performance, interview and medical/fitness checks for movement-heavy programs.",
        admissionOptions: [
            "Acting, theatre and dramatic arts programs",
            "Dance and choreography programs",
            "Music performance and vocal programs",
            "Stagecraft, direction, production and arts-management programs",
            "Film, television and performing arts diploma pathways"
        ],
        applicationProcess: [
            "Shortlist institutes and read the latest audition notice.",
            "Prepare required monologues, songs, dance pieces, portfolio or video links.",
            "Submit application, documents and media files before the deadline.",
            "Attend audition/workshop/interview rounds as scheduled.",
            "Confirm admission, fees and training requirements only through the official institute."
        ],
        preparationTips: [
            "Prepare two contrasting pieces to show range and control.",
            "Practice voice, breath, movement and stage presence every day.",
            "Record practice videos and review expression, timing and clarity.",
            "Read plays, watch performances and build cultural awareness.",
            "Keep portfolio, certificates and performance links organized."
        ],
        acceptedBy: ["Drama schools", "Performing arts universities", "Music and dance institutes", "Film and theatre departments"]
    },
    "B.Voc Admissions": {
        category: "vocational-skills",
        fullName: "Bachelor of Vocation Admissions",
        level: "Undergraduate skill-based degree",
        mode: "Merit, entrance or institute counselling depending on college",
        overview: "B.Voc is a skill-based undergraduate degree structure aligned with vocational job roles and NSQF-style outcomes. Admission is handled by the offering university or college.",
        eligibility: "Usually Class 12 or equivalent. Some programs may accept vocational/ITI/diploma backgrounds or require specific subjects as per the institution.",
        syllabus: ["General education", "Vocational skill modules", "Industry practice", "On-the-job training", "Communication and employability"],
        examPattern: "Many B.Voc admissions are merit or counselling based; some institutions use aptitude tests, interviews or practical assessment.",
        admissionOptions: [
            "B.Voc in retail, banking, healthcare, media, IT, tourism or manufacturing specializations",
            "Diploma or advanced diploma exit pathways where offered",
            "Apprenticeship and industry-linked skill programs",
            "Skill-university and college-based vocational degrees"
        ],
        acceptedBy: ["Universities offering B.Voc", "Colleges with UGC skill-based programs", "Skill universities", "Industry-linked vocational departments"]
    },
    GMAT: {
        category: "management",
        fullName: "Graduate Management Admission Test",
        level: "Postgraduate management",
        mode: "Computer-based management aptitude test",
        overview: "GMAT is a management admission test used by many Indian and international business schools for MBA, management and business analytics pathways.",
        eligibility: "Eligibility is set by each accepting business school. Candidates should check target institute requirements for graduation, work experience, score validity and application process.",
        syllabus: ["Quantitative reasoning", "Verbal reasoning", "Data insights", "Analytical writing where applicable", "Business-school readiness"],
        examPattern: "GMAT is a computer-based aptitude assessment. The exact section structure, score scale and test delivery rules should be checked from the official GMAT page.",
        admissionOptions: [
            "MBA and PGDM programs accepting GMAT scores",
            "International business-school programs",
            "Executive MBA and one-year MBA routes where accepted",
            "Business analytics and management specialization programs"
        ],
        acceptedBy: ["Business schools", "MBA programs", "Executive management programs", "International management institutes"]
    },
    GPAT: {
        category: "medicine",
        fullName: "Graduate Pharmacy Aptitude Test",
        level: "Postgraduate pharmacy",
        mode: "Computer-based test",
        overview: "GPAT is a postgraduate pharmacy entrance route used for M.Pharm and allied pharmacy admissions at participating institutions.",
        eligibility: "Candidates generally need a B.Pharm degree or equivalent pharmacy qualification and must satisfy the latest official eligibility rules.",
        syllabus: ["Pharmaceutics", "Pharmaceutical chemistry", "Pharmacology", "Pharmacognosy", "Pharmaceutical analysis", "Biochemistry and microbiology"],
        examPattern: "The exam pattern is notified by the conducting authority and generally assesses core pharmacy knowledge through objective questions.",
        admissionOptions: [
            "M.Pharm programs",
            "Postgraduate pharmacy specializations",
            "Pharmaceutical research and industry pathways",
            "Participating pharmacy college admissions"
        ],
        acceptedBy: ["Pharmacy colleges", "Participating universities", "Postgraduate pharmacy programs"]
    },
    "Institute Entrance": {
        category: "general",
        fullName: "Institute-specific Entrance or Admission Process",
        level: "Course-dependent",
        mode: "Varies by institution",
        overview: "Institute Entrance is a generic route for colleges or universities that run their own admission test, interview, portfolio review, counselling or merit-list process.",
        eligibility: "Eligibility depends on the course and institution. Students must confirm subjects, marks, age, portfolio, interview and document rules from the official admission page.",
        syllabus: ["Course-specific aptitude", "Subject knowledge", "General awareness", "Interview or portfolio where applicable", "Official admission instructions"],
        examPattern: "The pattern may be an aptitude test, subject test, interview, counselling process, studio test, portfolio review or merit list depending on the institution.",
        admissionOptions: [
            "University-specific undergraduate admissions",
            "Institute-specific postgraduate admissions",
            "Design, management, law, media or technical institute selection routes",
            "Merit list, counselling, interview or portfolio-based admissions"
        ],
        acceptedBy: ["Individual colleges", "Private universities", "Autonomous institutes", "Course-specific admission cells"]
    },
    CDS: {
        category: "defence-public-services",
        fullName: "Combined Defence Services Examination",
        level: "Graduate officer entry",
        mode: "Written examination followed by SSB interview and medical examination",
        frequency: "Usually twice a year as notified by UPSC",
        overview: "CDS is conducted by UPSC for graduate entry into Indian Military Academy, Indian Naval Academy, Air Force Academy and Officers Training Academy.",
        eligibility: "Candidates need graduation or equivalent qualifications. Branch-specific subject, age, marital-status and physical/medical criteria are notified by UPSC.",
        syllabus: ["English", "General Knowledge", "Elementary Mathematics", "Officer aptitude", "Current affairs"],
        examPattern: "IMA, INA and AFA routes generally include English, General Knowledge and Elementary Mathematics papers. OTA route generally includes English and General Knowledge. SSB and medical stages follow written qualification.",
        admissionOptions: [
            "Indian Military Academy officer training",
            "Indian Naval Academy officer training",
            "Air Force Academy officer training",
            "Officers Training Academy short-service commission routes"
        ],
        acceptedBy: ["Indian Army", "Indian Navy", "Indian Air Force", "UPSC defence officer entry"]
    },
    "Civil Services Exam": {
        category: "humanities-social-sciences",
        fullName: "Civil Services Examination",
        level: "Graduate recruitment",
        mode: "Preliminary examination, main examination and personality test",
        frequency: "Usually once a year as notified by UPSC",
        overview: "The Civil Services Examination is the national recruitment process for IAS, IPS, IFS and other central civil services. It is conducted by UPSC.",
        eligibility: "Candidates usually need a bachelor's degree and must satisfy nationality, age, attempt and category rules in the official notification.",
        syllabus: ["Current affairs", "Indian history and culture", "Geography", "Polity and governance", "Economy", "Environment", "Science and technology", "Ethics", "Optional subject"],
        examPattern: "The route includes objective prelims, descriptive mains papers and a personality test. Final service allocation depends on marks, rank, preferences, category and vacancies.",
        admissionOptions: [
            "Indian Administrative Service and allied civil services",
            "Indian Police Service and other security/administrative services",
            "Indian Foreign Service",
            "Central Group A and Group B services",
            "Policy, governance and public-administration career pathways"
        ],
        acceptedBy: ["UPSC", "Government of India civil services", "All India Services", "Central civil services"]
    },
    "Cybersecurity Certifications": {
        category: "cybersecurity-ethical-hacking",
        fullName: "Cybersecurity and Ethical Hacking Certification Routes",
        level: "Certificate / diploma / professional certification",
        mode: "Online, lab-based, proctored or institute-specific assessment",
        overview: "Cybersecurity certifications validate skills in networking, ethical hacking, security operations, cloud security, forensics and risk management.",
        eligibility: "Beginner certifications may be open after Class 12 or graduation. Advanced certifications may require IT/security experience, labs or prior credentials.",
        syllabus: ["Networking", "Linux and operating systems", "Security fundamentals", "Ethical hacking", "Threat analysis", "Digital forensics", "Cloud security"],
        examPattern: "Patterns vary widely. Some use MCQs, some use practical labs, some use online modules and some combine project work with proctored tests.",
        admissionOptions: [
            "Cybersecurity certificate programs",
            "Ethical hacking and penetration testing certifications",
            "Digital forensics and incident response courses",
            "Security operations, cloud security and network security pathways",
            "Cybersecurity specializations in BCA, B.Tech or diploma programs"
        ],
        acceptedBy: ["NIELIT and public skilling platforms", "Cybersecurity training providers", "Universities with cyber programs", "Employers recognizing security credentials"]
    },
    "IISER Aptitude Test": {
        category: "pure-sciences-research",
        fullName: "IISER Aptitude Test",
        level: "Undergraduate / integrated science",
        mode: "Computer-based test",
        frequency: "Usually once a year",
        overview: "The IISER Aptitude Test is used for admission to IISER science programs as notified by the IISER admissions portal.",
        eligibility: "Candidates need Class 12 or equivalent science eligibility and must satisfy the latest IISER admission criteria, subject requirements and category rules.",
        syllabus: ["Biology", "Chemistry", "Mathematics", "Physics"],
        examPattern: "The test assesses Class 11 and Class 12 level science across Biology, Chemistry, Mathematics and Physics. The exact question count, marks and counselling rules are published in the information brochure.",
        admissionOptions: [
            "BS-MS dual degree programs at IISERs",
            "Research-oriented undergraduate science education",
            "Integrated science pathways in biology, chemistry, mathematics, physics and interdisciplinary sciences",
            "IISER campus seat allotment based on rank, preferences and rules"
        ],
        acceptedBy: ["IISER Berhampur", "IISER Bhopal", "IISER Kolkata", "IISER Mohali", "IISER Pune", "IISER Thiruvananthapuram", "IISER Tirupati"]
    },
    "ITI Admissions": {
        category: "vocational-skills",
        fullName: "Industrial Training Institute Admissions",
        level: "Certificate / trade training",
        mode: "State counselling, merit or entrance depending on state",
        overview: "ITI admissions lead to trade-based technical training under the vocational training ecosystem. Processes are usually run by state skill/technical education departments.",
        eligibility: "Many trades are available after Class 8, Class 10 or Class 12 depending on trade and state rules. Age, reservation and domicile rules vary.",
        syllabus: ["Trade theory", "Workshop calculation", "Engineering drawing", "Practical trade skill", "Employability skills", "Safety"],
        examPattern: "Admission may be merit-based or counselling-based. Training includes practical assessment and trade tests as per the trade and training authority.",
        admissionOptions: [
            "Electrician, fitter, welder, machinist and mechanical trades",
            "Computer operator, electronics and IT trades",
            "Automotive, refrigeration, plumbing and construction trades",
            "Apprenticeship and industry entry pathways"
        ],
        acceptedBy: ["Government ITIs", "Private ITIs", "State skill departments", "DGT-aligned training ecosystem"]
    },
    "NCHM JEE": {
        category: "hospitality-tourism",
        fullName: "National Council for Hotel Management Joint Entrance Examination",
        level: "Undergraduate hospitality",
        mode: "Computer-based test",
        frequency: "Usually once a year",
        overview: "NCHM JEE is the national hotel-management entrance route for admission to hospitality and hotel-administration programs through NCHMCT and participating institutes.",
        eligibility: "Usually Class 12 or equivalent with English as a subject, plus age/category rules as notified for the admission year.",
        syllabus: ["Numerical ability", "Analytical aptitude", "Reasoning", "English language", "General knowledge", "Current affairs", "Service sector aptitude"],
        examPattern: "The exam is generally an objective computer-based test followed by counselling and institute allotment through the official admission process.",
        admissionOptions: [
            "B.Sc Hospitality and Hotel Administration",
            "Hospitality administration programs under NCHMCT-affiliated institutes",
            "Hotel operations, food production, front office and service pathways",
            "Culinary, tourism and guest-experience career routes"
        ],
        acceptedBy: ["NCHMCT-affiliated IHMs", "Participating hotel-management institutes", "Hospitality and hotel-administration programs"]
    },
    NDA: {
        category: "defence-public-services",
        fullName: "National Defence Academy and Naval Academy Examination",
        level: "Class 12 officer entry",
        mode: "Written examination followed by SSB interview and medical examination",
        frequency: "Usually twice a year as notified by UPSC",
        overview: "NDA/NA is conducted by UPSC for Class 12-level entry into National Defence Academy and Naval Academy officer-training routes.",
        eligibility: "Candidates must meet age, nationality, gender, marital status, education and physical/medical standards. Mathematics and Physics/Chemistry requirements apply for some wings as notified.",
        syllabus: ["Mathematics", "English", "General Knowledge", "Science", "History", "Geography", "Current events", "Officer aptitude"],
        examPattern: "The written exam includes Mathematics and General Ability Test papers. Shortlisted candidates attend SSB interview and medical examination before final merit.",
        admissionOptions: [
            "National Defence Academy officer training for Army, Navy and Air Force wings",
            "Naval Academy route where notified",
            "Armed forces officer career after training and commissioning"
        ],
        acceptedBy: ["National Defence Academy", "Indian Naval Academy", "UPSC defence entry process", "Indian Armed Forces"]
    },
    NEST: {
        category: "pure-sciences-research",
        fullName: "National Entrance Screening Test",
        level: "Undergraduate / integrated MSc",
        mode: "Computer-based test",
        frequency: "Usually once a year",
        overview: "NEST is used for admission to integrated science programs at NISER Bhubaneswar and UM-DAE CEBS Mumbai.",
        eligibility: "Candidates need Class 12 science eligibility and must meet age, marks, category and subject rules in the latest NEST brochure.",
        syllabus: ["Biology", "Chemistry", "Mathematics", "Physics"],
        examPattern: "The test covers core science subjects and uses the marking/section rules notified for the current year. Admission follows rank, seat availability and counselling rules.",
        admissionOptions: [
            "Integrated MSc programs at NISER Bhubaneswar",
            "Integrated MSc programs at UM-DAE CEBS Mumbai",
            "Research-oriented physics, chemistry, biology and mathematics pathways",
            "Science research careers leading toward postgraduate and doctoral study"
        ],
        acceptedBy: ["NISER Bhubaneswar", "UM-DAE CEBS Mumbai", "Participating science research programs"]
    },
    "NIMCET for MCA": {
        category: "computer-applications-it",
        fullName: "NIT MCA Common Entrance Test",
        level: "Postgraduate MCA",
        mode: "Computer-based test",
        frequency: "Usually once a year",
        overview: "NIMCET is the national-level entrance test for admission to MCA programs at participating NITs and some IIITs.",
        eligibility: "Candidates usually need a bachelor's degree with mathematics/statistics or a related requirement as notified, plus qualifying marks and category rules.",
        syllabus: ["Mathematics", "Analytical ability and logical reasoning", "Computer awareness", "General English"],
        examPattern: "NIMCET is a computer-based test. Admission is based on rank, choices and counselling rules for participating institutes.",
        admissionOptions: [
            "MCA programs at participating NITs",
            "MCA programs at participating IIITs where notified",
            "Software development, database, cloud, networking and IT career pathways",
            "Postgraduate computer applications education"
        ],
        acceptedBy: ["Participating NITs", "Participating IIITs", "MCA admission counselling"]
    },
    "NSQF Certifications": {
        category: "vocational-skills",
        fullName: "National Skills Qualification Framework Aligned Certifications",
        level: "Skill certificate levels",
        mode: "Training assessment, practical test or certification process",
        overview: "NSQF-aligned certifications organize skill qualifications by competency levels and learning outcomes across vocational sectors.",
        eligibility: "Eligibility depends on the qualification level, job role and training provider. Some routes are open after school; others require prior training or work experience.",
        syllabus: ["Job role competencies", "Practical skill tasks", "Safety", "Employability skills", "Trade theory", "Assessment standards"],
        examPattern: "Assessment may include theory, viva, practical demonstration, workplace assessment or digital testing depending on the qualification pack.",
        admissionOptions: [
            "Short-term skilling certificates",
            "Sector Skill Council job-role certifications",
            "B.Voc or diploma pathways with NSQF alignment",
            "Apprenticeship and employability-linked training"
        ],
        acceptedBy: ["Skill training providers", "Sector Skill Councils", "NSQF-aligned programs", "Employers using skill qualification levels"]
    },
    "Polytechnic Entrance Tests": {
        category: "vocational-skills",
        fullName: "State Polytechnic Entrance and Diploma Admission Tests",
        level: "Diploma after Class 10 or Class 12",
        mode: "State entrance, merit list or counselling depending on state",
        overview: "Polytechnic entrance tests and counselling routes are used for admission into diploma engineering, technology and applied technical programs.",
        eligibility: "Usually Class 10 with mathematics and science for first-year diploma entry; Class 12 or ITI/diploma rules may apply for lateral entry as notified by each state.",
        syllabus: ["Mathematics", "Science", "Reasoning", "English", "General aptitude"],
        examPattern: "Pattern varies by state. Some states conduct objective entrance tests, while others use qualifying-exam merit and counselling.",
        admissionOptions: [
            "Diploma in civil, mechanical, electrical, electronics, computer and allied engineering",
            "Diploma in pharmacy or applied technical programs where offered",
            "Lateral-entry pathways toward B.Tech/B.E.",
            "State government and private polytechnic college admission"
        ],
        acceptedBy: ["State polytechnic colleges", "Government polytechnics", "Private diploma institutes", "State technical education boards"]
    },
    "SSC Exams": {
        category: "defence-public-services",
        fullName: "Staff Selection Commission Examinations",
        level: "Class 10 / Class 12 / graduate recruitment depending on exam",
        mode: "Computer-based tests with skill, physical or document stages where applicable",
        frequency: "Multiple exams across the year as notified by SSC",
        overview: "SSC conducts central government recruitment examinations such as CGL, CHSL, MTS, JE, GD Constable, Stenographer and Selection Post.",
        eligibility: "Eligibility depends on the exam. Routes may require Class 10, Class 12, graduation, technical diploma/degree, age limits and physical standards for some posts.",
        syllabus: ["General Intelligence and Reasoning", "Quantitative Aptitude", "English", "General Awareness", "Subject knowledge for technical posts"],
        examPattern: "SSC exams generally use computer-based tiers. Some posts include descriptive papers, skill tests, typing tests, physical tests, medical tests and document verification.",
        admissionOptions: [
            "Central government clerical, assistant and inspector-level posts through CGL/CHSL/MTS routes",
            "Junior Engineer and technical recruitment routes",
            "Constable GD and other uniformed-force recruitment routes",
            "Stenographer, translator and selection-post recruitment pathways"
        ],
        acceptedBy: ["Staff Selection Commission", "Central government departments", "CAPFs and other notified organizations", "Technical and non-technical government posts"]
    },
    "State Pharmacy Entrance": {
        category: "medicine",
        fullName: "State Pharmacy Entrance and Counselling Routes",
        level: "Undergraduate / postgraduate pharmacy depending on state",
        mode: "State entrance, merit list or counselling depending on authority",
        overview: "State pharmacy entrance routes are used for B.Pharm, D.Pharm, Pharm.D, M.Pharm and allied pharmacy admissions in state institutions and participating private colleges.",
        eligibility: "Eligibility varies by course. B.Pharm and Pharm.D routes commonly require Class 12 with science subjects, while M.Pharm requires a pharmacy degree and may use GPAT or state criteria.",
        syllabus: ["Physics", "Chemistry", "Biology or Mathematics", "Pharmacy basics for PG routes", "State counselling rules"],
        examPattern: "Some states use entrance tests and others use merit/counselling. Students should check the current state pharmacy admission authority and target college.",
        admissionOptions: [
            "B.Pharm",
            "D.Pharm",
            "Pharm.D",
            "M.Pharm where state counselling applies",
            "State pharmacy college admissions"
        ],
        acceptedBy: ["State pharmacy colleges", "Private pharmacy institutes", "State counselling authorities", "Participating universities"]
    },
    "State Polytechnic Entrance": {
        category: "vocational-skills",
        fullName: "State Polytechnic Entrance",
        level: "Diploma after Class 10 or Class 12",
        mode: "State entrance, merit list or counselling depending on state",
        overview: "State Polytechnic Entrance routes are used for admission to diploma engineering, technology and applied technical programs through state technical education boards.",
        eligibility: "Usually Class 10 with mathematics and science for first-year diploma entry. Class 12, ITI or diploma rules may apply for lateral-entry routes.",
        syllabus: ["Mathematics", "Science", "Reasoning", "English", "General aptitude"],
        examPattern: "Pattern varies by state. It may be an objective entrance test or a merit/counselling process based on qualifying examination marks.",
        admissionOptions: [
            "Diploma engineering programs",
            "Applied technical diploma programs",
            "Government and private polytechnic admissions",
            "Lateral-entry pathways to B.Tech/B.E. where allowed"
        ],
        acceptedBy: ["State polytechnics", "Government diploma colleges", "Private polytechnic institutes", "State technical education boards"]
    },
    "State Agriculture Entrance Tests": {
        category: "agriculture-environment",
        fullName: "State Agriculture University Entrance Tests",
        level: "Undergraduate / postgraduate agriculture",
        mode: "State entrance, university entrance, CUET/ICAR route or counselling depending on state",
        overview: "State agriculture entrance tests and counselling processes admit students to agriculture, horticulture, forestry, fisheries, dairy, food technology and allied programs.",
        eligibility: "Usually Class 12 with science/agriculture subjects for undergraduate programs. State domicile, category, marks and subject rules vary.",
        syllabus: ["Physics", "Chemistry", "Biology", "Mathematics", "Agriculture", "General aptitude"],
        examPattern: "State patterns vary. Students should check the target state agriculture university or counselling authority for subject choice, marks and counselling rules.",
        admissionOptions: [
            "B.Sc Agriculture and allied science programs",
            "Horticulture, forestry, fisheries and dairy technology programs",
            "Food technology and agricultural engineering pathways where offered",
            "State agriculture university and affiliated college admissions"
        ],
        acceptedBy: ["State agricultural universities", "Agriculture colleges", "Horticulture and forestry colleges", "Food and dairy technology institutes"]
    },
    "State PSC": {
        category: "humanities-social-sciences",
        fullName: "State Public Service Commission Examinations",
        level: "Graduate recruitment",
        mode: "Prelims, mains and interview or state-notified pattern",
        overview: "State PSC examinations recruit officers and staff for state administrative, police, revenue, education and allied services.",
        eligibility: "Usually graduation for state civil service exams, plus age, domicile/language/category rules as notified by the state commission.",
        syllabus: ["State-specific general studies", "Indian polity", "History", "Geography", "Economy", "Current affairs", "Reasoning", "Optional subjects where applicable"],
        examPattern: "Most state PSC routes include prelims, mains and interview, but exact papers, language requirements and marking rules vary by state.",
        admissionOptions: [
            "State administrative services",
            "State police and revenue services",
            "State education, cooperative, labour or allied services",
            "Local governance and public administration careers"
        ],
        acceptedBy: ["State Public Service Commissions", "State government departments", "State civil services"]
    },
    "State Public Service Exams": {
        category: "humanities-social-sciences",
        fullName: "State Public Service Examinations",
        level: "Graduate recruitment",
        mode: "State-notified recruitment examination",
        overview: "State public service exams are conducted by individual state commissions for state government services and administrative roles.",
        eligibility: "Usually graduation, with state-specific age, language, domicile and reservation rules. Students must read the exact state notification.",
        syllabus: ["State current affairs", "Indian and state history", "Polity", "Geography", "Economy", "General science", "Aptitude"],
        examPattern: "Pattern varies by state, but commonly includes preliminary screening, descriptive mains and interview/personality test.",
        admissionOptions: [
            "State civil service officer roles",
            "State police, revenue and administrative services",
            "State departmental officer posts",
            "Policy, governance and district-administration pathways"
        ],
        acceptedBy: ["State PSCs", "State government departments", "Public administration services"]
    },
    "UPSC CSE": {
        category: "humanities-social-sciences",
        fullName: "Union Public Service Commission Civil Services Examination",
        level: "Graduate recruitment",
        mode: "Prelims, mains and personality test",
        frequency: "Usually once a year",
        overview: "UPSC CSE is the national civil services examination for IAS, IPS, IFS and other central services. It is one of India's major public-service recruitment routes.",
        eligibility: "Candidates usually need a bachelor's degree and must meet UPSC rules on age, attempts, nationality and category relaxation.",
        syllabus: ["General Studies", "CSAT", "Essay", "Indian heritage and history", "Governance", "Economy", "Environment", "Ethics", "Optional subject"],
        examPattern: "The exam has objective prelims, descriptive mains and personality test. Final allocation depends on total marks, service preference, rank, category and vacancies.",
        admissionOptions: [
            "Indian Administrative Service",
            "Indian Police Service",
            "Indian Foreign Service",
            "Indian Revenue Service and other central services",
            "Policy, governance, diplomacy and public administration careers"
        ],
        acceptedBy: ["UPSC", "Government of India", "All India Services", "Central civil services"]
    }
});

const domains = readJSON("careers.json").domains || [];
const careersByExam = new Map();
const examNames = new Set();

domains.forEach((domain) => {
    const detailsFile = domain.file.replace(".json", "-details.json");
    const details = readJSON(detailsFile);

    (details.careers || []).forEach((career) => {
        (career.entranceExams || []).forEach((examName) => {
            examNames.add(examName);

            if (!careersByExam.has(examName)) {
                careersByExam.set(examName, []);
            }

            careersByExam.get(examName).push({
                id: career.id,
                name: career.name,
                domainId: domain.id,
                domainName: domain.name,
                href: `details.html?domain=${domain.id}&career=${career.id}`
            });
        });
    });
});

additionalExamNames.forEach(name => examNames.add(name));

const exams = [...examNames].sort((a, b) => a.localeCompare(b)).map((name) => {
    const override = overrides[name] || {};
    const category = override.category || "general";
    const template = templates[category] || templates.general;
    const relatedCareers = careersByExam.get(name) || [];

    const exam = {
        id: slugify(name),
        name,
        fullName: override.fullName || name,
        category,
        domain: domainLabels[category] || "General",
        level: override.level || template.level,
        mode: override.mode || "Varies by exam/session",
        frequency: override.frequency || "Usually once a year or as announced by the conducting body",
        officialWebsite: override.officialWebsite || officialWebsites[name] || "",
        overview: override.overview || `${name} ${template.overview}`,
        eligibility: override.eligibility || template.eligibility,
        syllabus: override.syllabus || template.subjects,
        examPattern: override.examPattern || template.pattern,
        admissionOptions: override.admissionOptions || template.admissionOptions,
        applicationProcess: override.applicationProcess || [
            "Check the latest official notification.",
            "Confirm eligibility for the selected course or institution.",
            "Register online and fill the application form.",
            "Upload required documents and pay the application fee.",
            "Download admit card and follow exam-day instructions."
        ],
        preparationTips: override.preparationTips || [
            "Understand the latest syllabus and pattern before starting.",
            "Make a weekly study plan with revision slots.",
            "Solve previous papers and mock tests.",
            "Track mistakes and revise weak topics regularly.",
            "Check official updates before relying on dates or rules."
        ],
        acceptedBy: override.acceptedBy || template.acceptedBy,
        relatedCareers: relatedCareers.slice(0, 12)
    };

    return exam;
});

writeJSON("exam-details.json", { exams });

writeJSON("exams.json", {
    exams: exams.map(exam => ({
        id: exam.id,
        name: exam.name,
        fullName: exam.fullName,
        category: exam.category,
        domain: exam.domain,
        level: exam.level,
        mode: exam.mode,
        officialWebsite: exam.officialWebsite,
        description: exam.overview
    }))
});

console.log(`Completed ${exams.length} exams.`);
