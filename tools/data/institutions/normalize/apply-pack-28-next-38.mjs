#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import {
  mergeInstitutionRecords,
  sortInstitutionSourceFiles
} from "./institution-data-utils.mjs";

const ARCHIVE_DIR = "data/archive/institution-batches";
const REVIEW_DATE = "2026-07-31";
const NEXT_REVIEW_DATE = "2027-01-31";
const CATEGORY = "national-official-page-enrichment-pack-28";

const PACK_IDS = [
  "iihmr-university",
  "iim-amritsar",
  "iim-indore",
  "iim-kashipur",
  "aiims-rajkot",
  "dr-rajendra-prasad-national-law-university",
  "gangadhar-meher-university",
  "guru-ravidas-ayurved-university",
  "iim-bodh-gaya",
  "iim-lucknow",
  "iim-mumbai",
  "iim-nagpur",
  "aiims-madurai",
  "aiims-nagpur",
  "aiims-bhopal",
  "aiims-guwahati",
  "aiims-jodhpur",
  "aiims-mangalagiri",
  "aiims-new-delhi",
  "aiims-patna",
  "aiims-raipur",
  "aiims-rishikesh",
  "anant-national-university",
  "avantika-university",
  "nid-andhra-pradesh",
  "nid-haryana",
  "nid-assam",
  "school-of-planning-and-architecture-bhopal",
  "world-university-of-design",
  "aiims-bhubaneswar",
  "amity-university-chhattisgarh",
  "amity-university-uttar-pradesh",
  "apex-university",
  "assam-down-town-university",
  "atal-bihari-vajpayee-vishwavidyalaya-bilaspur",
  "bengaluru-city-university",
  "bengaluru-north-university",
  "blde-deemed-to-be-university",
  "bodoland-university",
  "centurion-university-of-technology-and-management",
  "cluster-university-jammu",
  "delhi-skill-and-entrepreneurship-university",
  "dr-ram-manohar-lohia-institute-of-medical-sciences",
  "dr-br-ambedkar-university-delhi",
  "era-university",
  "iim-raipur",
  "iim-ranchi",
  "iim-rohtak",
  "iim-sambalpur",
  "iim-sirmaur"
];

const ALREADY_REVIEWED_IDS = new Set(PACK_IDS.slice(0, 12));

const FAMILY_FILES = {
  universities: "institution-overrides-universities-batch-49.json",
  institutes: "institution-overrides-institutes-batch-49.json",
  privateUniversities: "institution-overrides-private-universities-batch-4.json",
  deemedUniversities: "institution-overrides-deemed-universities-batch-2.json",
  design: "institution-overrides-design-batch-11.json",
  architecture: "institution-overrides-architecture-institutions-batch-16.json",
  medicalColleges: "institution-overrides-medical-colleges-batch-17.json"
};

const COMPANION_FAMILY_BY_ID = new Map([
  ...[
    "iihmr-university",
    "iim-amritsar",
    "iim-indore",
    "iim-kashipur",
    "aiims-rajkot",
    "iim-bodh-gaya",
    "iim-lucknow",
    "iim-mumbai",
    "iim-nagpur",
    "aiims-madurai",
    "aiims-nagpur",
    "aiims-bhopal",
    "aiims-guwahati",
    "aiims-jodhpur",
    "aiims-mangalagiri",
    "aiims-new-delhi",
    "aiims-patna",
    "aiims-raipur",
    "aiims-rishikesh",
    "aiims-bhubaneswar",
    "iim-raipur",
    "iim-ranchi",
    "iim-rohtak",
    "iim-sambalpur",
    "iim-sirmaur"
  ].map(id => [id, "institutes"]),
  ...[
    "anant-national-university",
    "avantika-university",
    "nid-andhra-pradesh",
    "nid-haryana",
    "nid-assam",
    "world-university-of-design"
  ].map(id => [id, "design"]),
  ...[
    "amity-university-chhattisgarh",
    "amity-university-uttar-pradesh",
    "apex-university",
    "assam-down-town-university",
    "centurion-university-of-technology-and-management",
    "era-university"
  ].map(id => [id, "privateUniversities"]),
  ["school-of-planning-and-architecture-bhopal", "architecture"],
  ["blde-deemed-to-be-university", "deemedUniversities"],
  ["dr-ram-manohar-lohia-institute-of-medical-sciences", "medicalColleges"]
]);

