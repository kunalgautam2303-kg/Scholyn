const fs = require("fs");
const https = require("https");
const path = require("path");

const dataDir = path.join(__dirname, "..", "data");

const SOURCE_URLS = {
    ugcAutonomousColleges: "https://www.ugc.gov.in/colleges/Autonomous_Colleges_list",
    nmcMbbsColleges: "https://www.nmc.org.in/information-desk/for-students-to-study-in-india/list-of-college-teaching-mbbs/",
    nmcMbbsCollegeApi: "https://www.nmc.org.in/MCIRest/open/getDataFromService?service=getAllUgColleges",
    aicteApprovedInstitutions: "https://www.aicte.gov.in/sites/default/files/approval/2025-26/Groupwise-List%20of%20Institutions_compressed.pdf",
    ugcUniversityDetails: "https://www.ugc.gov.in/universitydetails/university"
};

const writeJSON = (fileName, data) => {
    fs.mkdirSync(dataDir, { recursive: true });
    const isLargeGeneratedFile = ["universities.json", "university-details.json"].includes(fileName);
    fs.writeFileSync(
        path.join(dataDir, fileName),
        `${JSON.stringify(data, null, isLargeGeneratedFile ? 0 : 2)}\n`,
        "utf8"
    );
};

const readJSONIfExists = (fileName) => {
    const filePath = path.join(dataDir, fileName);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
};

const slugify = (value) => String(value)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const titleCase = (value) => String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, letter => letter.toUpperCase())
    .replace(/\bAnd\b/g, "and")
    .replace(/\bOf\b/g, "of")
    .replace(/\bFor\b/g, "for");