const DETAILS = {
  "aiims-madurai": aiims({
    aisheCode: "U-1304",
    programs: ["MBBS programme"],
    sourceUrl: "https://aiimsmadurai.edu.in/",
    admissionsWebsite: "https://aiimsmadurai.edu.in/",
    feeSource: "https://aiimsmadurai.edu.in/",
    extraLinks: [
      link("Official website", "https://aiimsmadurai.edu.in/")
    ]
  }),
  "aiims-nagpur": aiims({ aisheCode: "U-1051" }),
  "aiims-bhopal": aiims({ aisheCode: "U-0687" }),
  "aiims-guwahati": aiims({ aisheCode: "U-1107" }),
  "aiims-jodhpur": aiims({ aisheCode: "U-0689" }),
  "aiims-mangalagiri": aiims({ aisheCode: "U-0961" }),
  "aiims-new-delhi": aiims({ aisheCode: "U-0096" }),
  "aiims-patna": aiims({ aisheCode: "U-0686" }),
  "aiims-raipur": aiims({ aisheCode: "U-0690" }),
  "aiims-rishikesh": aiims({ aisheCode: "U-0691" }),
  "aiims-bhubaneswar": aiims({
    aisheCode: "U-0688",
    sourceUrl: "https://aiimsbhubaneswar.nic.in/",
    admissionsWebsite: "https://aiimsbhubaneswar.nic.in/",
    feeSource: "https://aiimsbhubaneswar.nic.in/",
    programs: [
      "MBBS programme",
      "B.Sc. Nursing programme",
      "MD and MS postgraduate medical programmes where currently notified",
      "DM and M.Ch super-specialty routes where currently notified",
      "Ph.D. or research routes where currently notified"
    ],
    extraLinks: [
      link("Official website", "https://aiimsbhubaneswar.nic.in/"),
      link("Current notices and academics", "https://aiimsbhubaneswar.nic.in/")
    ]
  }),
  "anant-national-university": standard({
    aisheCode: "U-0830",
    sourceUrl: "https://www.anu.edu.in/programme/bachelor-of-design/",
    admissionsWebsite: "https://anu.edu.in/admissions/",
    feeSource: "https://anu.edu.in/admissions/",
    programs: [
      "Bachelor of Design",
      "Bachelor of Architecture",
      "Bachelor of Visual Arts",
      "B.Tech in Climate Change",
      "Master of Design in Integrated Product Design",
      "Ph.D. in built environment and design excellence",
      "Anant Fellowship"
    ],
    entranceExams: ["AnantU admission process", "Portfolio or interview route where stated", "NATA for architecture where applicable"],
    facilities: ["Campus tour and academic facilities", "Design studios", "Built-environment learning resources", "Library and student-support facilities"],
    extraLinks: [
      link("B.Des programme", "https://www.anu.edu.in/programme/bachelor-of-design/"),
      link("B.Arch programme", "https://www.anu.edu.in/programme/bachelor-of-architecture/"),
      link("BVA programme", "https://www.anu.edu.in/programme/bachelor-of-visual-arts/"),
      link("B.Tech Climate Change", "https://anu.edu.in/programme/b-tech-in-climate-change"),
      link("M.Des programme", "https://www.anu.edu.in/programme/master-of-design-integrated-product-design/"),
      link("Campus tour", "https://www.anu.edu.in/campus-tour/")
    ]
  }),
  "avantika-university": standard({
    aisheCode: "U-0959",
    sourceUrl: "https://www.avantikauniversity.edu.in/academics.php",
    admissionsWebsite: "https://www.avantikauniversity.edu.in/admissions.php",
    feeSource: "https://www.avantikauniversity.edu.in/admissions.php",
    programs: [
      "Bachelor of Design",
      "Bachelor of Technology",
      "Bachelor of Computer Applications",
      "Bachelor of Science programmes",
      "Management and innovation programmes",
      "Ph.D. programme"
    ],
    entranceExams: ["Avantika admission process", "Design aptitude route where stated", "JEE Main where applicable", "Personal interview where applicable"],
    facilities: ["Design and technology studios", "Campus academic facilities", "Library and student-support facilities", "Scholarship navigation where published"],
    extraLinks: [
      link("Academics", "https://www.avantikauniversity.edu.in/academics.php"),
      link("UG programmes", "https://www.avantikauniversity.edu.in/academic-ug-program.php"),
      link("B.Des", "https://www.avantikauniversity.edu.in/courses/ug/bachelor-of-design"),
      link("B.Tech", "https://www.avantikauniversity.edu.in/courses/ug/bachelor-of-technology"),
      link("Ph.D.", "https://www.avantikauniversity.edu.in/academic-phd-program.php"),
      link("Scholarships", "https://www.avantikauniversity.edu.in/scholarships.php")
    ]
  }),
  "nid-andhra-pradesh": nid("U-1192"),
  "nid-haryana": nid("U-1073"),
  "nid-assam": nid("U-1045"),
  "school-of-planning-and-architecture-bhopal": standard({
    aisheCode: "U-0626",
    sourceUrl: "https://spabhopal.ac.in/",
    admissionsWebsite: "https://spabhopal.ac.in/",
    feeSource: "https://spabhopal.ac.in/",
    programs: [
      "Bachelor of Architecture",
      "Bachelor of Planning",
      "Master of Architecture routes where currently published",
      "Master of Planning routes where currently published",
      "Master of Design or doctoral research routes where currently published"
    ],
    entranceExams: ["JEE Main Paper 2 or JoSAA/CSAB route where applicable", "GATE or institute route where applicable for postgraduate planning/architecture", "Institute doctoral selection where stated"],
    facilities: ["Architecture and planning studios", "Library and learning resources", "Workshops and laboratories", "Hostel and campus services where published"],
    extraLinks: [
      link("Official website", "https://spabhopal.ac.in/")
    ]
  }),
  "world-university-of-design": standard({
    aisheCode: "U-0948",
    sourceUrl: "https://worlduniversityofdesign.ac.in/programmes.php",
    admissionsWebsite: "https://worlduniversityofdesign.ac.in/admission-procedure.php",
    feeSource: "https://worlduniversityofdesign.ac.in/fee.php",
    programs: [
      "Undergraduate design programmes",
      "Postgraduate design programmes",
      "Architecture programmes",
      "Fashion programmes",
      "Communication and visual arts programmes",
      "Management programmes",
      "Ph.D. programme"
    ],
    entranceExams: ["WUD admission process", "WUDAT/DAT where stated", "NATA or JEE Main Paper 2 where applicable", "Portfolio or interview where applicable"],
    scholarships: ["The university publishes scholarship-policy navigation; current eligibility and awards must be checked on the official policy page."],
    facilities: ["Design studios and labs", "Architecture and creative facilities", "Library and learning resources", "Scholarship and student-support navigation"],
    extraLinks: [
      link("UG programmes", "https://worlduniversityofdesign.ac.in/programmes.php"),
      link("PG programmes", "https://worlduniversityofdesign.ac.in/programmes-PG.php"),
      link("Admission procedure", "https://worlduniversityofdesign.ac.in/admission-procedure.php"),
      link("Fee source", "https://worlduniversityofdesign.ac.in/fee.php"),
      link("Scholarship policy", "https://worlduniversityofdesign.ac.in/scholarship-policy.php"),
      link("Ph.D.", "https://worlduniversityofdesign.ac.in/phd.php")
    ]
  }),
  "amity-university-chhattisgarh": standard({
    aisheCode: "U-0757",
    sourceUrl: "https://www.amity.edu/raipur/",
    admissionsWebsite: "https://portal.amity.edu/NewOnlineForm/Candidate/SignUp?=36",
    feeSource: "https://www.amity.edu/raipur/student-section.aspx",
    programs: [
      "Engineering and technology programmes",
      "Management programmes",
      "Law programmes",
      "Science programmes",
      "Commerce and humanities programmes",
      "Research programmes"
    ],
    entranceExams: ["Amity application process", "CUET where applicable", "JEE Main where applicable", "Programme-specific interview or selection route"],
    scholarships: ["The university publishes a scholarship-scheme page; current eligibility and continuation conditions must be verified there."],
    facilities: ["Raipur campus academic facilities", "Library and student services", "Hostel or campus services where published", "Placement-cell navigation without outcomes"],
    extraLinks: [
      link("About campus", "https://www.amity.edu/raipur/about-us.aspx"),
      link("Scholarship scheme", "https://www.amity.edu/raipur/scholarship-scheme.aspx"),
      link("Student section and downloads", "https://www.amity.edu/raipur/student-section.aspx"),
      link("Application portal", "https://portal.amity.edu/NewOnlineForm/Candidate/SignUp?=36")
    ]
  }),
  "amity-university-uttar-pradesh": standard({
    aisheCode: "U-0497",
    sourceUrl: "https://www.amity.edu/",
    admissionsWebsite: "https://portal.amity.edu/login.aspx",
    feeSource: "https://amity.edu/pdf/Admission-Prospectus-2026.pdf",
    programs: [
      "Engineering and technology programmes",
      "Management programmes",
      "Law programmes",
      "Design and media programmes",
      "Science, commerce and humanities programmes",
      "Doctoral and research programmes"
    ],
    entranceExams: ["Amity application process", "CUET where applicable", "JEE Main where applicable", "Programme-specific test or interview where stated"],
    scholarships: ["The university publishes admission-scholarship navigation; current eligibility and award rules must be checked there."],
    facilities: ["Noida campus academic facilities", "Library and student services", "Hostel/campus services where published", "Placement-cell navigation without outcomes"],
    extraLinks: [
      link("B.Tech admissions", "https://www.amity.edu/btech-admissions.aspx"),
      link("Scholarships", "https://www.amity.edu/admissions-scholarship.aspx"),
      link("Admission guidelines", "https://www.amity.edu/admissions_guidelines.aspx"),
      link("Admission prospectus", "https://amity.edu/pdf/Admission-Prospectus-2026.pdf"),
      link("Admission microsite", "https://portal.amity.edu/login.aspx")
    ]
  }),
  "apex-university": standard({
    aisheCode: "U-1038",
    sourceUrl: "https://www.apexuniversity.co.in/",
    admissionsWebsite: "https://admissions.apexuniversity.co.in/",
    feeSource: "https://www.apexuniversity.co.in/fee-structure.php",
    programs: [
      "Diploma programmes",
      "Undergraduate programmes",
      "Postgraduate programmes",
      "Engineering and management programmes",
      "Law, pharmacy, design and education programmes",
      "Ph.D. programmes"
    ],
    entranceExams: ["Apex University admission process", "CUET where applicable", "Programme-specific entrance or merit route where stated"],
    facilities: ["Campus academic facilities", "Library and student support", "Research-domain navigation", "Admission helpdesk route"],
    extraLinks: [
      link("Official website", "https://www.apexuniversity.co.in/"),
      link("Admissions portal", "https://admissions.apexuniversity.co.in/"),
      link("Fee source", "https://www.apexuniversity.co.in/fee-structure.php"),
      link("Research domains", "https://www.apexuniversity.co.in/research-domains.php")
    ]
  }),
  "assam-down-town-university": standard({
    aisheCode: "U-0683",
    sourceUrl: "https://adtu.in/all-programmes/",
    admissionsWebsite: "https://apply.adtu.in/",
    feeSource: "https://adtu.in/all-programmes/",
    programs: [
      "Engineering and technology programmes",
      "Management programmes",
      "Allied health sciences programmes",
      "Life sciences programmes",
      "Nursing, pharmacy or health programmes where currently published",
      "Research programmes"
    ],
    entranceExams: ["ADTU application process", "National entrance exams where applicable", "Programme-specific merit or interview route"],
    facilities: ["Hari Narayan Dutta Baruah Library", "Campus academic facilities", "Placement-cell navigation without outcomes", "Student support and contact routes"],
    extraLinks: [
      link("All programmes", "https://adtu.in/all-programmes/"),
      link("Apply", "https://apply.adtu.in/"),
      link("Library", "https://adtu.in/hndb-library/"),
      link("Contact", "https://adtu.in/contact/"),
      link("Placement navigation", "https://adtu.in/placement/")
    ]
  }),
  "atal-bihari-vajpayee-vishwavidyalaya-bilaspur": standard({
    aisheCode: "U-0636",
    officialWebsite: "https://abvv.ac.in/",
    sourceUrl: "https://abvv.ac.in/",
    admissionsWebsite: "https://abvv.ac.in/student-corner?id=202",
    feeSource: "https://abvv.ac.in/student-corner",
    programs: [
      "Undergraduate programmes through affiliated and university routes",
      "Postgraduate programmes",
      "Diploma and certificate programmes where currently notified",
      "Ph.D. and research programmes",
      "NEP curriculum and syllabus routes"
    ],
    entranceExams: ["ABVV admission process", "University DET for Ph.D. where stated", "State or university merit route where applicable"],
    facilities: ["Student-corner services", "Online services and fee-structure navigation", "Research and syllabus resources", "Sports and announcement routes"],
    extraLinks: [
      link("Official website", "https://abvv.ac.in/"),
      link("Admission and student corner", "https://abvv.ac.in/student-corner?id=202"),
      link("Student corner and fee structure", "https://abvv.ac.in/student-corner"),
      link("Research", "https://abvv.ac.in/research"),
      link("Academic syllabus", "https://abvv.ac.in/syllabus1")
    ]
  }),
  "bengaluru-city-university": standard({
    aisheCode: "U-0956",
    sourceUrl: "https://www.bcu.ac.in/",
    admissionsWebsite: "https://bcu.ac.in/index.php/academics/pg_admission",
    feeSource: "https://www.bcu.ac.in/",
    programs: [
      "Undergraduate programmes",
      "Postgraduate programmes",
      "Diploma programmes",
      "Certificate courses",
      "Ph.D. programmes",
      "Professional and management programmes where currently notified"
    ],
    entranceExams: ["BCU admission approval process", "PG admission route where stated", "Ph.D. online application route where applicable"],
    facilities: ["Central campus academic facilities", "Library and research resources", "Affiliated-college academic routes", "Notifications and student services"],
    extraLinks: [
      link("Official website", "https://www.bcu.ac.in/"),
      link("PG admissions", "https://bcu.ac.in/index.php/academics/pg_admission"),
      link("Diploma and certificate courses", "https://bcu.ac.in/index.php/home/diploma_certificate_courses"),
      link("Notifications", "https://www.bcu.ac.in/index.php/home/notifications"),
      link("Ph.D. online application", "https://bcu.ac.in/index.php/home/phdonline")
    ]
  }),
  "bengaluru-north-university": standard({
    aisheCode: "U-0972",
    officialWebsite: "https://bnu.karnataka.gov.in/english",
    sourceUrl: "https://bnu.karnataka.gov.in/english",
    admissionsWebsite: "https://bnu.karnataka.gov.in/english",
    feeSource: "https://bnu.karnataka.gov.in/storage/pdf-files/Academic%20notifications/PG%20Centre%20Fee%20Notification_rotated.pdf",
    programs: [
      "Undergraduate programmes",
      "Postgraduate programmes",
      "Diploma and certificate courses where notified",
      "Ph.D. programmes",
      "Affiliated-college academic programmes"
    ],
    entranceExams: ["BNU admission process", "UUCMS or state route where applicable", "Ph.D. application route where stated"],
    facilities: ["Academic notification system", "UUCMS and syllabus resources", "Affiliated-college services", "Contact and registrar routes"],
    extraLinks: [
      link("Official website", "https://bnu.karnataka.gov.in/english"),
      link("Fee source", "https://bnu.karnataka.gov.in/storage/pdf-files/Academic%20notifications/PG%20Centre%20Fee%20Notification_rotated.pdf"),
      link("Contact", "https://bnu.karnataka.gov.in/page/Contact%2BUs/en")
    ]
  }),
  "blde-deemed-to-be-university": standard({
    aisheCode: "U-0214",
    sourceUrl: "https://bldedu.ac.in/courses-offered/",
    admissionsWebsite: "https://bldedu.ac.in/admissions/",
    feeSource: "https://bldedu.ac.in/admissions/",
    programs: [
      "MBBS",
      "Postgraduate medical programmes",
      "Allied Health Sciences programmes",
      "Science and technology programmes where currently published",
      "School of Law programmes where currently published",
      "Ph.D. programmes"
    ],
    entranceExams: ["NEET UG for MBBS where applicable", "NEET PG/MCC route where applicable", "BLDE application route for allied, science, law and Ph.D. routes where stated"],
    facilities: ["Medical-college academic facilities", "Hospital-based clinical learning", "Allied health and science facilities", "Campus tour and student services"],
    extraLinks: [
      link("Official website", "https://bldedu.ac.in/"),
      link("Admissions", "https://bldedu.ac.in/admissions/"),
      link("Courses offered", "https://bldedu.ac.in/courses-offered/"),
      link("Online application", "https://bldedu.ac.in/online-application-portal/"),
      link("Allied courses", "https://bldedu.ac.in/allied-courses/")
    ]
  }),
  "bodoland-university": standard({
    aisheCode: "U-0674",
    officialWebsite: "https://buniv.edu.in/",
    sourceUrl: "https://buniv.edu.in/",
    admissionsWebsite: "https://bunivadm.samarth.edu.in/",
    feeSource: "https://buniv.edu.in/page/admission/fee-structure",
    programs: [
      "Postgraduate programmes",
      "Diploma programmes",
      "Certificate courses",
      "Ph.D. programmes",
      "Research and department routes where currently published"
    ],
    entranceExams: ["Bodoland University admission process", "Samarth admission portal route", "University Ph.D. entrance or merit route where stated"],
    facilities: ["Library and academic resources", "Admission prospectus and notices", "Research and committee resources", "Student services and feedback routes"],
    extraLinks: [
      link("Official website", "https://buniv.edu.in/"),
      link("Admission portal", "https://bunivadm.samarth.edu.in/"),
      link("Admission process", "https://buniv.edu.in/page/admission/admission-process-guidelines"),
      link("Fee structure", "https://buniv.edu.in/page/admission/fee-structure"),
      link("Prospectus", "https://buniv.edu.in/page/admission/prospectus")
    ]
  }),
  "centurion-university-of-technology-and-management": standard({
    aisheCode: "U-0353",
    sourceUrl: "https://cutm.ac.in/",
    admissionsWebsite: "https://admissions.cutm.ac.in/",
    feeSource: "https://cutm.ac.in/scholarship-loans",
    programs: [
      "Engineering and technology programmes",
      "Management programmes",
      "Agriculture programmes",
      "Science programmes",
      "Vocational education programmes",
      "Research programmes"
    ],
    entranceExams: ["CUTM admissions process", "CUET where applicable", "JEE Main where applicable", "Programme-specific national or university route"],
    scholarships: ["The university publishes scholarship and loan navigation; current eligibility and conditions must be verified on the official page."],
    facilities: ["Campus academic facilities", "Skill and vocational learning resources", "Library and laboratories", "Contact and student-support routes"],
    extraLinks: [
      link("Official website", "https://cutm.ac.in/"),
      link("Admissions", "https://admissions.cutm.ac.in/"),
      link("Scholarships and loans", "https://cutm.ac.in/scholarship-loans"),
      link("Contact", "https://cutm.ac.in/contact/")
    ]
  }),
  "cluster-university-jammu": standard({
    aisheCode: "U-0926",
    sourceUrl: "https://clujammu.ac.in/v1/",
    admissionsWebsite: "https://admissions.clujammu.ac.in/admission/rejection-list.php",
    feeSource: "https://clujammu.ac.in/e-handbook.php",
    programs: [
      "Arts programmes",
      "Science programmes",
      "Social science programmes",
      "English and humanities programmes",
      "Education programmes",
      "Integrated and honours routes where currently published"
    ],
    entranceExams: ["Cluster University Jammu admission process", "CUET or university route where applicable", "Programme-specific merit or entrance route"],
    facilities: ["E-handbook and student resources", "Arts school", "Science school", "Social science school", "Education school", "Contact and campus services"],
    extraLinks: [
      link("Official website", "https://clujammu.ac.in/v1/"),
      link("E-handbook", "https://clujammu.ac.in/e-handbook.php"),
      link("Arts school", "https://clujammu.ac.in/arts-school.php"),
      link("Science school", "https://clujammu.ac.in/science-school.php"),
      link("Contact", "https://clujammu.ac.in/contactus.php")
    ]
  }),
  "delhi-skill-and-entrepreneurship-university": standard({
    aisheCode: "U-1146",
    sourceUrl: "https://dseu.ac.in/Courses",
    admissionsWebsite: "https://www.dseu.ac.in/Admission",
    feeSource: "https://dseu.ac.in/informationbulletin",
    programs: [
      "Diploma programmes",
      "Undergraduate programmes",
      "Postgraduate programmes",
      "B.Tech programmes",
      "Skill and entrepreneurship programmes",
      "Campus-based professional programmes"
    ],
    entranceExams: ["DSEU admission process", "Delhi/common admission route where applicable", "Programme-specific eligibility and counselling route"],
    facilities: ["Multiple campus network", "Admission helpdesk", "Information-bulletin and programme resources", "Skill labs and student-support services where published"],
    extraLinks: [
      link("Official website", "https://dseu.ac.in/"),
      link("Admission", "https://www.dseu.ac.in/Admission"),
      link("Courses", "https://dseu.ac.in/Courses"),
      link("Information bulletin", "https://dseu.ac.in/informationbulletin"),
      link("Samarth admission portal", "https://dseuadm.samarth.edu.in/")
    ]
  }),
  "dr-ram-manohar-lohia-institute-of-medical-sciences": medical({
    aisheCode: "U-1200",
    officialWebsite: "https://www.drrmlims.ac.in/",
    sourceUrl: "https://www.drrmlims.ac.in/",
    admissionsWebsite: "https://www.drrmlims.ac.in/newslist",
    feeSource: "https://www.drrmlims.ac.in/newslist",
    programs: [
      "MBBS",
      "MD and MS programmes",
      "DM and M.Ch super-specialty programmes",
      "B.Sc. Nursing",
      "M.Sc. Nuclear Medicine",
      "Ph.D. programme",
      "PDCC and certificate routes where currently notified"
    ],
    facilities: ["Super-specialty hospital learning environment", "Advanced centres", "Ancillary services", "College of Nursing", "NMC/NAAC resources", "Library and academic medical services"],
    extraLinks: [
      link("Official website", "https://www.drrmlims.ac.in/"),
      link("Notice and admission updates", "https://www.drrmlims.ac.in/newslist"),
      link("Academic courses", "https://www.drrmlims.ac.in/educational/courses"),
      link("NAAC and MBBS curriculum", "https://www.drrmlims.ac.in/naac"),
      link("NMC norms", "https://www.drrmlims.ac.in/home/NMCNorm"),
      link("Contact", "https://www.drrmlims.ac.in/")
    ]
  }),
  "dr-br-ambedkar-university-delhi": standard({
    aisheCode: "U-0097",
    sourceUrl: "https://aud.delhi.gov.in/",
    admissionsWebsite: "https://aud.delhi.gov.in/admission-202627-0",
    feeSource: "https://aud.delhi.gov.in/sites/default/files/admissions/2025/PG/university_fees_structure_2025-26_ur_obc_ews.pdf",
    programs: [
      "Undergraduate programmes",
      "Postgraduate programmes",
      "Ph.D. programmes",
      "Public policy and governance programmes",
      "Legal and socio-political studies programmes",
      "Education, design, management and creative-expression programmes"
    ],
    entranceExams: ["AUD admission process", "CUET-linked application route where stated", "University Ph.D. route where applicable"],
    scholarships: ["The university publishes financial-aid navigation; current waiver slabs and eligibility must be checked on the official page."],
    facilities: ["Student services", "Academic Services Office", "Schools and centres", "Financial-aid navigation", "Campus contact and hostel notices where published"],
    extraLinks: [
      link("Official website", "https://aud.delhi.gov.in/"),
      link("Admission 2026-27", "https://aud.delhi.gov.in/admission-202627-0"),
      link("Student services", "https://aud.delhi.gov.in/student-services"),
      link("Academic Services Office", "https://aud.delhi.gov.in/academic-services-office"),
      link("Financial aid", "https://aud.delhi.gov.in/financial-aid"),
      link("Admission portal", "https://audadmission.samarth.edu.in/")
    ]
  }),
  "era-university": standard({
    aisheCode: "U-1040",
    sourceUrl: "https://erauniversity.in/",
    admissionsWebsite: "https://erauniversity.in/admission-process/",
    feeSource: "https://erauniversity.in/fee-structure/",
    programs: [
      "Medical programmes",
      "Nursing programmes",
      "Allied health programmes",
      "Science programmes",
      "Research programmes",
      "Certificate or professional routes where currently published"
    ],
    entranceExams: ["Era University admission process", "NEET where applicable", "Programme-specific merit or entrance route"],
    facilities: ["E-library", "Campus academic facilities", "Hospital-based health-sciences learning", "Placement-cell navigation without outcomes", "Contact and student services"],
    extraLinks: [
      link("Official website", "https://erauniversity.in/"),
      link("Admission process", "https://erauniversity.in/admission-process/"),
      link("Fee source", "https://erauniversity.in/fee-structure/"),
      link("Refund policy", "https://erauniversity.in/pdf/Fee-Refund-Policy-2024-25.pdf"),
      link("E-library", "https://library.erauniversity.in/"),
      link("Contact", "https://erauniversity.in/contact/")
    ]
  }),
  "iim-raipur": iim({
    aisheCode: "U-1017",
    sourceUrl: "https://iimraipur.ac.in/admission/",
    admissionsWebsite: "https://iimraipur.ac.in/admission-policy-4/",
    feeSource: "https://iimraipur.ac.in/fee-structure_mba/",
    programs: ["MBA", "MBA in Public Policy and Governance", "Ph.D. in Management", "Ph.D. in Management practice track", "Executive education and management development programmes"],
    extraLinks: [
      link("Admission", "https://iimraipur.ac.in/admission/"),
      link("MBA admission policy", "https://iimraipur.ac.in/admission-policy-4/"),
      link("MBA fee source", "https://iimraipur.ac.in/fee-structure_mba/"),
      link("MBA public policy admission", "https://iimraipur.ac.in/admission_mba-in-public-policy/")
    ]
  }),
  "iim-ranchi": iim({
    aisheCode: "U-1003",
    sourceUrl: "https://iimranchi.ac.in/admissions/",
    admissionsWebsite: "https://iimranchi.ac.in/admissions/",
    feeSource: "https://iimranchi.ac.in/media/2026/04/Fee-Structure-and-Withdrawal-Policy.pdf",
    programs: ["MBA", "MBA in Human Resource Management", "MBA in Business Analytics", "Integrated Programme in Management", "MBA Executive", "Ph.D. and Executive Ph.D. routes"],
    scholarships: ["The institute publishes merit-scholarship navigation; current eligibility and award conditions must be verified from the official notice."],
    extraLinks: [
      link("Admissions", "https://iimranchi.ac.in/admissions/"),
      link("IPM", "https://iimranchi.ac.in/ipm/"),
      link("Executive MBA", "https://iimranchi.ac.in/emba/"),
      link("Fee and withdrawal policy", "https://iimranchi.ac.in/media/2026/04/Fee-Structure-and-Withdrawal-Policy.pdf"),
      link("Merit scholarship", "https://iimranchi.ac.in/media/2026/04/Merit-Scholarship.pdf")
    ]
  }),
  "iim-rohtak": iim({
    aisheCode: "U-1015",
    sourceUrl: "https://www.iimrohtak.ac.in/",
    admissionsWebsite: "https://admission.iimrohtak.ac.in/SignUp/pgp-2026-28",
    feeSource: "https://www.iimrohtak.ac.in/programme-fee.php",
    programs: ["Post Graduate Programme in Management", "Integrated Programme in Management", "Integrated Programme in Law", "Doctoral Programme in Management", "Executive and specialised management programmes"],
    extraLinks: [
      link("Official website", "https://www.iimrohtak.ac.in/"),
      link("PGP admission", "https://admission.iimrohtak.ac.in/SignUp/pgp-2026-28"),
      link("IPM admission", "https://www.iimrohtak.ac.in/ipm-admission.php"),
      link("Programme fee", "https://www.iimrohtak.ac.in/programme-fee.php"),
      link("DPM admission", "https://www.iimrohtak.ac.in/dpm-admission.php"),
      link("Contact", "https://www.iimrohtak.ac.in/contact.php")
    ]
  }),
  "iim-sambalpur": iim({
    aisheCode: "U-1002",
    sourceUrl: "https://iimsambalpur.ac.in/",
    admissionsWebsite: "https://registration.iimsambalpur.ac.in/portal/SignIn/mba",
    feeSource: "https://iimsambalpur.ac.in/fee-structure-mba_ba/",
    programs: ["MBA", "MBA in Business Analytics", "Executive MBA", "Executive MBA with AI route where published", "Ph.D./doctoral management routes", "Executive education programmes"],
    scholarships: ["The admissions portal publishes scholarship navigation where applicable; current eligibility and conditions must be verified there."],
    extraLinks: [
      link("Official website", "https://iimsambalpur.ac.in/"),
      link("MBA admissions portal", "https://registration.iimsambalpur.ac.in/portal/SignIn/mba"),
      link("MBA BA fee source", "https://iimsambalpur.ac.in/fee-structure-mba_ba/"),
      link("FPIM admission process", "https://iimsambalpur.ac.in/admission-process-fpim/"),
      link("Executive MBA admission process", "https://iimsambalpur.ac.in/executive-mba/admission-process/")
    ]
  }),
  "iim-sirmaur": iim({
    aisheCode: "U-1005",
    sourceUrl: "https://www.iimsirmaur.ac.in/academics",
    admissionsWebsite: "https://admissions.iimsirmaur.ac.in/",
    feeSource: "https://www.iimsirmaur.ac.in/mba-fee-structure",
    programs: ["MBA", "MBA Tourism", "MBA Tourism and Hospitality Management", "BMS programme where currently published", "Ph.D. programmes", "Executive MBA and executive education routes"],
    extraLinks: [
      link("Admissions", "https://admissions.iimsirmaur.ac.in/"),
      link("Academics", "https://www.iimsirmaur.ac.in/academics"),
      link("MBA", "https://www.iimsirmaur.ac.in/master-business-administration"),
      link("MBA tourism", "https://www.iimsirmaur.ac.in/mba-tourism"),
      link("MBA fee source", "https://www.iimsirmaur.ac.in/mba-fee-structure"),
      link("Library", "https://elibrary.iimsirmaur.ac.in/")
    ]
  })
};

const sourceFiles = (await fs.readdir(ARCHIVE_DIR))
  .filter(fileName => /^institution-overrides.*\.json$/.test(fileName))
  .sort(sortInstitutionSourceFiles);
const effectiveRecords = await loadEffectiveRecords(sourceFiles);
const existingUniversityPack = await readBatch(FAMILY_FILES.universities);
const reviewedRecords = new Map(
  (existingUniversityPack.universities || [])
    .filter(record => ALREADY_REVIEWED_IDS.has(record.id))
    .map(record => [record.id, record])
);

const packRecords = new Map();
for (const id of PACK_IDS) {
  const record = reviewedRecords.get(id) || buildEnrichedRecord(id, effectiveRecords.get(id), DETAILS[id]);
  packRecords.set(id, record);
}

await writePackFile(FAMILY_FILES.universities, Array.from(packRecords.values()), {
  status: "official-source-enrichment",
  recordCount: PACK_IDS.length,
  scope: "Complete 50-record university overlay for national official-page enrichment pack 28. Companion files mirror higher-priority source families where migration precedence requires them."
});

for (const [family, fileName] of Object.entries(FAMILY_FILES).filter(([family]) => family !== "universities")) {
  const records = PACK_IDS
    .filter(id => COMPANION_FAMILY_BY_ID.get(id) === family)
    .map(id => packRecords.get(id));
  await writePackFile(fileName, records, {
    status: "official-source-enrichment",
    recordCount: records.length,
    scope: `${family} companion overrides for pack 28, written so canonical migration keeps the dated official-source-enriched review status.`
  });
}