const decodeHTML = (value) => String(value || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&ldquo;/g, "\"")
    .replace(/&rdquo;/g, "\"")
    .replace(/&ndash;/g, "-")
    .replace(/&mdash;/g, "-")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u201c\u201d]/g, "\"")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cleanName = (value) => decodeHTML(value)
    .replace(/^[A-Z]{2}\/\d+\/[A-Z]\/\d+:\s*/i, "")
    .replace(/\s*-\s*\d{3}\s?\d{3}\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();

const cleanWebsite = (value) => {
    const website = String(value || "").trim();
    if (!website || website.toLowerCase() === "n/a") return "";
    if (/^https?:\/\//i.test(website)) return website;
    if (/^[\w.-]+\.[a-z]{2,}/i.test(website)) return `https://${website}`;
    return "";
};

const streamTemplates = {
    Engineering: [
        ["UG", "B.Tech / B.E.", "4 years", "Class 12 PCM; entrance/merit route as notified"],
        ["PG", "M.Tech / M.E.", "2 years", "Relevant bachelor's degree; GATE/institute criteria"],
        ["Doctoral", "Ph.D. Engineering / Technology", "3-6 years", "Relevant master's degree; institute selection"]
    ],
    Science: [
        ["UG", "B.Sc / BS Programs", "3-4 years", "Class 12 with relevant science subjects"],
        ["PG", "M.Sc Programs", "2 years", "Relevant bachelor's degree"],
        ["Doctoral", "Ph.D. Science / Research", "3-6 years", "Relevant master's degree; institute selection"]
    ],
    Medicine: [
        ["UG", "MBBS / Allied Health Programs", "4-5.5 years", "Class 12 PCB; NEET UG or notified route"],
        ["PG", "MD / MS / PG Medical Programs", "3 years", "MBBS or relevant degree; NEET PG/INI-CET where applicable"],
        ["Allied", "Nursing / Pharmacy / Paramedical Programs", "2-4 years", "Class 12 PCB or course-specific eligibility"]
    ],
    Management: [
        ["UG", "BBA / BMS / Integrated Management", "3-5 years", "Class 12; entrance/merit route varies"],
        ["PG", "MBA / PGDM", "2 years", "Graduation; CAT/XAT/GMAT/institute route"],
        ["Executive", "Executive Management Programs", "Variable", "Graduation plus work experience where required"]
    ],
    Law: [
        ["UG", "BA LL.B. / BBA LL.B.", "5 years", "Class 12; CLAT/AILET/state or institute route"],
        ["UG", "LL.B.", "3 years", "Graduation; university/institute route"],
        ["PG", "LL.M.", "1-2 years", "LL.B. degree; entrance/merit route varies"]
    ],
    Design: [
        ["UG", "B.Des / Design Foundation Programs", "4 years", "Class 12; design aptitude/portfolio route"],
        ["PG", "M.Des / Design Specializations", "2 years", "Relevant bachelor's degree; CEED/institute route"],
        ["Diploma", "Design Diploma / Certificate", "Variable", "Course-specific eligibility"]
    ],
    Arts: [
        ["UG", "BA / Liberal Arts Programs", "3-4 years", "Class 12; merit/entrance route varies"],
        ["PG", "MA Programs", "2 years", "Relevant bachelor's degree"],
        ["Doctoral", "Ph.D. Humanities / Social Sciences", "3-6 years", "Relevant master's degree"]
    ],
    Commerce: [
        ["UG", "B.Com / BBA / Economics", "3-4 years", "Class 12; merit/entrance route varies"],
        ["PG", "M.Com / Economics / Finance", "2 years", "Relevant bachelor's degree"],
        ["Professional", "Finance / Accounting Certifications", "Variable", "Course-specific eligibility"]
    ],
    Architecture: [
        ["UG", "B.Arch / B.Planning", "4-5 years", "Class 12 with Mathematics; NATA/JEE Paper 2 where applicable"],
        ["PG", "M.Arch / Planning", "2 years", "Relevant bachelor's degree"],
        ["Doctoral", "Ph.D. Built Environment", "3-6 years", "Relevant master's degree"]
    ],
    Education: [
        ["UG", "Teacher Education / Education Studies", "2-4 years", "Class 12 or graduation depending on program"],
        ["PG", "M.Ed / MA Education", "2 years", "Relevant bachelor's degree"],
        ["Research", "Ph.D. Education", "3-6 years", "Relevant master's degree"]
    ],
    Media: [
        ["UG", "Journalism / Film / Communication Programs", "3-4 years", "Class 12; entrance/portfolio route varies"],
        ["PG", "Mass Communication / Media Studies", "2 years", "Relevant bachelor's degree"],
        ["Diploma", "Film / Media Diploma", "Variable", "Course-specific eligibility"]
    ],
    Pharmacy: [
        ["Diploma", "D.Pharm", "2 years", "Class 12 with Physics, Chemistry and Biology/Mathematics as notified"],
        ["UG", "B.Pharm", "4 years", "Class 12 science; state/university/pharmacy entrance route varies"],
        ["PG", "M.Pharm", "2 years", "B.Pharm; GPAT/institute route where applicable"]
    ],
    Nursing: [
        ["UG", "B.Sc Nursing", "4 years", "Class 12 PCB and English; NEET/state/institute route as notified"],
        ["Diploma", "GNM / Nursing Diploma", "3 years", "Class 12 with required subjects as notified"],
        ["PG", "M.Sc Nursing", "2 years", "B.Sc Nursing or equivalent with required registration/experience"]
    ],
    Dental: [
        ["UG", "BDS", "5 years", "Class 12 PCB and English; NEET UG route"],
        ["PG", "MDS", "3 years", "BDS; NEET MDS route"],
        ["Diploma", "Dental Hygiene / Dental Mechanics", "Variable", "Course-specific eligibility"]
    ],
    Agriculture: [
        ["UG", "B.Sc Agriculture / Allied Agriculture", "4 years", "Class 12 science/agriculture; ICAR/state/university route varies"],
        ["PG", "M.Sc Agriculture / Allied Specializations", "2 years", "Relevant bachelor's degree"],
        ["Doctoral", "Ph.D. Agriculture / Allied Sciences", "3-6 years", "Relevant master's degree"]
    ],
    "Computer Applications": [
        ["UG", "BCA / B.Sc Computer Science", "3-4 years", "Class 12; mathematics/computer criteria vary"],
        ["PG", "MCA / M.Sc Computer Science", "2 years", "Relevant bachelor's degree; NIMCET/university route where applicable"],
        ["Diploma", "Computer Applications Diploma", "Variable", "Course-specific eligibility"]
    ],
    Polytechnic: [
        ["Diploma", "Engineering Diploma", "3 years", "Class 10 or Class 12 as per state technical board rules"],
        ["Lateral Entry", "Diploma to B.Tech Lateral Entry", "3 years", "Diploma with required marks; state/institute route"],
        ["Certificate", "Technical Certificate Programs", "Variable", "Course-specific eligibility"]
    ]
};

const examByStream = {
    Engineering: ["JEE Main", "JEE Advanced", "GATE", "Institute Entrance"],
    Science: ["CUET", "IISER Aptitude Test", "NEST", "Institute Entrance"],
    Medicine: ["NEET UG", "NEET PG", "INI-CET", "Institute Entrance"],
    Management: ["CAT", "XAT", "GMAT", "CMAT", "Institute Entrance"],
    Law: ["CLAT", "AILET", "LSAT India", "Institute Entrance"],
    Design: ["UCEED", "CEED", "NID DAT", "NIFT Entrance", "Institute Entrance"],
    Arts: ["CUET", "University Entrance Tests", "Institute Entrance"],
    Commerce: ["CUET", "CA Foundation", "IPMAT", "Institute Entrance"],
    Architecture: ["NATA", "JEE Main Paper 2", "Institute Entrance"],
    Education: ["CUET", "CTET", "NET/JRF", "University Entrance Tests"],
    Media: ["CUET", "IIMC Entrance", "Institute Entrance"],
    Pharmacy: ["GPAT", "State Pharmacy Entrance", "Institute Entrance"],
    Nursing: ["NEET UG", "AIIMS Nursing", "State Nursing Entrance", "Institute Entrance"],
    Dental: ["NEET UG", "NEET MDS", "Institute Entrance"],
    Agriculture: ["ICAR AIEEA", "CUET", "State Agriculture Entrance", "Institute Entrance"],
    "Computer Applications": ["CUET", "NIMCET", "University Entrance Tests", "Institute Entrance"],
    Polytechnic: ["State Polytechnic Entrance", "Institute Entrance"]
};

const institutions = [
    ["iisc-bengaluru", "Indian Institute of Science", "Deemed University", "Bengaluru", "Karnataka", "https://iisc.ac.in/", "https://iisc.ac.in/admissions/", ["Science", "Engineering"], "Research university known for science, engineering and advanced research."],
    ["iit-madras", "Indian Institute of Technology Madras", "Institute of National Importance", "Chennai", "Tamil Nadu", "https://www.iitm.ac.in/", "https://admissions.iitm.ac.in/", ["Engineering", "Science", "Management"], "IIT known for engineering, technology, research, online degrees and innovation."],
    ["iit-delhi", "Indian Institute of Technology Delhi", "Institute of National Importance", "New Delhi", "Delhi", "https://home.iitd.ac.in/", "https://home.iitd.ac.in/admission.php", ["Engineering", "Science", "Design", "Management"], "IIT offering engineering, sciences, design, management and doctoral programs."],
    ["iit-bombay", "Indian Institute of Technology Bombay", "Institute of National Importance", "Mumbai", "Maharashtra", "https://www.iitb.ac.in/", "https://www.iitb.ac.in/en/education/admissions", ["Engineering", "Science", "Design", "Management"], "IIT with strong engineering, design, science, research and entrepreneurship ecosystem."],
    ["iit-kanpur", "Indian Institute of Technology Kanpur", "Institute of National Importance", "Kanpur", "Uttar Pradesh", "https://www.iitk.ac.in/", "https://www.iitk.ac.in/doaa/admissions", ["Engineering", "Science", "Management"], "IIT known for engineering, sciences, aerospace, computing and research."],
    ["iit-kharagpur", "Indian Institute of Technology Kharagpur", "Institute of National Importance", "Kharagpur", "West Bengal", "https://www.iitkgp.ac.in/", "https://www.iitkgp.ac.in/admission", ["Engineering", "Science", "Law", "Management", "Architecture"], "Large IIT offering engineering, architecture, law, management and research programs."],
    ["iit-roorkee", "Indian Institute of Technology Roorkee", "Institute of National Importance", "Roorkee", "Uttarakhand", "https://www.iitr.ac.in/", "https://www.iitr.ac.in/admissions/", ["Engineering", "Science", "Architecture", "Management"], "Historic IIT with engineering, architecture, sciences and management programs."],
    ["iit-guwahati", "Indian Institute of Technology Guwahati", "Institute of National Importance", "Guwahati", "Assam", "https://www.iitg.ac.in/", "https://www.iitg.ac.in/acad/admission/", ["Engineering", "Science", "Design"], "IIT with engineering, design, science and research programs."],
    ["iit-hyderabad", "Indian Institute of Technology Hyderabad", "Institute of National Importance", "Hyderabad", "Telangana", "https://www.iith.ac.in/", "https://www.iith.ac.in/academics/admissions/", ["Engineering", "Science", "Design"], "IIT known for engineering, technology, design and interdisciplinary research."],
    ["iit-bhu", "Indian Institute of Technology (BHU) Varanasi", "Institute of National Importance", "Varanasi", "Uttar Pradesh", "https://www.iitbhu.ac.in/", "https://www.iitbhu.ac.in/admissions", ["Engineering", "Science"], "IIT in Varanasi offering engineering, sciences and research programs."],
    ["nit-trichy", "National Institute of Technology Tiruchirappalli", "Institute of National Importance", "Tiruchirappalli", "Tamil Nadu", "https://www.nitt.edu/", "https://www.nitt.edu/home/admissions/", ["Engineering", "Science", "Management", "Architecture"], "NIT known for engineering, architecture, science and management programs."],
    ["nit-surathkal", "National Institute of Technology Karnataka Surathkal", "Institute of National Importance", "Surathkal", "Karnataka", "https://www.nitk.ac.in/", "https://www.nitk.ac.in/admissions", ["Engineering", "Science", "Management"], "NIT offering engineering, science, management and research programs."],
    ["nit-warangal", "National Institute of Technology Warangal", "Institute of National Importance", "Warangal", "Telangana", "https://www.nitw.ac.in/", "https://www.nitw.ac.in/admissions", ["Engineering", "Science", "Management"], "NIT with undergraduate, postgraduate and doctoral programs in engineering and sciences."],
    ["iiit-hyderabad", "International Institute of Information Technology Hyderabad", "Deemed University", "Hyderabad", "Telangana", "https://www.iiit.ac.in/", "https://ugadmissions.iiit.ac.in/", ["Engineering", "Science"], "Technology institute focused on computer science, electronics, AI and research."],
    ["iiit-delhi", "Indraprastha Institute of Information Technology Delhi", "State University", "New Delhi", "Delhi", "https://www.iiitd.ac.in/", "https://www.iiitd.ac.in/admission", ["Engineering", "Science"], "Delhi state university focused on computer science, electronics, data and design-linked technology."],
    ["dtu", "Delhi Technological University", "State University", "New Delhi", "Delhi", "https://dtu.ac.in/", "https://dtu.ac.in/Web/Admission/", ["Engineering", "Design", "Management"], "State technical university offering engineering, design, management and research programs."],
    ["nsut", "Netaji Subhas University of Technology", "State University", "New Delhi", "Delhi", "https://www.nsut.ac.in/", "https://www.nsut.ac.in/en/admissions", ["Engineering", "Management"], "Technical university in Delhi offering engineering, management and doctoral programs."],
    ["bits-pilani", "Birla Institute of Technology and Science Pilani", "Deemed University", "Pilani", "Rajasthan", "https://www.bits-pilani.ac.in/", "https://www.bitsadmission.com/", ["Engineering", "Science", "Management"], "Deemed university with Pilani, Goa, Hyderabad and Dubai campuses."],
    ["vit-vellore", "Vellore Institute of Technology", "Deemed University", "Vellore", "Tamil Nadu", "https://vit.ac.in/", "https://viteee.vit.ac.in/", ["Engineering", "Science", "Management", "Design"], "Private deemed university offering engineering, sciences, management and design-linked programs."],
    ["srmist", "SRM Institute of Science and Technology", "Deemed University", "Chennai", "Tamil Nadu", "https://www.srmist.edu.in/", "https://applications.srmist.edu.in/", ["Engineering", "Medicine", "Science", "Management", "Design"], "Deemed university offering engineering, medicine, sciences, management and liberal programs."],
    ["manipal-academy", "Manipal Academy of Higher Education", "Deemed University", "Manipal", "Karnataka", "https://www.manipal.edu/", "https://www.manipal.edu/mu/admission.html", ["Medicine", "Engineering", "Management", "Design", "Arts"], "Deemed university with health sciences, engineering, management, design and humanities programs."],
    ["amity-university", "Amity University", "Private University", "Noida", "Uttar Pradesh", "https://www.amity.edu/", "https://www.amity.edu/admission-procedure.aspx", ["Engineering", "Management", "Law", "Design", "Arts", "Science", "Media"], "Private university group offering multidisciplinary programs across campuses."],
    ["lovely-professional-university", "Lovely Professional University", "Private University", "Phagwara", "Punjab", "https://www.lpu.in/", "https://www.lpu.in/admission/", ["Engineering", "Management", "Law", "Design", "Science", "Arts", "Commerce"], "Private university offering multidisciplinary undergraduate, postgraduate and doctoral programs."],
    ["ashoka-university", "Ashoka University", "Private University", "Sonipat", "Haryana", "https://www.ashoka.edu.in/", "https://www.ashoka.edu.in/admissions/", ["Arts", "Science", "Economics", "Computer Science"], "Private liberal arts and sciences university with interdisciplinary undergraduate and postgraduate programs."],
    ["shiv-nadar-university", "Shiv Nadar University", "Private University", "Greater Noida", "Uttar Pradesh", "https://snu.edu.in/", "https://snu.edu.in/admissions/", ["Engineering", "Science", "Arts", "Management"], "Research-focused private university offering engineering, sciences, humanities and management programs."],
    ["op-jindal-global-university", "O.P. Jindal Global University", "Private University", "Sonipat", "Haryana", "https://jgu.edu.in/", "https://jgu.edu.in/admissions/", ["Law", "Management", "Arts", "International Relations"], "Private university known for law, public policy, international affairs, liberal arts and management."],
    ["university-of-delhi", "University of Delhi", "Central University", "New Delhi", "Delhi", "https://www.du.ac.in/", "https://admission.uod.ac.in/", ["Arts", "Science", "Commerce", "Management", "Law", "Education"], "Central university with colleges offering undergraduate, postgraduate and doctoral programs."],
    ["jnu", "Jawaharlal Nehru University", "Central University", "New Delhi", "Delhi", "https://www.jnu.ac.in/", "https://jnuee.jnu.ac.in/", ["Arts", "Science", "International Relations", "Language"], "Central university known for social sciences, languages, sciences and research."],
    ["bhu", "Banaras Hindu University", "Central University", "Varanasi", "Uttar Pradesh", "https://www.bhu.ac.in/", "https://bhu.ac.in/Site/UnitHomeTemplate/1_3258_6702_Main-Site-Admission", ["Arts", "Science", "Medicine", "Engineering", "Law", "Commerce"], "Central university offering broad programs including arts, sciences, medicine, engineering and law."],
    ["jamia-millia-islamia", "Jamia Millia Islamia", "Central University", "New Delhi", "Delhi", "https://jmi.ac.in/", "https://admission.jmi.ac.in/", ["Arts", "Science", "Engineering", "Law", "Education", "Media"], "Central university offering multidisciplinary education, research and professional programs."],
    ["amu", "Aligarh Muslim University", "Central University", "Aligarh", "Uttar Pradesh", "https://www.amu.ac.in/", "https://amucontrollerexams.com/", ["Arts", "Science", "Medicine", "Engineering", "Law", "Commerce"], "Central university offering arts, sciences, medicine, engineering, law and professional programs."],
    ["university-of-hyderabad", "University of Hyderabad", "Central University", "Hyderabad", "Telangana", "https://uohyd.ac.in/", "https://acad.uohyd.ac.in/", ["Science", "Arts", "Management", "Media"], "Central university known for postgraduate education, research and interdisciplinary programs."],
    ["university-of-calcutta", "University of Calcutta", "State University", "Kolkata", "West Bengal", "https://www.caluniv.ac.in/", "https://www.caluniv.ac.in/admission/Admission.html", ["Arts", "Science", "Commerce", "Law", "Education"], "State university offering undergraduate, postgraduate, research and affiliated-college programs."],
    ["university-of-mumbai", "University of Mumbai", "State University", "Mumbai", "Maharashtra", "https://mu.ac.in/", "https://mu.ac.in/admission", ["Arts", "Science", "Commerce", "Law", "Management"], "State university with a large affiliated college network and broad academic programs."],
    ["university-of-madras", "University of Madras", "State University", "Chennai", "Tamil Nadu", "https://www.unom.ac.in/", "https://www.unom.ac.in/index.php?route=admission/admission", ["Arts", "Science", "Commerce", "Management", "Education"], "State university offering postgraduate, research and affiliated-college programs."],
    ["panjab-university", "Panjab University", "State University", "Chandigarh", "Chandigarh", "https://puchd.ac.in/", "https://admissions.puchd.ac.in/", ["Arts", "Science", "Commerce", "Law", "Management"], "Public university with arts, sciences, law, management and professional programs."],
    ["university-of-rajasthan", "University of Rajasthan", "State University", "Jaipur", "Rajasthan", "https://www.uniraj.ac.in/", "https://www.uniraj.ac.in/index.php?mid=192", ["Arts", "Science", "Commerce", "Law", "Management", "Education"], "State university in Jaipur offering undergraduate, postgraduate, doctoral and affiliated-college programs."],
    ["savitribai-phule-pune-university", "Savitribai Phule Pune University", "State University", "Pune", "Maharashtra", "https://www.unipune.ac.in/", "https://campus.unipune.ac.in/CCEP/Login.aspx", ["Arts", "Science", "Commerce", "Management", "Education"], "State university offering academic and research programs across many departments and affiliated colleges."],
    ["anna-university", "Anna University", "State University", "Chennai", "Tamil Nadu", "https://www.annauniv.edu/", "https://cfa.annauniv.edu/cfa/", ["Engineering", "Architecture", "Science", "Management"], "Technical state university known for engineering, technology, architecture and affiliated colleges."],
    ["osmania-university", "Osmania University", "State University", "Hyderabad", "Telangana", "https://www.osmania.ac.in/", "https://www.osmania.ac.in/admissions.php", ["Arts", "Science", "Commerce", "Law", "Engineering", "Management"], "State university offering multidisciplinary programs and a large affiliated-college ecosystem."],
    ["gujarat-university", "Gujarat University", "State University", "Ahmedabad", "Gujarat", "https://www.gujaratuniversity.ac.in/", "https://oas2023.guadmissions.in/", ["Arts", "Science", "Commerce", "Law", "Management"], "State university offering undergraduate, postgraduate, professional and research programs."],
    ["christ-university", "Christ University", "Deemed University", "Bengaluru", "Karnataka", "https://christuniversity.in/", "https://christuniversity.in/admission-all", ["Arts", "Science", "Commerce", "Management", "Law", "Media"], "Deemed university known for commerce, management, humanities, sciences, law and media programs."],
    ["symbiosis-international", "Symbiosis International", "Deemed University", "Pune", "Maharashtra", "https://siu.edu.in/", "https://siu.edu.in/admissions.php", ["Management", "Law", "Design", "Media", "Arts", "Science"], "Deemed university group offering management, law, design, media, health and liberal programs."],
    ["nmims", "SVKM's Narsee Monjee Institute of Management Studies", "Deemed University", "Mumbai", "Maharashtra", "https://www.nmims.edu/", "https://www.nmims.edu/admissions", ["Management", "Engineering", "Commerce", "Law", "Design"], "Deemed university known for management, commerce, engineering, law and design-linked programs."],
    ["iim-ahmedabad", "Indian Institute of Management Ahmedabad", "Institute of National Importance", "Ahmedabad", "Gujarat", "https://www.iima.ac.in/", "https://www.iima.ac.in/academics/admissions", ["Management"], "IIM known for postgraduate, doctoral and executive management education."],
    ["iim-bangalore", "Indian Institute of Management Bangalore", "Institute of National Importance", "Bengaluru", "Karnataka", "https://www.iimb.ac.in/", "https://www.iimb.ac.in/programmes", ["Management"], "IIM offering management, entrepreneurship, public policy and doctoral programs."],
    ["iim-calcutta", "Indian Institute of Management Calcutta", "Institute of National Importance", "Kolkata", "West Bengal", "https://www.iimcal.ac.in/", "https://www.iimcal.ac.in/programs", ["Management"], "IIM known for management, finance, analytics, doctoral and executive programs."],
    ["xlri", "XLRI Xavier School of Management", "Private Institute", "Jamshedpur", "Jharkhand", "https://xlri.ac.in/", "https://xlri.ac.in/admissions/", ["Management"], "Management institute known for business management, human resources and executive programs."],
    ["aiims-delhi", "All India Institute of Medical Sciences Delhi", "Institute of National Importance", "New Delhi", "Delhi", "https://www.aiims.edu/", "https://www.aiimsexams.ac.in/", ["Medicine", "Science"], "Medical institute offering MBBS, postgraduate, super-specialty, nursing and research programs."],
    ["cmc-vellore", "Christian Medical College Vellore", "Private College", "Vellore", "Tamil Nadu", "https://www.cmch-vellore.edu/", "https://admissions.cmcvellore.ac.in/", ["Medicine"], "Medical college and hospital offering medical, nursing, allied health and postgraduate programs."],
    ["jipmer", "Jawaharlal Institute of Postgraduate Medical Education and Research", "Institute of National Importance", "Puducherry", "Puducherry", "https://jipmer.edu.in/", "https://jipmer.edu.in/academic/admission", ["Medicine"], "Medical institute offering undergraduate, postgraduate, nursing, allied and research programs."],
    ["kgmu", "King George's Medical University", "State University", "Lucknow", "Uttar Pradesh", "https://www.kgmu.org/", "https://www.kgmu.org/admission.php", ["Medicine"], "Medical university offering medical, dental, nursing, paramedical and postgraduate programs."],
    ["nlsiu", "National Law School of India University", "State University", "Bengaluru", "Karnataka", "https://www.nls.ac.in/", "https://www.nls.ac.in/programmes/", ["Law"], "Law university offering integrated law, postgraduate law, public policy and doctoral programs."],
    ["nalsar", "NALSAR University of Law", "State University", "Hyderabad", "Telangana", "https://www.nalsar.ac.in/", "https://www.nalsar.ac.in/admissions", ["Law"], "Law university offering integrated law, postgraduate law, management and doctoral programs."],
    ["nlu-delhi", "National Law University Delhi", "State University", "New Delhi", "Delhi", "https://nludelhi.ac.in/", "https://nationallawuniversitydelhi.in/", ["Law"], "Law university offering undergraduate, postgraduate, doctoral and professional law programs."],
    ["nid-ahmedabad", "National Institute of Design", "Institute of National Importance", "Ahmedabad", "Gujarat", "https://www.nid.edu/", "https://admissions.nid.edu/", ["Design"], "Design institute offering undergraduate and postgraduate design programs."],
    ["nift-delhi", "National Institute of Fashion Technology", "Institute of National Importance", "New Delhi", "Delhi", "https://www.nift.ac.in/", "https://www.nift.ac.in/admission", ["Design"], "Fashion and design institute with programs in fashion, textile, communication and design management."],
    ["spa-delhi", "School of Planning and Architecture Delhi", "Institute of National Importance", "New Delhi", "Delhi", "https://spa.ac.in/", "https://spa.ac.in/User_Panel/UserView.aspx?TypeID=1484", ["Architecture"], "Institute offering architecture, planning, design and built-environment programs."],
    ["cept-university", "CEPT University", "Private University", "Ahmedabad", "Gujarat", "https://cept.ac.in/", "https://cept.ac.in/admissions", ["Architecture", "Design"], "University focused on architecture, planning, design, construction technology and urban studies."],
    ["ftii-pune", "Film and Television Institute of India", "Autonomous Institute", "Pune", "Maharashtra", "https://www.ftii.ac.in/", "https://applyadmission.net/jet2024/", ["Media", "Design"], "Film and television institute offering direction, cinematography, editing, sound, acting and screen studies."],
    ["iiser-pune", "Indian Institute of Science Education and Research Pune", "Institute of National Importance", "Pune", "Maharashtra", "https://www.iiserpune.ac.in/", "https://www.iiseradmission.in/", ["Science"], "Science education and research institute offering BS-MS, integrated PhD and PhD programs."],
    ["tiss", "Tata Institute of Social Sciences", "Deemed University", "Mumbai", "Maharashtra", "https://www.tiss.edu/", "https://admissions.tiss.edu/", ["Arts", "Education", "Management", "Public Policy"], "Deemed university known for social sciences, social work, public policy and development studies."],
    ["ignou", "Indira Gandhi National Open University", "Central University", "New Delhi", "Delhi", "https://www.ignou.ac.in/", "https://ignouadmission.samarth.edu.in/", ["Arts", "Science", "Commerce", "Management", "Education"], "Open university offering distance and online learning programs across disciplines."]
];

const designProgramSet = [
    {
        level: "UG",
        name: "B.Des / Undergraduate Design Programs",
        stream: "Design",
        duration: "4 years",
        eligibility: "Class 12; design aptitude test, portfolio, interview or institute criteria as notified",
        entranceExams: ["UCEED", "NID DAT", "NIFT Entrance", "Institute Entrance"]
    },
    {
        level: "PG",
        name: "M.Des / Postgraduate Design Programs",
        stream: "Design",
        duration: "2 years",
        eligibility: "Relevant bachelor's degree; CEED, portfolio, interview or institute criteria as notified",
        entranceExams: ["CEED", "NID DAT", "Institute Entrance"]
    },
    {
        level: "Diploma",
        name: "Design Diploma / Professional Certificate",
        stream: "Design",
        duration: "Variable",
        eligibility: "Course-specific eligibility; check the official admission page",
        entranceExams: ["Institute Entrance"]
    }
];

const courseProgram = (level, name, stream, duration, eligibility, entranceExams, specializations = [], sourceUrl = "") => ({
    level,
    name,
    stream,
    duration,
    eligibility,
    entranceExams,
    specializations,
    sourceUrl
});

const admissionExam = (name, appliesTo, mode, pattern, syllabus, officialUrl) => ({
    name,
    appliesTo,
    mode,
    pattern,
    syllabus,
    officialUrl
});

const feeItem = (program, amount, frequency, note, sourceUrl) => ({
    program,
    amount,
    frequency,
    note,
    sourceUrl
});

const admissionProfile = (entranceExams, selectionProcess, feeStructure) => ({
    entranceExams,
    selectionProcess,
    feeStructure
});

const feeStructure = (title, sourceUrl, note, items = []) => ({
    title,
    sourceUrl,
    note,
    items
});

const uditPrograms = [
    courseProgram("UG", "B.Des. Communication Design", "Design", "4 years", "Class 12; UDIT admission process, portfolio/aptitude interaction as notified", ["Institute Entrance"], ["Graphic Design", "Brand Communication", "Digital Media"], "https://www.udit.edu.in/"),
    courseProgram("UG", "B.Des. Animation Film Design", "Design", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Animation Film Design", "Storytelling", "Motion Design"], "https://www.udit.edu.in/"),
    courseProgram("PG", "M.Des. Communication Design", "Design", "2 years", "Relevant bachelor's degree; UDIT admission process as notified", ["Institute Entrance"], ["Communication Design", "Graphic Design", "Digital Media"], "https://www.udit.edu.in/"),
    courseProgram("PG Diploma", "PG Diploma in Graphic Design", "Design", "Variable", "Graduation or course-specific eligibility as notified by UDIT", ["Institute Entrance"], ["Graphic Design", "Visual Communication"], "https://www.udit.edu.in/"),
    courseProgram("UG", "B.Des. Product Design", "Design", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Product Design", "Service Design", "Design Strategy"], "https://www.udit.edu.in/"),
    courseProgram("UG", "B.Des. Interior Architecture and Design", "Design", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Interior Architecture", "Spatial Design"], "https://www.udit.edu.in/"),
    courseProgram("UG", "B.Des. Fashion Design", "Design", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Fashion Design", "Apparel Design"], "https://www.udit.edu.in/"),
    courseProgram("UG", "B.Des. Fashion Communication", "Design", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Fashion Communication", "Styling", "Visual Merchandising"], "https://www.udit.edu.in/"),
    courseProgram("UG", "BBA Luxury & Fashion Management", "Management", "4 years", "Class 12; UDIT admission process as notified", ["Institute Entrance"], ["Luxury Business", "Fashion Management", "Retail"], "https://www.udit.edu.in/department-of-fashion-management/bba-luxury-fashion-management/"),
    courseProgram("PG", "MBA Luxury & Fashion Management", "Management", "2 years", "Graduation; UDIT admission process as notified", ["Institute Entrance"], ["Luxury Management", "Fashion Business"], "https://www.udit.edu.in/department-of-technology-and-management/"),
    courseProgram("UG", "B.Tech Computer Science & Design", "Computer Applications", "4 years", "Class 12 PCM; program availability/admission should be confirmed on official UDIT notifications", ["Institute Entrance"], ["Computer Science", "Design", "Technology"], "https://www.udit.edu.in/department-of-technology-and-management/"),
    courseProgram("UG", "B.Tech Computer Science & AI", "Computer Applications", "4 years", "Class 12 PCM; program availability/admission should be confirmed on official UDIT notifications", ["Institute Entrance"], ["Artificial Intelligence", "Computer Science"], "https://www.udit.edu.in/department-of-technology-and-management/")
];

const pearlPrograms = [
    courseProgram("UG", "B.Des. Communication Design", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Graphics", "Animation", "UI/UX", "Gaming"], "https://www.pearlacademy.com/programs/communication-design"),
    courseProgram("UG", "B.Des. Fashion Communication", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Fashion Communication", "Styling", "Brand Communication"], "https://www.pearlacademy.com/programs"),
    courseProgram("UG", "B.Des. Product Design", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Product Design", "Industrial Design"], "https://www.pearlacademy.com/programs/product"),
    courseProgram("UG", "B.Des. Interior Architectural Design", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Interior Design", "Spatial Design"], "https://www.pearlacademy.com/programs"),
    courseProgram("UG", "B.Des. Fashion Design", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Fashion Design", "Apparel Design"], "https://www.pearlacademy.com/programs"),
    courseProgram("UG", "B.Des. Fashion Styling", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Fashion Styling", "Image Design"], "https://www.pearlacademy.com/programs"),
    courseProgram("UG", "B.Des. Textile Design", "Design", "4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Textile Design", "Surface Design"], "https://www.pearlacademy.com/programs"),
    courseProgram("PG", "M.Des. Communication Design", "Design", "2 years", "Graduation; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Communication Design", "Game Design", "Extended Reality"], "https://www.pearlacademy.com/programs/communication-design"),
    courseProgram("PG", "M.Des. Product Design", "Design", "2 years", "Graduation; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Product Design"], "https://www.pearlacademy.com/programs/product"),
    courseProgram("UG", "BBA Fashion and Lifestyle Business Management", "Management", "3-4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Fashion Business", "Lifestyle Business"], "https://www.pearlacademy.com/admissions/fee-structure"),
    courseProgram("UG", "BBA Global Luxury Brand Management", "Management", "3-4 years", "Class 12; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["Luxury Brand Management"], "https://www.pearlacademy.com/admissions/fee-structure"),
    courseProgram("PG", "MBA AI for Business", "Management", "2 years", "Graduation; Pearl Academy admission process as notified", ["Pearl Academy Entrance", "Institute Entrance"], ["AI for Business"], "https://www.pearlacademy.com/admissions/fee-structure")
];

const wudPrograms = [
    courseProgram("UG", "B.Des. UX & Digital Product Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["UX Design", "Digital Product Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Des. Product Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["Product Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Des. Transportation Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["Transportation Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Des. Interior Architecture & Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["Interior Architecture"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Des. Animation & Game Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["Animation", "Game Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Des. Fashion Design", "Design", "4 years", "Class 12; WUD admission process as notified", ["WUD DAT", "Institute Entrance"], ["Fashion Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Tech Computer Science & Design", "Computer Applications", "4 years", "Class 12 PCM; WUD admission process as notified", ["Institute Entrance"], ["Computer Science", "Design"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "BBA Design Strategy & Management", "Management", "3 years", "Class 12; WUD admission process as notified", ["Institute Entrance"], ["Design Strategy", "Management"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "B.Arch Architecture", "Architecture", "5 years", "Class 12 with Mathematics; NATA/JEE Paper 2 or notified route", ["NATA", "JEE Main Paper 2", "Institute Entrance"], ["Architecture"], "https://worlduniversityofdesign.ac.in/programmes.php"),
    courseProgram("UG", "BVA Creative Painting / Digital Drawing & Illustration", "Arts", "4 years", "Class 12; WUD admission process as notified", ["Institute Entrance"], ["Creative Painting", "Digital Drawing", "Illustration"], "https://worlduniversityofdesign.ac.in/programmes.php")
];

const uidPrograms = [
    courseProgram("UG", "B.Design (Hons.) Visual Communication", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Visual Communication", "Branding", "Motion Design"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Product & Service Design", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Product Design", "Service Design"], "https://uid.edu.in/bachelors-of-product-and-service-design-course/"),
    courseProgram("UG", "B.Design (Hons.) Transportation & Mobility Design", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Transportation Design", "Mobility Design"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Interaction Design", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Interaction Design", "UX Design"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Digital Design", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Digital Design"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Game Art", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Game Art"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Game Design & Game Programming", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Game Design", "Game Programming"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Interior Architecture & Design", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Interior Architecture"], "https://uid.edu.in/"),
    courseProgram("UG", "B.Design (Hons.) Animation & Film Making", "Design", "4 years", "Class 12; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Animation", "Film Making"], "https://uid.edu.in/"),
    courseProgram("PG", "M.Design Product & Service Design", "Design", "2 years", "Relevant bachelor's degree; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Product Design", "Service Design"], "https://uid.edu.in/"),
    courseProgram("PG", "M.Design Communication Design", "Design", "2 years", "Relevant bachelor's degree; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Communication Design"], "https://uid.edu.in/"),
    courseProgram("PG", "M.Design Interior Architecture & Design", "Design", "2 years", "Relevant bachelor's degree; UID admission process as notified", ["UID DAT", "Institute Entrance"], ["Interior Architecture"], "https://uid.edu.in/")
];

const dseuPrograms = [
    courseProgram("Diploma", "Diploma in Architecture", "Polytechnic", "3 years", "Class 10; DSEU diploma admission rules", ["DSEU Admission Process"], ["Architecture"], "https://dseu.ac.in/Courses/Diploma"),
    courseProgram("Diploma", "Diploma in Automobile Engineering", "Polytechnic", "3 years", "Class 10; DSEU diploma admission rules", ["DSEU Admission Process"], ["Automobile Engineering"], "https://dseu.ac.in/Courses/Diploma"),
    courseProgram("Diploma", "Diploma in Chemical Engineering", "Polytechnic", "3 years", "Class 10; DSEU diploma admission rules", ["DSEU Admission Process"], ["Chemical Engineering"], "https://dseu.ac.in/Courses/Diploma"),
    courseProgram("Diploma", "Diploma in Civil Engineering", "Polytechnic", "3 years", "Class 10; DSEU diploma admission rules", ["DSEU Admission Process"], ["Civil Engineering"], "https://dseu.ac.in/Courses/Diploma"),
    courseProgram("Diploma", "Diploma in Printing Technology", "Polytechnic", "3 years", "Class 10; DSEU diploma admission rules", ["DSEU Admission Process"], ["Printing Technology"], "https://dseu.ac.in/"),
    courseProgram("UG Diploma", "UG Diploma in Electronics System Design & Manufacturing", "Engineering", "Variable", "Class 12; DSEU UG admission rules", ["DSEU Admission Process"], ["Electronics System Design", "Manufacturing"], "https://dseu.ac.in/Courses/ug"),
    courseProgram("UG Diploma", "UG Diploma in Beauty and Wellness", "Vocational", "Variable", "Class 12; DSEU UG admission rules", ["DSEU Admission Process"], ["Beauty", "Wellness"], "https://dseu.ac.in/Courses/ug"),
    courseProgram("UG Diploma", "UG Diploma in Hotel Management", "Hospitality", "Variable", "Class 12; DSEU UG admission rules", ["DSEU Admission Process"], ["Hotel Management"], "https://dseu.ac.in/Courses/ug"),
    courseProgram("UG", "B.Tech Programs", "Engineering", "4 years", "Class 12 PCM; DSEU UG/B.Tech admission rules", ["JEE Main", "DSEU Admission Process"], ["Engineering"], "https://dseu.ac.in/Admission"),
    courseProgram("PG", "Postgraduate Programs", "Management", "1-2 years", "Graduation; DSEU PG admission rules", ["DSEU Admission Process"], ["Applied Skills", "Management"], "https://dseu.ac.in/Courses")
];

const mitIdPrograms = [
    courseProgram("UG", "B.Des Product Design", "Design", "4 years", "Class 12; MITID DAT and studio test/interview as notified", ["MITID DAT", "Institute Entrance"], ["Product Design"], "https://www.mitid.edu.in/courses/"),
    courseProgram("UG", "B.Des Animation Design", "Design", "4 years", "Class 12; MITID DAT and studio test/interview as notified", ["MITID DAT", "Institute Entrance"], ["Animation Design"], "https://www.mitid.edu.in/courses/"),
    courseProgram("UG", "B.Des Interior Space and Furniture Design", "Design", "4 years", "Class 12; MITID DAT and studio test/interview as notified", ["MITID DAT", "Institute Entrance"], ["Interior Design", "Furniture Design"], "https://www.mitid.edu.in/courses/"),
    courseProgram("UG", "B.Des Graphic Design / Communication Design", "Design", "4 years", "Class 12; MITID DAT and studio test/interview as notified", ["MITID DAT", "Institute Entrance"], ["Graphic Design", "Communication Design"], "https://www.mitid.edu.in/courses/"),
    courseProgram("UG", "B.Des Fashion Design", "Design", "4 years", "Class 12; MITID DAT and studio test/interview as notified", ["MITID DAT", "Institute Entrance"], ["Fashion Design"], "https://www.mitid.edu.in/admission/admission-process/"),
    courseProgram("PG", "M.Des User Experience Design", "Design", "2 years", "Relevant bachelor's degree; MITID DAT/admission process as notified", ["MITID DAT", "Institute Entrance"], ["UX Design", "Interaction Design"], "https://www.mitid.edu.in/courses/user-experience-design-colleges-in-pune/"),
    courseProgram("PG", "M.Des Design Programs", "Design", "2 years", "Relevant bachelor's degree; MITID DAT/admission process as notified", ["MITID DAT", "Institute Entrance"], ["Industrial Design", "Communication Design", "Experience Design", "Fashion Design"], "https://www.mitid.edu.in/courses/")
];

const srishtiPrograms = [
    courseProgram("UG", "B.Des Business Services and Systems Design", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Service Design", "Systems Design"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "B.Des Creative and Applied Computation", "Computer Applications", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Creative Coding", "Applied Computation"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "B.Des Human Centered Design", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Human Centered Design", "Interaction Design"], "https://srishtimanipalinstitute.in/academics-overview/programs-courses/4-year-ug-professional-program/human-centered-design/"),
    courseProgram("UG", "B.Des Industrial Arts and Design Practices", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Industrial Arts", "Design Practices"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "B.Des Information Arts and Information Design Practices", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Information Arts", "Information Design"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "B.Des Spatial Design", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Spatial Design"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "B.Des Visual Communication & Strategic Branding", "Design", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Visual Communication", "Strategic Branding"], "https://srishtimanipalinstitute.in/"),
    courseProgram("UG", "BFA Contemporary Arts Practice", "Arts", "4 years", "Class 12; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Contemporary Arts"], "https://srishtimanipalinstitute.in/"),
    courseProgram("PG", "M.Des Design Led Innovation", "Design", "2 years", "Relevant bachelor's degree; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Design Led Innovation"], "https://srishtimanipalinstitute.in/academics-overview/programs-courses/2-year-pg-professional-program/design-led-innovation-m-des/"),
    courseProgram("PG", "M.Des Information Arts and Information Design Practices", "Design", "2 years", "Relevant bachelor's degree; Srishti Manipal admission process as notified", ["SMI Admission Process", "Institute Entrance"], ["Information Design", "Practice-led Research"], "https://srishtimanipalinstitute.in/academics-overview/programs-courses/2-year-pg-professional-program/information-arts-and-information-design-practices-m-des/")
];

const iicdPrograms = [
    courseProgram("UG", "B.Des Crafts & Design", "Design", "4 years", "Class 12; IICD admission process as notified", ["IICD Entrance", "Institute Entrance"], ["Soft Material Design", "Hard Material Design", "Fired Material Design", "Fashion Clothing Design", "Crafts Communication", "Jewellery Design", "Interior Design"], "https://www.iicd.ac.in/4-years-b-des-in-crafts-design/"),
    courseProgram("PG", "M.Des Crafts & Design", "Design", "2 years", "Graduation from design/architecture or related field as notified by IICD", ["IICD Entrance", "Institute Entrance"], ["Soft Material Design", "Hard Material Design", "Fired Material Design", "Fashion Clothing Design", "Crafts Communication", "Jewellery Design"], "https://www.iicd.ac.in/2-years-m-des-in-crafts-design/"),
    courseProgram("PG", "M.Voc Crafts & Design", "Design", "3 years", "Graduation from non-design background as notified by IICD", ["IICD Entrance", "Institute Entrance"], ["Soft Material Design", "Hard Material Design", "Fired Material Design", "Fashion Clothing Design", "Crafts Communication", "Jewellery Design"], "https://www.iicd.ac.in/design-course/")
];

const uditAdmissionProfile = admissionProfile(
    [
        admissionExam("UDIT Design Aptitude Test (U-DAT)", "School of Design UG and PG", "Online + campus", "Online application, U-DAT entrance test, portfolio evaluation and personal interview.", ["Design aptitude", "Portfolio evaluation", "Personal interview", "Official UDIT admission instructions"], "https://www.udit.edu.in/admissions/"),
        admissionExam("UDIT Management Aptitude Test (U-MAT)", "School of Management UG and PG", "Online + campus", "Online application, U-MAT entrance test, portfolio/profile evaluation where applicable and personal interview.", ["Management aptitude", "Profile evaluation", "Personal interview", "Official UDIT admission instructions"], "https://www.udit.edu.in/admissions/")
    ],
    [
        "Complete the online application.",
        "Appear for U-DAT for design programs or U-MAT for management programs.",
        "Complete portfolio evaluation and personal interview.",
        "Confirm admission and fee schedule from the official offer/admission communication."
    ],
    feeStructure("UDIT programme fee structure", "https://www.udit.edu.in/admissions/", "UDIT publishes School of Design and School of Management fee structures from its official admissions page. Verify the current fee PDF/page before applying.", [
        feeItem("School of Design programs", "See official fee PDF", "Academic year / program-wise", "Official admissions page links the School of Design fee structure PDF.", "https://www.udit.edu.in/admissions/"),
        feeItem("School of Management programs", "See official fee structure", "Academic year / program-wise", "Official admissions page links the School of Management fee structure.", "https://www.udit.edu.in/admissions/")
    ])
);

const pearlAdmissionProfile = admissionProfile(
    [
        admissionExam("Pearl Academy GPT + DAT", "Bachelor's and master's fashion, interiors, product and communication design programs", "Online written examination + online personal interview", "GPT + DAT exam of 90 minutes followed by 30 minutes of personal interview and portfolio showcase. No negative marking is stated on the official page.", ["General Proficiency Test", "Design Aptitude Test", "Portfolio showcase", "Personal interview"], "https://www.pearlacademy.com/admissions/entrance-exam"),
        admissionExam("Pearl Academy GPT", "Bachelor's and master's business programs", "Online written examination + online personal interview", "GPT exam of 60 minutes followed by 30 minutes of personal interview. BBA applicants with 60% or above in board examination may qualify directly for interview as per official pathway.", ["General Proficiency Test", "Personal interview", "Business program readiness"], "https://www.pearlacademy.com/admissions/entrance-exam"),
        admissionExam("NIFT / NID / UCEED exemption route", "Shortlisted design applicants", "Direct interview pathway", "Applicants shortlisted in NIFT, NID or UCEED may be exempted from Pearl's written exam and qualify directly for personal interview.", ["NIFT/NID/UCEED shortlist", "Personal interview", "Portfolio discussion"], "https://www.pearlacademy.com/admissions/entrance-exam")
    ],
    [
        "Submit application through the official Pearl Academy admissions portal.",
        "Appear for GPT + DAT for fashion/design programs or GPT for business programs unless eligible for an exemption route.",
        "Attend personal interview and portfolio showcase/discussion.",
        "Confirm program, campus and fee details from the official offer/admission portal."
    ],
    feeStructure("Pearl Academy fee structure", "https://www.pearlacademy.com/admissions/fee-structure", "Pearl publishes programme-wise fee structure on its official admissions fee page. Amounts vary by program, campus and admission year.", [
        feeItem("Bachelor's and master's programs", "See official programme fee table", "Program/campus-wise", "Use the official Pearl fee page for current programme-wise amounts.", "https://www.pearlacademy.com/admissions/fee-structure"),
        feeItem("11-month professional certificate programs", "INR 4,44,778", "Program fee including GST", "Official fee page lists this amount for selected professional certificate programs.", "https://www.pearlacademy.com/admissions/fee-structure")
    ])
);

const wudAdmissionProfile = admissionProfile(
    [
        admissionExam("WUDAT / WUD Aptitude Test", "UG and PG design, fashion and communication programs", "Online aptitude test", "Fill admission form, appear for aptitude test, then attend campus interview with creative evidence/portfolio where relevant.", ["General aptitude", "Logical reasoning", "Vocabulary", "Observation power", "Program aptitude"], "https://worlduniversityofdesign.ac.in/admission-procedure.php"),
        admissionExam("DAT / PG-DAT", "Design, fashion and communication programs", "Aptitude test + interview", "WUD identifies DAT and PG-DAT for design, fashion and communication admissions.", ["Design aptitude", "General IQ", "Logical reasoning", "Observation"], "https://worlduniversityofdesign.ac.in/FAQ.php"),
        admissionExam("AAT / GAT routes", "Art and management programs", "Aptitude test + interview", "WUD identifies AAT/PG-AAT for art and GAT/PG-GAT for management programs.", ["Art aptitude", "General aptitude", "Program interview"], "https://worlduniversityofdesign.ac.in/FAQ.php"),
        admissionExam("UCEED / CEED / NID / NIFT direct portfolio route", "Qualified design applicants", "Portfolio/interview route", "Qualified UCEED, CEED, NID and NIFT applicants may directly appear in the interview-portfolio round as per WUD admission information.", ["Valid exam qualification", "Portfolio", "Interview"], "https://worlduniversityofdesign.ac.in/admission-procedure.php")
    ],
    [
        "Fill the WUD admission form and pay the application fee.",
        "Appear for the relevant aptitude test unless eligible for the direct portfolio route.",
        "Attend campus interview and present creative evidence/portfolio where required.",
        "Accept the admission offer and verify fee/hostel details from official admission communication."
    ],
    feeStructure("World University of Design fee structure 2026-27", "https://worlduniversityofdesign.ac.in/fee.php", "WUD publishes annual and total fee amounts by degree on its official fee page. Hostel, mess, transport and personal materials may be extra.", [
        feeItem("B.Des all specializations", "INR 3,68,000 per year; INR 14,72,000 total", "Annual / 4-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("B.Des Animation & Game Design", "INR 4,02,500 per year; INR 16,10,000 total", "Annual / 4-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("B.Tech", "INR 3,68,000 per year; INR 14,72,000 total", "Annual / 4-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("BBA", "INR 1,78,500 per year; INR 5,35,500 total", "Annual / 3-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("B.Arch", "INR 2,26,800 per year; INR 11,34,000 total", "Annual / 5-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("M.Des", "INR 4,02,500 per year; INR 8,05,000 total", "Annual / 2-year total", "Official WUD 2026-27 fee structure.", "https://worlduniversityofdesign.ac.in/fee.php"),
        feeItem("Admission charges", "Application INR 2,000; registration INR 20,000; refundable security INR 10,000", "One-time", "Official WUD admission charges.", "https://worlduniversityofdesign.ac.in/fee.php")
    ])
);

const uidAdmissionProfile = admissionProfile(
    [
        admissionExam("UID DAT", "B.Design and M.Design applicants", "AI-proctored online examination from home", "Tier I UID DAT is 100 marks. Tier II is Situation Test plus Portfolio Evaluation offline, or Portfolio Evaluation plus Personal Interview online.", ["Design aptitude", "Situation test", "Portfolio evaluation", "Personal interview"], "https://uid.edu.in/admission/")
    ],
    [
        "Apply through UID's official admissions page.",
        "Clear Tier I UID DAT.",
        "Complete Tier II evaluation: ST + PE offline or PE + PI online.",
        "Meet minimum 50% aggregate in the last qualifying examination."
    ],
    feeStructure("UID official fee and scholarship information", "https://uid.edu.in/admission/", "UID publishes admission and scholarship information officially; programme/campus fee amounts should be confirmed through official brochure/admission communication.", [
        feeItem("UID programs", "See official brochure/admission communication", "Program/campus-wise", "Verify current fee amount through UID's official admissions team or brochure.", "https://uid.edu.in/admission/")
    ])
);

const dseuAdmissionProfile = admissionProfile(
    [
        admissionExam("DSEU Admission Process", "Diploma, UG diploma, UG and PG programs", "Official DSEU/Samarth admission portal", "DSEU uses official admission/registration portals and information bulletins. Program routes vary by diploma, UG, B.Tech and PG category.", ["Information bulletin", "Eligibility verification", "Program/campus preference", "Official registration portal"], "https://www.dseu.ac.in/Admission"),
        admissionExam("JEE Main / notified route", "B.Tech programs where applicable", "Counselling/admission route as notified", "B.Tech admission route should be verified from DSEU's current admission notification and portal.", ["PCM eligibility", "Entrance/counselling notification", "Official admission portal"], "https://www.dseu.ac.in/Admission")
    ],
    [
        "Read the current DSEU admission cycle/information bulletin.",
        "Register on the official portal for the relevant program category.",
        "Complete document verification, preference/choice submission and fee payment as notified.",
        "Track official DSEU notices for vacant seats, payment windows and counselling updates."
    ],
    feeStructure("DSEU fee details", "https://www.dseu.ac.in/Admission", "DSEU fee amounts vary by program and cycle. The official information bulletin/admission portal should be used for current fee details.", [
        feeItem("DSEU programs", "See official information bulletin", "Program-wise", "Use DSEU's official admission page and information bulletin for current fee tables.", "https://www.dseu.ac.in/Admission")
    ])
);

const mitIdAdmissionProfile = admissionProfile(
    [
        admissionExam("MITID DAT", "B.Des and B.Des Fashion Design", "Computer-based MCQ, subjective computer-based section and offline drawing test at assigned centres", "Phase 1 MITID DAT, followed by Phase 2 studio test and personal interview for shortlisted candidates.", ["Design inclination using visual clues and general awareness", "Analytical questions based on scientific understanding", "Logical thinking", "Communication skills", "Personality trends", "Drawing test"], "https://www.mitid.edu.in/admission/admissions-guidelines/"),
        admissionExam("MITID DAT / portfolio routes", "M.Des and selected postgraduate programs", "DAT / SOP / portfolio / interview depending on program", "MITID postgraduate design admissions use DAT and second-phase evaluation as notified by the institute.", ["Design aptitude", "Studio test", "Portfolio", "Personal interview"], "https://www.mitid.edu.in/admission/admission-process-for-mdes/")
    ],
    [
        "Register for MITID DAT on the official DAT portal.",
        "Pay application fee: INR 3,000 for Indian applicants and INR 4,500 for NRI/PIO/OCI/foreign applicants as listed on MITID's admission process page.",
        "Appear for MITID DAT.",
        "Shortlisted candidates attend studio test and personal interview at MITID Pune."
    ],
    feeStructure("MIT Institute of Design fees and scholarship", "https://www.mitid.edu.in/admission/fees-and-scholarship/", "MITID publishes fee schedules and scholarship information on its official admissions pages. Confirm the current program-specific fee PDF/table before applying.", [
        feeItem("MITID application fee", "INR 3,000 Indian applicants; INR 4,500 NRI/PIO/OCI/foreign applicants", "One-time application fee", "Amount shown on MITID admission process page.", "https://www.mitid.edu.in/admission/admission-process/"),
        feeItem("B.Des / M.Des / diploma fees", "See official fee table/PDF", "Program-wise", "Use MITID fees and scholarship page/current fee PDF for exact program amounts.", "https://www.mitid.edu.in/admission/fees-and-scholarship/")
    ])
);

const srishtiAdmissionProfile = admissionProfile(
    [
        admissionExam("SMEAT / MET-SMEAT", "UG, PG, PGDP and PhD programs as notified", "Entrance test; mode and schedule as per admission round", "Applicants must take Test 1 and Test 2. Test papers/tasks specify submission guidelines; applicants should follow official SMEAT instructions and selection protocols.", ["Test 1", "Test 2", "Art/design practice tasks", "Portfolio/course preference", "Program-specific protocols"], "https://srishtimanipalinstitute.in/admissions/admissions-process/")
    ],
    [
        "Apply through the official Srishti Manipal application portal.",
        "Choose courses in order of preference within the application.",
        "Take Test 1 and Test 2 / SMEAT as required.",
        "Follow program-specific selection protocols, interview/task instructions and official communication."
    ],
    feeStructure("Srishti Manipal fee details", "https://srishtimanipalinstitute.in/admissions/fee-details/", "Srishti Manipal publishes detailed fee schedule PDFs by program category and applicant category on its official fee details page.", [
        feeItem("B.Des / BFA undergraduate professional program", "Download official 2026-27 fee PDF", "Program category-wise", "Official fee page provides downloadable fee schedule for General and Foreign/NRI categories.", "https://srishtimanipalinstitute.in/admissions/fee-details/"),
        feeItem("M.Des postgraduate professional program", "Download official 2026-27 fee PDF", "Program category-wise", "Official fee page provides downloadable fee schedule.", "https://srishtimanipalinstitute.in/admissions/fee-details/")
    ])
);

const iicdAdmissionProfile = admissionProfile(
    [
        admissionExam("IICD Entrance Test", "B.Des, M.Des and M.Voc craft/design programs", "Online entrance test + online personal interview", "Common evaluation includes SOP, Observation and Reflection photo essay, Awareness about Crafts and Design, Portfolio of Creative Work and Personal Interview.", ["Statement of Purpose", "Observation and Reflection photo essay", "Awareness about Crafts and Design", "Portfolio", "Personal interview"], "https://www.iicd.ac.in/admission-guidelines/")
    ],
    [
        "Submit IICD admission form through the official admissions portal.",
        "Complete online entrance test/submissions as per admit card cum question paper.",
        "Attend online personal interview with portfolio/creative work.",
        "Check admission letter for final fee payment, hostel details, documents and commencement schedule."
    ],
    feeStructure("IICD fee structure 2026-27", "https://www.iicd.ac.in/b-des-4-years-program-fees/", "IICD publishes program-wise fee pages and states that fees may be revised with prior notice.", [
        feeItem("B.Des Indian and SAARC nationals", "Semester totals without hostel: INR 1,82,600 first semester; INR 1,56,600 to INR 1,62,600 later semesters", "Semester-wise", "Includes tuition, library/studio, mediclaim where applicable, activity, exam and one-time fee components as listed officially.", "https://www.iicd.ac.in/b-des-4-years-program-fees/"),
        feeItem("B.Des hostel and mess", "INR 72,000 first semester; mostly INR 62,000 later semesters", "Semester-wise", "Official page lists hostel, mess and hostel security components.", "https://www.iicd.ac.in/b-des-4-years-program-fees/"),
        feeItem("IICD application fee", "INR 1,750 Indian/SAARC; INR 3,500 foreign nationals", "One-time application fee", "Listed in IICD 2026 admission prospectus and official admission materials.", "https://www.iicd.ac.in/admission-guidelines/")
    ])
);

const additionalCuratedInstitutions = [
    {
        id: "udit-iiad",
        name: "UDIT - University of Design, Innovation and Technology",
        aliases: ["IIAD", "Indian Institute of Art and Design", "University of Design Innovation and Technology", "University of Design Innovation Technology", "UDIT University"],
        type: "Private University",
        city: "Gurugram",
        state: "Haryana",
        officialWebsite: "https://www.udit.edu.in/",
        admissionsWebsite: "https://www.udit.edu.in/",
        streams: ["Design", "Management", "Computer Applications"],
        entranceExams: ["U-DAT", "U-MAT", "Portfolio Evaluation", "Personal Interview"],
        programs: uditPrograms,
        admissionProfile: uditAdmissionProfile,
        source: "Official UDIT website",
        sourceUrl: "https://www.udit.edu.in/",
        summary: "UDIT, formerly known through the IIAD design education ecosystem, offers design, management and technology-linked creative programs for students interested in future-facing design careers."
    },
    {
        id: "ims-design-innovation-academy",
        name: "IMS Design and Innovation Academy",
        aliases: ["IMS DIA", "Design and Innovation Academy Noida", "DIA Noida"],
        type: "Private Design Institute",
        city: "Noida",
        state: "Uttar Pradesh",
        officialWebsite: "https://diaindia.co.in/",
        admissionsWebsite: "https://diaindia.co.in/",
        streams: ["Design", "Media", "Management"],
        programs: designProgramSet,
        source: "Official/industry-listed IMS Design and Innovation Academy links",
        sourceUrl: "https://diaindia.co.in/",
        summary: "IMS Design and Innovation Academy in Noida offers design-focused programs across fashion, interior, communication, jewellery, accessory and related creative disciplines."
    },
    {
        id: "world-university-of-design",
        name: "World University of Design",
        aliases: ["WUD", "World University of Design Sonipat"],
        type: "Private University",
        city: "Sonipat",
        state: "Haryana",
        officialWebsite: "https://worlduniversityofdesign.ac.in/",
        admissionsWebsite: "https://worlduniversityofdesign.ac.in/",
        streams: ["Design", "Architecture", "Media", "Management", "Arts"],
        entranceExams: ["WUDAT", "DAT", "PG-DAT", "AAT", "GAT", "NATA", "JEE Main Paper 2", "UCEED", "CEED", "NID DAT", "NIFT Entrance"],
        programs: wudPrograms,
        admissionProfile: wudAdmissionProfile,
        source: "Official World University of Design website",
        sourceUrl: "https://worlduniversityofdesign.ac.in/",
        summary: "World University of Design is a creative-domain university offering design, fashion, communication, visual arts, architecture and related programs."
    },
    {
        id: "uid-gandhinagar",
        name: "Unitedworld Institute of Design",
        aliases: ["UID", "UID Ahmedabad", "UID Gandhinagar", "United World Institute of Design", "Karnavati University UID"],
        type: "Private Design Institute",
        city: "Gandhinagar",
        state: "Gujarat",
        officialWebsite: "https://uid.edu.in/",
        admissionsWebsite: "https://uid.edu.in/",
        streams: ["Design", "Media", "Arts"],
        entranceExams: ["UID DAT", "Situation Test", "Portfolio Evaluation", "Personal Interview"],
        programs: uidPrograms,
        admissionProfile: uidAdmissionProfile,
        source: "Official Unitedworld Institute of Design website",
        sourceUrl: "https://uid.edu.in/",
        summary: "Unitedworld Institute of Design is a design institute with undergraduate and postgraduate programs across design specializations."
    },
    {
        id: "uid-delhi-ncr",
        name: "Unitedworld Institute of Design - NCR",
        aliases: ["UID NCR", "UID Delhi NCR", "United World Institute of Design NCR", "UID School of Design GD Goenka"],
        type: "Private Design Institute",
        city: "Sohna",
        state: "Haryana",
        officialWebsite: "https://uid.edu.in/ncr/",
        admissionsWebsite: "https://uid.edu.in/ncr/",
        streams: ["Design", "Media", "Arts"],
        entranceExams: ["UID DAT", "Situation Test", "Portfolio Evaluation", "Personal Interview"],
        programs: uidPrograms,
        admissionProfile: uidAdmissionProfile,
        source: "Official UID NCR website",
        sourceUrl: "https://uid.edu.in/ncr/",
        summary: "UID NCR is the Delhi NCR campus of Unitedworld Institute of Design associated with GD Goenka University, offering design-focused programs."
    },
    {
        id: "dseu",
        name: "Delhi Skill and Entrepreneurship University",
        aliases: ["DSEU", "DSUID", "Delhi Skill University", "Delhi Skill and Entrepreneurship University Design"],
        type: "State University",
        city: "New Delhi",
        state: "Delhi",
        officialWebsite: "https://dseu.ac.in/",
        admissionsWebsite: "https://dseu.ac.in/Courses/ug",
        streams: ["Design", "Engineering", "Management", "Computer Applications", "Polytechnic"],
        entranceExams: ["DSEU Admission Process", "JEE Main", "Official Counselling"],
        programs: dseuPrograms,
        admissionProfile: dseuAdmissionProfile,
        source: "Official Delhi Skill and Entrepreneurship University website",
        sourceUrl: "https://dseu.ac.in/",
        summary: "Delhi Skill and Entrepreneurship University offers skill-focused diploma, undergraduate and applied programs across design, technology, management and entrepreneurship-linked areas."
    },
    {
        id: "pearl-academy-delhi-west",
        name: "Pearl Academy Delhi West",
        aliases: ["Pearl Academy", "Pearl Delhi West", "Pearl Academy Rajouri Garden"],
        type: "Private Design Institute",
        city: "New Delhi",
        state: "Delhi",
        officialWebsite: "https://www.pearlacademy.com/",
        admissionsWebsite: "https://www.pearlacademy.com/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["Pearl Academy GPT", "Pearl Academy DAT", "NIFT", "NID DAT", "UCEED", "Portfolio Interview"],
        programs: pearlPrograms,
        admissionProfile: pearlAdmissionProfile,
        source: "Official Pearl Academy website",
        sourceUrl: "https://www.pearlacademy.com/",
        summary: "Pearl Academy Delhi West offers design, fashion, interiors, communication, product, media and business-linked creative programs."
    },
    {
        id: "pearl-academy-delhi-south",
        name: "Pearl Academy Delhi South",
        aliases: ["Pearl Academy South Delhi", "Pearl Delhi South"],
        type: "Private Design Institute",
        city: "New Delhi",
        state: "Delhi",
        officialWebsite: "https://www.pearlacademy.com/",
        admissionsWebsite: "https://www.pearlacademy.com/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["Pearl Academy GPT", "Pearl Academy DAT", "NIFT", "NID DAT", "UCEED", "Portfolio Interview"],
        programs: pearlPrograms,
        admissionProfile: pearlAdmissionProfile,
        source: "Official Pearl Academy website",
        sourceUrl: "https://www.pearlacademy.com/",
        summary: "Pearl Academy Delhi South is a Pearl Academy campus for design, fashion, communication, interiors and creative business programs."
    },
    {
        id: "pearl-academy-mumbai",
        name: "Pearl Academy Mumbai",
        aliases: ["Pearl Mumbai"],
        type: "Private Design Institute",
        city: "Mumbai",
        state: "Maharashtra",
        officialWebsite: "https://www.pearlacademy.com/",
        admissionsWebsite: "https://www.pearlacademy.com/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["Pearl Academy GPT", "Pearl Academy DAT", "NIFT", "NID DAT", "UCEED", "Portfolio Interview"],
        programs: pearlPrograms,
        admissionProfile: pearlAdmissionProfile,
        source: "Official Pearl Academy website",
        sourceUrl: "https://www.pearlacademy.com/",
        summary: "Pearl Academy Mumbai offers creative programs in design, fashion, communication, interiors, product and business-linked areas."
    },
    {
        id: "pearl-academy-jaipur",
        name: "Pearl Academy Jaipur",
        aliases: ["Pearl Jaipur"],
        type: "Private Design Institute",
        city: "Jaipur",
        state: "Rajasthan",
        officialWebsite: "https://www.pearlacademy.com/",
        admissionsWebsite: "https://www.pearlacademy.com/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["Pearl Academy GPT", "Pearl Academy DAT", "NIFT", "NID DAT", "UCEED", "Portfolio Interview"],
        programs: pearlPrograms,
        admissionProfile: pearlAdmissionProfile,
        source: "Official Pearl Academy website",
        sourceUrl: "https://www.pearlacademy.com/",
        summary: "Pearl Academy Jaipur offers design, fashion, communication, interiors and creative business programs."
    },
    {
        id: "pearl-academy-bengaluru",
        name: "Pearl Academy Bengaluru",
        aliases: ["Pearl Bengaluru", "Pearl Bangalore"],
        type: "Private Design Institute",
        city: "Bengaluru",
        state: "Karnataka",
        officialWebsite: "https://www.pearlacademy.com/",
        admissionsWebsite: "https://www.pearlacademy.com/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["Pearl Academy GPT", "Pearl Academy DAT", "NIFT", "NID DAT", "UCEED", "Portfolio Interview"],
        programs: pearlPrograms,
        admissionProfile: pearlAdmissionProfile,
        source: "Official Pearl Academy website",
        sourceUrl: "https://www.pearlacademy.com/",
        summary: "Pearl Academy Bengaluru offers creative programs across design, fashion, communication, interiors and related domains."
    },
    {
        id: "mit-institute-of-design",
        name: "MIT Institute of Design",
        aliases: ["MIT ID", "MITID Pune", "MIT Institute of Design Pune"],
        type: "Private Design Institute",
        city: "Pune",
        state: "Maharashtra",
        officialWebsite: "https://www.mitid.edu.in/",
        admissionsWebsite: "https://www.mitid.edu.in/admissions/",
        streams: ["Design", "Media", "Management"],
        entranceExams: ["MITID DAT", "Studio Test", "Personal Interview", "CAT", "MAT", "XAT", "CEED"],
        programs: mitIdPrograms,
        admissionProfile: mitIdAdmissionProfile,
        source: "Official MIT Institute of Design website",
        sourceUrl: "https://www.mitid.edu.in/",
        summary: "MIT Institute of Design offers undergraduate and postgraduate design programs across product, communication, user experience, fashion, animation and related disciplines."
    },
    {
        id: "srishti-manipal-institute",
        name: "Srishti Manipal Institute of Art, Design and Technology",
        aliases: ["Srishti", "Srishti Manipal", "Srishti Institute of Art Design and Technology"],
        type: "Private Design Institute",
        city: "Bengaluru",
        state: "Karnataka",
        officialWebsite: "https://srishtimanipalinstitute.in/",
        admissionsWebsite: "https://srishtimanipalinstitute.in/admissions/",
        streams: ["Design", "Media", "Arts"],
        entranceExams: ["SMEAT", "MET-SMEAT", "Test 1", "Test 2", "Interview"],
        programs: srishtiPrograms,
        admissionProfile: srishtiAdmissionProfile,
        source: "Official Srishti Manipal Institute website",
        sourceUrl: "https://srishtimanipalinstitute.in/",
        summary: "Srishti Manipal Institute of Art, Design and Technology offers art, design, media and creative technology programs."
    },
    {
        id: "isdi-mumbai",
        name: "ISDI School of Design and Innovation",
        aliases: ["ISDI", "ISDI Mumbai", "Indian School of Design and Innovation"],
        type: "Private Design Institute",
        city: "Mumbai",
        state: "Maharashtra",
        officialWebsite: "https://www.isdi.in/",
        admissionsWebsite: "https://www.isdi.in/",
        streams: ["Design", "Management", "Media"],
        programs: designProgramSet,
        source: "Official ISDI website",
        sourceUrl: "https://www.isdi.in/",
        summary: "ISDI School of Design and Innovation offers design and innovation-led programs in Mumbai across creative disciplines."
    },
    {
        id: "iicd-jaipur",
        name: "Indian Institute of Crafts and Design",
        aliases: ["IICD", "IICD Jaipur", "Indian Institute of Crafts & Design"],
        type: "Government Design Institute",
        city: "Jaipur",
        state: "Rajasthan",
        officialWebsite: "https://www.iicd.ac.in/",
        admissionsWebsite: "https://www.iicd.ac.in/",
        streams: ["Design", "Arts"],
        entranceExams: ["IICD Entrance Test", "Portfolio", "Personal Interview", "UCEED", "CEED", "NIFT", "NID DAT"],
        programs: iicdPrograms,
        admissionProfile: iicdAdmissionProfile,
        source: "Official IICD website",
        sourceUrl: "https://www.iicd.ac.in/",
        summary: "Indian Institute of Crafts and Design offers undergraduate, postgraduate and diploma programs in crafts and design."
    },
    {
        id: "anant-national-university",
        name: "Anant National University",
        aliases: ["AnantU", "Anant National University Ahmedabad"],
        type: "Private University",
        city: "Ahmedabad",
        state: "Gujarat",
        officialWebsite: "https://anu.edu.in/",
        admissionsWebsite: "https://anu.edu.in/admissions/",
        streams: ["Design", "Architecture", "Arts", "Management"],
        programs: designProgramSet,
        source: "Official Anant National University website",
        sourceUrl: "https://anu.edu.in/",
        summary: "Anant National University offers design, architecture, climate, built environment and creative programs."
    },
    {
        id: "avantika-university",
        name: "Avantika University",
        aliases: ["Avantika Design University", "Avantika University Ujjain"],
        type: "Private University",
        city: "Ujjain",
        state: "Madhya Pradesh",
        officialWebsite: "https://www.avantikauniversity.edu.in/",
        admissionsWebsite: "https://www.avantikauniversity.edu.in/admissions.php",
        streams: ["Design", "Engineering", "Management", "Computer Applications"],
        programs: designProgramSet,
        source: "Official Avantika University website",
        sourceUrl: "https://www.avantikauniversity.edu.in/",
        summary: "Avantika University offers design, engineering, management and innovation-led programs with a design-thinking focus."
    },
    {
        id: "upes-school-of-design",
        name: "UPES School of Design",
        aliases: ["UPES Design", "School of Design UPES"],
        type: "Private University School",
        city: "Dehradun",
        state: "Uttarakhand",
        officialWebsite: "https://www.upes.ac.in/school-of-design",
        admissionsWebsite: "https://www.upes.ac.in/admissions",
        streams: ["Design", "Media", "Computer Applications"],
        programs: designProgramSet,
        source: "Official UPES website",
        sourceUrl: "https://www.upes.ac.in/school-of-design",
        summary: "UPES School of Design offers design programs across product, transportation, interaction, communication, fashion and related areas."
    },
    {
        id: "arch-college-of-design-business",
        name: "ARCH College of Design and Business",
        aliases: ["ARCH Jaipur", "ARCH Academy of Design"],
        type: "Private Design Institute",
        city: "Jaipur",
        state: "Rajasthan",
        officialWebsite: "https://www.archedu.org/",
        admissionsWebsite: "https://www.archedu.org/admission",
        streams: ["Design", "Management"],
        programs: designProgramSet,
        source: "Official ARCH College website",
        sourceUrl: "https://www.archedu.org/",
        summary: "ARCH College of Design and Business offers design and creative business programs in Jaipur."
    },
    {
        id: "jd-institute-of-fashion-technology",
        name: "JD Institute of Fashion Technology",
        aliases: ["JD Institute", "JD Fashion Technology"],
        type: "Private Design Institute",
        city: "New Delhi",
        state: "Delhi",
        officialWebsite: "https://jdinstitute.co/",
        admissionsWebsite: "https://jdinstitute.co/admissions/",
        streams: ["Design", "Media", "Management"],
        programs: designProgramSet,
        source: "Official JD Institute website",
        sourceUrl: "https://jdinstitute.co/",
        summary: "JD Institute of Fashion Technology offers fashion, interior, jewellery, communication and creative design programs across campuses."
    }
];

const toPrograms = (streams) => streams.flatMap(stream => (streamTemplates[stream] || streamTemplates.Arts)
    .map(([level, name, duration, eligibility]) => ({
        level,
        name,
        stream,
        duration,
        eligibility,
        entranceExams: examByStream[stream] || ["University Entrance Tests"]
    }))
).slice(0, 9);

const inferStreams = (name, fallback = ["Arts", "Science", "Commerce"]) => {
    const text = String(name || "").toLowerCase();
    const streams = new Set();

    if (/engineering|technology|technical|polytechnic|institute of tech|iit|nit/.test(text)) streams.add("Engineering");
    if (/polytechnic|diploma/.test(text)) streams.add("Polytechnic");
    if (/medical|medicine|health|hospital|ayurved|homoeopath|homeopath/.test(text)) streams.add("Medicine");
    if (/dental/.test(text)) streams.add("Dental");
    if (/nursing/.test(text)) streams.add("Nursing");
    if (/pharmacy|pharmaceutical/.test(text)) streams.add("Pharmacy");
    if (/management|business|mba|commerce|account|finance/.test(text)) streams.add("Management");
    if (/commerce|economics/.test(text)) streams.add("Commerce");
    if (/law|legal/.test(text)) streams.add("Law");
    if (/architecture|planning/.test(text)) streams.add("Architecture");
    if (/design|fashion|nift/.test(text)) streams.add("Design");
    if (/media|journalism|communication|film|television/.test(text)) streams.add("Media");
    if (/education|teacher|training|b\.?ed|college of education/.test(text)) streams.add("Education");
    if (/agriculture|veterinary|horticulture|dairy/.test(text)) streams.add("Agriculture");
    if (/computer|information technology|informatics|applications/.test(text)) streams.add("Computer Applications");
    if (/science|arts|degree|college|university/.test(text)) {
        streams.add("Arts");
        streams.add("Science");
    }

    fallback.forEach(stream => {
        if (!streams.size) streams.add(stream);
    });

    return Array.from(streams).slice(0, 7);
};

const getEntranceExams = (streams) => Array.from(new Set(
    streams.flatMap(stream => examByStream[stream] || ["University Entrance Tests"])
));

const getSourceLabels = (record) => ({
    officialWebsiteLabel: record.officialWebsiteLabel || "Official Website",
    admissionsWebsiteLabel: record.admissionsWebsiteLabel || "Admission Page"
});

const createInstitutionRecord = (record) => {
    const streams = Array.from(new Set(record.streams && record.streams.length ? record.streams : inferStreams(record.name)));
    const city = record.city || "India";
    const state = record.state || "India";
    const officialWebsite = record.officialWebsite || record.sourceUrl || SOURCE_URLS.ugcUniversityDetails;
    const admissionsWebsite = record.admissionsWebsite || officialWebsite;
    const labels = getSourceLabels(record);
    const programs = record.programs && record.programs.length ? record.programs : toPrograms(streams);

    return {
        id: record.id || slugify(`${record.name}-${state}`),
        name: record.name,
        aliases: Array.from(new Set(record.aliases || [])),
        type: record.type || "College",
        city,
        district: record.district || "",
        state,
        country: "India",
        address: record.address || "",
        affiliatedTo: record.affiliatedTo || "",
        management: record.management || "",
        officialWebsite,
        admissionsWebsite,
        officialWebsiteLabel: labels.officialWebsiteLabel,
        admissionsWebsiteLabel: labels.admissionsWebsiteLabel,
        source: record.source || "Official institution website and public higher-education references",
        sourceUrl: record.sourceUrl || officialWebsite,
        sourceCategory: record.sourceCategory || "Curated",
        verificationStatus: record.verificationStatus || "Official link added",
        summary: record.summary || `${record.name} is listed in official/public higher-education references for ${streams.join(", ")} programs.`,
        highlights: record.highlights || [
            `${record.type || "Institution"} located in ${city}, ${state}`,
            `Known streams: ${streams.join(", ")}`,
            "Students should verify current admission dates, fees and eligibility on the official source before applying."
        ],
        streams,
        entranceExams: record.entranceExams || getEntranceExams(streams),
        programs,
        admissionProfile: record.admissionProfile || undefined,
        scholarships: record.scholarships || "Scholarships, fee waivers or financial aid may be available as per official institutional rules.",
        hostel: record.hostel || "Hostel/campus facilities vary by campus and program. Check the official website or official regulator source for latest details.",
        placement: record.placement || "Placement and internship details vary by department and program. Check official placement/admission pages.",
        metadata: record.metadata || {},
        lastReviewed: "2026-07-02"
    };
};

const curatedInstitutions = [
    ...institutions.map(([id, name, type, city, state, officialWebsite, admissionsWebsite, streams, summary]) => createInstitutionRecord({
        id,
        name,
        type,
        city,
        state,
        officialWebsite,
        admissionsWebsite,
        officialWebsiteLabel: "Official Website",
        admissionsWebsiteLabel: "Admission Page",
        source: "Official institution website and public higher-education references",
        sourceUrl: officialWebsite,
        verificationStatus: "Official institution/admission link added",
        streams,
        summary
    })),
    ...additionalCuratedInstitutions.map(record => createInstitutionRecord({
        ...record,
        officialWebsiteLabel: record.officialWebsiteLabel || "Official Website",
        admissionsWebsiteLabel: record.admissionsWebsiteLabel || "Admission Page",
        verificationStatus: record.verificationStatus || "Official/curated design institute link added",
        sourceCategory: record.sourceCategory || "Curated Design Institutes"
    }))
];

const fetchText = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} failed with ${response.status}`);
    return response.text();
};

const fetchJSON = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url} failed with ${response.status}`);
    return response.json();
};

const fetchJSONWithCertificateFallback = async (url) => {
    try {
        return await fetchJSON(url);
    } catch (error) {
        if (!/nmc\.org\.in/i.test(url)) throw error;
        const text = await new Promise((resolve, reject) => {
            https.get(url, { rejectUnauthorized: false }, response => {
                let body = "";
                response.setEncoding("utf8");
                response.on("data", chunk => {
                    body += chunk;
                });
                response.on("end", () => {
                    if (response.statusCode >= 200 && response.statusCode < 300) {
                        resolve(body);
                    } else {
                        reject(new Error(`${url} failed with ${response.statusCode}`));
                    }
                });
            }).on("error", reject);
        });
        return JSON.parse(text);
    }
};

const parseRows = (html) => Array.from(html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi))
    .map(row => Array.from(row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)).map(cell => decodeHTML(cell[1])))
    .filter(cells => cells.length);

const getCollegeNameAndCity = (collegeText) => {
    const cleaned = cleanName(collegeText);
    const parts = cleaned.split(",").map(part => part.trim()).filter(Boolean);
    const name = parts[0] || cleaned;
    const cityPart = parts.slice(1).find(part => /[a-z]/i.test(part)) || "";
    const city = cityPart
        .replace(/\b\d{3}\s?\d{3}\b/g, "")
        .replace(/\([^)]*\)/g, "")
        .replace(/dist\.?|district|dt\.?/ig, "")
        .replace(/[-\u2013\u2014]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    return {
        name,
        address: cleaned,
        city: city ? titleCase(city) : "India"
    };
};

const importUgcAutonomousColleges = async () => {
    const html = await fetchText(SOURCE_URLS.ugcAutonomousColleges);
    return parseRows(html)
        .filter(cells => cells.length >= 6 && /^\d+$/.test(cells[0]))
        .map(cells => {
            const [, rawState, rawCollege, firstGiven, validUpto, affiliatedTo] = cells;
            const parsed = getCollegeNameAndCity(rawCollege);
            const state = titleCase(rawState);
            const streams = inferStreams(parsed.name);

            return createInstitutionRecord({
                id: `ugc-autonomous-${slugify(`${parsed.name}-${parsed.city}-${state}`)}`,
                name: parsed.name,
                type: "Autonomous College",
                city: parsed.city,
                state,
                address: parsed.address,
                affiliatedTo,
                officialWebsite: SOURCE_URLS.ugcAutonomousColleges,
                admissionsWebsite: SOURCE_URLS.ugcAutonomousColleges,
                officialWebsiteLabel: "UGC Source",
                admissionsWebsiteLabel: "Autonomy Record",
                source: "University Grants Commission autonomous colleges list",
                sourceUrl: SOURCE_URLS.ugcAutonomousColleges,
                sourceCategory: "UGC Autonomous Colleges",
                verificationStatus: "Listed by UGC as an autonomous college",
                streams,
                summary: `${parsed.name} is listed by UGC as an autonomous college${affiliatedTo ? ` affiliated to ${affiliatedTo}` : ""}. Students should verify course-specific admission details on the college or affiliating university website.`,
                highlights: [
                    `UGC-listed autonomous college in ${state}`,
                    affiliatedTo ? `Affiliated to ${affiliatedTo}` : "Affiliation details available in UGC record",
                    validUpto ? `Autonomy validity in UGC record: ${validUpto}` : "Autonomy validity should be checked on the UGC record"
                ],
                metadata: {
                    autonomyFirstGiven: firstGiven,
                    autonomyValidUpto: validUpto,
                    affiliatedTo
                }
            });
        });
};

const getMedicalCollegeType = (management) => {
    const text = String(management || "").toLowerCase();
    if (/private|trust|society|self/.test(text)) return "Private Medical College";
    if (/gov|government|state|central|municipal/.test(text)) return "Government Medical College";
    return "Medical College";
};

const getAicteType = (name, group) => {
    const text = String(name || "").toLowerCase();
    if (/polytechnic|diploma/.test(text)) return /govt|government/.test(text) ? "Government Polytechnic" : "Polytechnic College";
    if (/management|business|mba|pgdm/.test(text)) return "Management Institute";
    if (/architecture|planning/.test(text)) return "Architecture College";
    if (/hotel|hospitality|catering/.test(text)) return "Hotel Management Institute";
    if (/pharmacy|pharmaceutical/.test(text)) return "Pharmacy College";
    if (/computer|mca|information technology|informatics/.test(text)) return "Computer Applications Institute";
    if (/engineering|technology|technical|institute of tech/.test(text)) return /govt|government/.test(text) ? "Government Engineering College" : "Engineering College";
    if (group === "Group-4") return "Degree College";
    return "AICTE Approved Institution";
};

const getAicteStreams = (name, group) => {
    const inferred = inferStreams(name, []);
    if (group === "Group-4" && !inferred.includes("Arts")) {
        inferred.push("Arts", "Science", "Commerce");
    }
    if (!inferred.length) {
        inferred.push("Engineering", "Management", "Computer Applications");
    }
    return Array.from(new Set(inferred)).slice(0, 7);
};

const importAicteInstitutions = () => {
    const data = readJSONIfExists("source-aicte-institutions.json");
    if (!data || !Array.isArray(data.institutions)) return [];

    return data.institutions.map(row => {
        const name = titleCase(row.name);
        const state = titleCase(row.state);
        const city = titleCase(row.city || row.district || state);
        const streams = getAicteStreams(name, row.userGroup);
        const type = getAicteType(name, row.userGroup);

        return createInstitutionRecord({
            id: `aicte-${slugify(row.aictePermanentId || `${name}-${state}`)}`,
            name,
            type,
            city,
            district: titleCase(row.district || ""),
            state,
            officialWebsite: SOURCE_URLS.aicteApprovedInstitutions,
            admissionsWebsite: SOURCE_URLS.aicteApprovedInstitutions,
            officialWebsiteLabel: "AICTE Source",
            admissionsWebsiteLabel: "AICTE Approval Record",
            source: "AICTE Groupwise Bifurcation of Institutions for Approval Process 2025-26",
            sourceUrl: SOURCE_URLS.aicteApprovedInstitutions,
            sourceCategory: "AICTE Approved Institutions",
            verificationStatus: "Listed in AICTE approval process 2025-26",
            streams,
            summary: `${name} is listed in AICTE's approval process 2025-26 institution list. Students should verify current admissions, affiliation, courses and approvals on the institute, affiliating university and AICTE sources.`,
            highlights: [
                `AICTE-listed institution in ${city}, ${state}`,
                `AICTE permanent id: ${row.aictePermanentId}`,
                `AICTE user group: ${row.userGroup}`
            ],
            metadata: {
                aictePermanentId: row.aictePermanentId,
                aicteSrNo: row.srNo,
                aicteRegion: row.region,
                aicteUserGroup: row.userGroup
            }
        });
    });
};

const importNmcMedicalColleges = async () => {
    const data = await fetchJSONWithCertificateFallback(SOURCE_URLS.nmcMbbsCollegeApi);
    const rows = Array.isArray(data.ugCollege) ? data.ugCollege : [];

    return rows
        .filter(row => row && row.collegeName && row.type)
        .map(row => {
            const website = cleanWebsite(row.website);
            const name = cleanName(row.collegeName);
            const state = titleCase(row.stateName || row.state || "");
            const type = getMedicalCollegeType(row.managementupdate || row.management);
            const seats = row.ugApproved ? String(row.ugApproved) : "";

            return createInstitutionRecord({
                id: `nmc-mbbs-${slugify(`${name}-${state}`)}`,
                name,
                type,
                city: titleCase(row.city || state || "India"),
                state,
                address: decodeHTML(row.address || ""),
                affiliatedTo: row.universityName || "",
                management: row.managementupdate || row.management || "",
                officialWebsite: website || SOURCE_URLS.nmcMbbsColleges,
                admissionsWebsite: website || SOURCE_URLS.nmcMbbsColleges,
                officialWebsiteLabel: website ? "Official Website" : "NMC Source",
                admissionsWebsiteLabel: website ? "College Website" : "NMC MBBS Record",
                source: "National Medical Commission list of colleges teaching MBBS",
                sourceUrl: SOURCE_URLS.nmcMbbsColleges,
                sourceCategory: "NMC MBBS Colleges",
                verificationStatus: "Listed by NMC for MBBS",
                streams: ["Medicine"],
                entranceExams: ["NEET UG", "NEET PG", "INI-CET", "Institute Entrance"],
                programs: [{
                    level: "UG",
                    name: "MBBS",
                    stream: "Medicine",
                    duration: "5.5 years including internship",
                    eligibility: "Class 12 PCB and English; NEET UG qualification and counselling as per current rules",
                    entranceExams: ["NEET UG"],
                    seats
                }],
                summary: `${name} is listed by the National Medical Commission for MBBS education${row.universityName ? ` under ${row.universityName}` : ""}. Students should confirm current recognition, seats and counselling details from NMC and official admission portals.`,
                highlights: [
                    `${type} in ${titleCase(row.city || state || "India")}, ${state}`,
                    row.universityName ? `University: ${row.universityName}` : "University details available in NMC record",
                    seats ? `Annual MBBS intake shown by NMC: ${seats}` : "Seat intake should be verified on NMC"
                ],
                metadata: {
                    nmcCollegeId: row.collegeId,
                    nmcCode: String(row.collegeName || "").split(":")[0],
                    yearOfInspection: row.yearOfInc || "",
                    annualIntakeSeats: seats,
                    recognitionStatus: row.statusText || ""
                }
            });
        });
};

const mergeInstitutions = (groups) => {
    const merged = [];
    const seen = new Set();

    groups.flat().forEach(institution => {
        const key = slugify(`${institution.name}-${institution.state}-${institution.city}`);
        if (seen.has(key)) return;
        seen.add(key);
        merged.push(institution);
    });

    return merged.sort((first, second) => {
        const stateCompare = first.state.localeCompare(second.state);
        if (stateCompare !== 0) return stateCompare;
        return first.name.localeCompare(second.name);
    });
};

const detailProgramSources = new Set([
    "Curated",
    "Curated Design Institutes",
    "NMC MBBS Colleges"
]);

const toUniversityIndexRecord = (institution) => {
    const record = {
        id: institution.id,
        name: institution.name,
        aliases: institution.aliases,
        type: institution.type,
        city: institution.city,
        state: institution.state,
        officialWebsite: institution.officialWebsite,
        admissionsWebsite: institution.admissionsWebsite,
        officialWebsiteLabel: institution.officialWebsiteLabel,
        admissionsWebsiteLabel: institution.admissionsWebsiteLabel,
        sourceCategory: institution.sourceCategory,
        streams: institution.streams,
        entranceExams: institution.entranceExams,
        programCount: (institution.programs || []).length,
        lastReviewed: institution.lastReviewed
    };

    if (detailProgramSources.has(institution.sourceCategory)) {
        record.programs = institution.programs || [];
    }

    if (detailProgramSources.has(institution.sourceCategory)) {
        record.summary = institution.summary;
        record.source = institution.source;
        record.verificationStatus = institution.verificationStatus;
        record.scholarships = institution.scholarships;
        record.hostel = institution.hostel;
        record.placement = institution.placement;
    }

    Object.keys(record).forEach(key => {
        if (record[key] === "" || record[key] === null || typeof record[key] === "undefined") {
            delete record[key];
        }
        if (Array.isArray(record[key]) && !record[key].length) {
            delete record[key];
        }
    });

    return record;
};

const build = async () => {
    const sourceGroups = [curatedInstitutions];

    try {
        const ugcAutonomousColleges = await importUgcAutonomousColleges();
        sourceGroups.push(ugcAutonomousColleges);
        console.log(`Imported UGC autonomous colleges: ${ugcAutonomousColleges.length}`);
    } catch (error) {
        console.warn(`UGC autonomous import skipped: ${error.message}`);
    }

    try {
        const nmcMedicalColleges = await importNmcMedicalColleges();
        sourceGroups.push(nmcMedicalColleges);
        console.log(`Imported NMC MBBS colleges: ${nmcMedicalColleges.length}`);
    } catch (error) {
        console.warn(`NMC MBBS import skipped: ${error.message}`);
    }

    try {
        const aicteInstitutions = importAicteInstitutions();
        sourceGroups.push(aicteInstitutions);
        console.log(`Imported AICTE approved institutions: ${aicteInstitutions.length}`);
    } catch (error) {
        console.warn(`AICTE import skipped: ${error.message}`);
    }

    const universities = mergeInstitutions(sourceGroups);
    const sources = [
        {
            name: "Curated official institution links",
            url: "Multiple official institution websites",
            status: "Seeded"
        },
        {
            name: "UGC Autonomous Colleges",
            url: SOURCE_URLS.ugcAutonomousColleges,
            status: "Imported"
        },
        {
            name: "NMC MBBS Colleges",
            url: SOURCE_URLS.nmcMbbsColleges,
            status: "Imported"
        },
        {
            name: "AICTE Approved Institutions 2025-26",
            url: SOURCE_URLS.aicteApprovedInstitutions,
            status: "Imported from official PDF snapshot"
        },
        {
            name: "AISHE Institutional Directory",
            url: "https://aishe.gov.in/",
            status: "Next bulk import source"
        }
    ];

    writeJSON("university-details.json", {
        generatedAt: "2026-07-02",
        coverageNote: "This directory is built from official/public sources. Regulator records may provide an official source link even when a college's own website is not present in the source data.",
        sources,
        universities
    });

    writeJSON("universities.json", {
        generatedAt: "2026-07-02",
        coverageNote: "Lightweight university and college index for search/listing cards. Full detail records are kept in university-details.json.",
        sources,
        universities: universities.map(toUniversityIndexRecord)
    });

    console.log(`University directory data written: ${universities.length} institutions.`);
};

build().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