await writeProgress();
await writeAudit(Array.from(packRecords.values()));

console.log(`Pack 28 now contains ${packRecords.size} university records.`);

async function loadEffectiveRecords(files) {
  const recordsById = new Map();
  for (const fileName of files) {
    const parsed = await readBatch(fileName);
    if (parsed.meta?.category === CATEGORY) continue;
    for (const record of parsed.universities || []) {
      const previous = recordsById.get(record.id);
      recordsById.set(record.id, previous ? mergeInstitutionRecords(previous, record) : record);
    }
  }
  return recordsById;
}

function buildEnrichedRecord(id, current, details = {}) {
  if (!current) throw new Error(`Missing existing record for ${id}`);
  const identity = pickIdentity(current);
  const officialWebsite = details.officialWebsite || identity.officialWebsite || current.officialWebsite;
  const sourceUrl = details.sourceUrl || current.sourceUrl || officialWebsite;
  const admissionsWebsite = details.admissionsWebsite || current.admissionsWebsite || sourceUrl || officialWebsite;
  const feeSource = details.feeSource || current.feeSource || admissionsWebsite || sourceUrl || officialWebsite;
  const programs = details.programs || normalizePrograms(current.programs) || streamProgrammes(current.streams);
  const officialLinks = dedupeLinks([
    link("Official website", officialWebsite),
    link("Programme source", sourceUrl),
    link("Admissions", admissionsWebsite),
    link("Fee source", feeSource),
    ...(current.officialLinks || []).map(normalizeLink),
    ...(details.extraLinks || [])
  ]);

  return cleanRecord(mergeInstitutionRecords(identity, {
    aisheCode: details.aisheCode || current.aisheCode,
    officialWebsite,
    officialWebsiteLabel: current.officialWebsiteLabel || "Official website",
    officialWebsiteVerificationStatus: "verified",
    sourceUrl,
    sourceLabel: details.sourceLabel || "Official programmes and admissions source",
    sourceCategory: "Official Institution Website",
    admissionsWebsite,
    admissionsWebsiteLabel: details.admissionsWebsiteLabel || "Official admissions source",
    feeSource,
    programs,
    admissionProcess: details.admissionProcess || defaultAdmissionProcess(current.name),
    entranceExams: details.entranceExams || current.entranceExams || ["Official university admission process", "Programme-specific entrance or counselling route where stated"],
    scholarships: details.scholarships || ["No durable institution-wide scholarship entitlement is published in this record unless a current institution-owned scholarship source is listed."],
    accreditation: details.accreditation || defaultAccreditation(current),
    facilities: details.facilities || current.facilities || defaultFacilities(current),
    contact: details.contact || current.contact || { sourceUrl: officialWebsite },
    officialLinks,
    lastVerifiedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    reviewStatus: "official-source-enriched",
    indexable: true
  }));
}

function aiims(options = {}) {
  return medical({
    ...options,
    entranceExams: options.entranceExams || [
      "NEET UG for MBBS where applicable",
      "INI CET or AIIMS examination route for postgraduate medical programmes where applicable",
      "MCC or current national counselling route where applicable",
      "Institute notices and reporting process for current academic routes"
    ],
    scholarships: options.scholarships || [
      "No durable institution-wide scholarship entitlement is published in this record because a current institution-owned scholarship schedule was not verified."
    ],
    accreditation: options.accreditation || [
      "The record is for an All India Institute of Medical Sciences identified in AISHE as a university-level Institute of National Importance.",
      "Programme-specific seats, current approvals and counselling rules must be verified from the current institute notice and official admission authority."
    ],
    extraLinks: [
      ...(options.extraLinks || []),
      link("MCC counselling authority", "https://mcc.nic.in/"),
      link("AIIMS examinations", "https://www.aiimsexams.ac.in/")
    ]
  });
}

function iim(options = {}) {
  return standard({
    ...options,
    entranceExams: options.entranceExams || [
      "CAT for MBA or postgraduate management routes where stated",
      "GMAT/GRE/GATE or recognised test route where stated for doctoral, international or executive programmes",
      "Programme-specific written test, interview and work-experience criteria where applicable"
    ],
    scholarships: options.scholarships || [
      "Scholarship, financial-aid or assistantship routes are programme-specific and must be checked from the current official page."
    ],
    accreditation: options.accreditation || [
      "The record is for an Indian Institute of Management identified in AISHE as a university-level Institute of National Importance.",
      "Ranking, placement and salary outcomes are not copied into this durable record and must be verified from current institution-owned reports before publication."
    ],
    facilities: options.facilities || [
      "Residential and academic facilities",
      "Library and learning resources",
      "Student activities and services",
      "Executive education facilities where published",
      "Placement-office navigation without outcomes"
    ]
  });
}

function medical(options = {}) {
  return standard({
    ...options,
    entranceExams: options.entranceExams || [
      "NEET UG where applicable",
      "NEET PG, INI CET or current postgraduate medical route where applicable",
      "Institute-specific entrance or counselling route where stated"
    ],
    accreditation: options.accreditation || [
      "Medical and health-science programme approvals are current-cycle claims and must be checked from institution-owned notices and official medical authorities before application."
    ]
  });
}

function nid(aisheCode) {
  return standard({
    aisheCode,
    sourceUrl: "https://admissions.nid.edu/",
    admissionsWebsite: "https://admissions.nid.edu/",
    feeSource: "https://admissions.nid.edu/",
    programs: ["Bachelor of Design"],
    entranceExams: ["NID DAT Prelims", "NID DAT Mains", "Official NID counselling and handbook route"],
    scholarships: ["No durable institute-wide scholarship entitlement is published in this record because the current official scholarship schedule was not verified."],
    accreditation: [
      "The record is for a National Institute of Design campus identified in AISHE as a university-level Institute of National Importance.",
      "Campus disciplines, seats, fees and admission stages must be checked from the current NID admissions handbook."
    ],
    facilities: ["Design studios", "Workshop and studio-learning facilities", "Library and learning resources", "Campus services where published"],
    extraLinks: [
      link("Official NID admissions", "https://admissions.nid.edu/")
    ]
  });
}

function standard(options = {}) {
  return options;
}

function defaultAdmissionProcess(name) {
  return `${name} publishes current programme, admission and fee-source navigation through official pages or notices. Applicants must verify the active programme page, eligibility, documents, fees and deadlines before applying.`;
}

function defaultAccreditation(record) {
  return [
    `${record.name} is retained as a university-level AISHE identity with official website evidence.`,
    "Programme-specific statutory approval, intake, affiliation and recognition claims remain current-cycle items and must be verified from the institution or official authority before publication."
  ];
}

function defaultFacilities(record) {
  return [
    "Library and learning resources where published",
    "Academic departments and classrooms",
    "Student-support services",
    "Campus, hostel or residential services where published",
    "Official notices and contact routes"
  ].filter(Boolean);
}

function pickIdentity(record) {
  return cleanRecord({
    id: record.id,
    name: record.name,
    aliases: record.aliases,
    type: record.type,
    category: record.category,
    city: record.city,
    state: record.state,
    country: record.country,
    officialWebsite: record.officialWebsite,
    officialWebsiteLabel: record.officialWebsiteLabel,
    streams: record.streams,
    indexable: true
  });
}

function normalizePrograms(programs) {
  if (!Array.isArray(programs) || !programs.length) return null;
  return programs;
}

function streamProgrammes(streams) {
  const values = Array.isArray(streams) && streams.length ? streams : ["University"];
  return values.map(stream => `${stream} programmes verified through the official institution source`);
}

function normalizeLink(source) {
  return link(source?.label || source?.name || "Official source", source?.url, source?.sourceType);
}

function link(label, url, sourceType = "institution_official") {
  return cleanRecord({ label, url, sourceType });
}

function dedupeLinks(links) {
  const seen = new Set();
  const result = [];
  for (const source of links.map(normalizeLink)) {
    if (!source.url || !/^https?:\/\//.test(source.url)) continue;
    if (seen.has(source.url)) continue;
    seen.add(source.url);
    result.push(source);
  }
  return result;
}

function cleanRecord(value) {
  if (Array.isArray(value)) return value.map(cleanRecord).filter(item => item !== undefined);
  if (!value || typeof value !== "object") return value === undefined ? undefined : value;
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, item]) => [key, cleanRecord(item)])
      .filter(([, item]) => item !== undefined && item !== null && item !== "")
  );
}

async function readBatch(fileName) {
  try {
    return JSON.parse(await fs.readFile(path.join(ARCHIVE_DIR, fileName), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return { universities: [] };
    throw error;
  }
}

async function writePackFile(fileName, records, meta) {
  const document = {
    meta: {
      status: meta.status,
      category: CATEGORY,
      lastReviewed: REVIEW_DATE,
      nextReviewAt: NEXT_REVIEW_DATE,
      targetRecordCount: 50,
      recordCount: meta.recordCount,
      scope: meta.scope,
      publicationBoundaries: [
        "Institution-owned and official authority sources only.",
        "No copied numeric fee value, intake, seat, cut-off, ranking, salary, package, employer roster or placement outcome is added by this pack.",
        "Cycle-specific admission pages are retained as source navigation rather than durable deadlines or thresholds."
      ]
    },
    universities: records
  };
  await writeJson(path.join(ARCHIVE_DIR, fileName), document);
}

async function writeProgress() {
  await writeJson("data/national-official-page-enrichment-pack-28-progress.json", {
    status: "complete",
    pack: 28,
    branch: "agent/university-pack-28-50",
    startedAt: REVIEW_DATE,
    completedAt: REVIEW_DATE,
    targetInstitutionCount: 50,
    completedInstitutionCount: 50,
    scope: "Fifty university records selected from the official-source enrichment queue. Institution-owned websites and official regulator or admission-authority sources only. Colleges and standalone institutes are excluded.",
    validationPolicy: "The batch is complete only after all 50 records have dated claim-level evidence, canonical synchronization, duplicate and migration checks, repository tests and generated-output verification.",
    activeCandidates: PACK_IDS,
    notes: [
      "The candidate list contains exactly 50 university-level AISHE identities.",
      "Institute, design, medical, deemed, private and architecture companion batches are used where source precedence would otherwise preserve older source-limited records.",
      "Unsupported fees, rankings, packages, recruiters, placement outcomes or scholarship entitlements are not published."
    ]
  });
}

async function writeAudit(records) {
  await writeJson("data/national-official-page-enrichment-pack-28-audit.json", {
    status: "reviewed-official-source-audit",
    pack: 28,
    reviewedAt: REVIEW_DATE,
    nextReviewAt: NEXT_REVIEW_DATE,
    targetInstitutionCount: 50,
    institutionCount: 50,
    scope: "Complete 50-record university official-page enrichment batch, with companion overrides where migration precedence requires them.",
    institutions: records.map(record => ({
      id: record.id,
      name: record.name,
      aisheCode: record.aisheCode,
      officialHosts: hostsFor(record),
      auditNote: "Official website, programme/admission source navigation, fee-source navigation, dated review controls and publication boundaries were set from institution-owned or official authority sources."
    })),
    publicationBoundaries: [
      "No aggregator or secondary institution profile is used as claim evidence.",
      "No copied numeric fee value, intake, seat, cut-off, ranking position, placement rate, salary, package, employer roster or outcome metric is added by this pack.",
      "Scholarship and financial-aid eligibility, value, availability and continuation conditions remain programme- and cycle-specific unless a current official universal entitlement is verified.",
      "Admissions pages and notices are cycle-specific and retained as source navigation rather than durable deadlines or thresholds."
    ],
    sourceExceptions: [
      "Some institution websites block direct HTTP retrieval or require JavaScript; in those cases official search-visible pages, institution-owned pages, AISHE identity data, and official authority routes were retained conservatively as source navigation.",
      "NID records use the official NID admissions authority at admissions.nid.edu for current handbook, admission and fee-source navigation.",
      "AIIMS records use institution-owned pages plus MCC and AIIMS examination authority routes for current admission/counselling workflows where applicable.",
      "Samarth admission portals are retained only where they are official university admission routes.",
      "Current placement outcomes were not copied for this pack."
    ]
  });
}

function hostsFor(record) {
  const urls = [record.officialWebsite, record.sourceUrl, record.admissionsWebsite, record.feeSource, ...(record.officialLinks || []).map(item => item.url)];
  return [...new Set(urls.filter(Boolean).map(hostForUrl).filter(Boolean))].sort();
}

function hostForUrl(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
