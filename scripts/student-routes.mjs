// Short directory guides are separate from full SEO profiles and their freshness queue.
// Each route opens in Scholyn. Sources are optional next steps chosen by the student.
const subjects = {
  law: ["Law","National Law School of India University","https://www.nls.ac.in/admissions/"],
  science: ["Science","University of Delhi admissions","https://admission.uod.ac.in/"],
  computing: ["Computer Science & IT","IGNOU","https://www.ignou.ac.in/"],
  maths: ["Science","Indian Statistical Institute","https://admission.isical.ac.in/"],
  medicine: ["Medicine & Health","NEET UG","https://neet.nta.nic.in/"],
  architecture: ["Architecture","JEE Main","https://jeemain.nta.nic.in/"]
};
const PG = "Postgraduate", graduate = "Graduate entry", professional = "Professional qualifications";
const courses = [
  ["BA LLB","B.A. LL.B. (Hons.)","law","Combine humanities with case law and legal writing in a five-year integrated degree.","Check Class 12 requirements and the participating NLU’s CLAT UG notice."],
  ["BBA LLB","BBA LL.B.",["Law","Symbiosis Law Admission Test","https://www.slat-test.org/"],"Study business management alongside contracts, regulation and legal practice.","Check the campus, five-year course approval and selection rounds after Class 12."],
  ["LLB","LL.B. (three-year)","law","Study legal reasoning and advocacy after a first degree.","Check the qualifying bachelor’s degree and entrance test. NLSIU uses NLSAT for its three-year route.",graduate],
  ["B.Arch","B.Arch","architecture","Develop building designs in a studio and study materials, structures and site planning.","Check current Council of Architecture subject requirements and which aptitude test the college accepts, such as NATA or JEE Main Paper 2A."],
  ["B.Plan","B.Plan","architecture","Map transport, housing and land use to plan towns and cities.","Check the mathematics requirement and whether JEE Main Paper 2B applies."],
  ["BCA","BCA","computing","Bachelor of Computer Applications covers coding, databases and application development.","Check mathematics requirements, lab access and the mode of delivery."],
  ["MCA","MCA","computing","Master of Computer Applications develops software design, algorithms and systems skills.","Check the graduation and mathematics rules for the campus and whether NIMCET applies.",PG],
  ...Object.entries({
    "Computer Science":"algorithms, data structures and programming labs",
    "Information Technology":"networks, databases and systems administration",
    Physics:"mechanics, optics and experimental measurement",
    Chemistry:"organic reactions, analytical chemistry and safe laboratory practice",
    Mathematics:"proofs, calculus and linear algebra",
    Biology:"cell biology, ecology and genetics",
    Biotechnology:"biochemistry, genetics and applications in industry",
    Microbiology:"microbial diversity, microscopy and environmental science"
  }).map(([name,focus])=>["B.Sc.","B.Sc. "+name,"science","Explore "+focus+". Compare practical, project and theory credits across campuses.","Check the Class 12 subject combination, entrance papers and availability of this subject at your chosen university."]),
  ["BS-MS","BS-MS (IISER)",["Science","IISER admissions","https://www.iiseradmission.in/"],"Study several sciences before specialising and undertaking research in an integrated programme.","Check the IAT brochure for the subjects required by each IISER programme.","Integrated"],
  ["B.Stat","B.Stat (ISI)","maths","Learn probability, statistical inference and mathematical modelling.","Check the ISI undergraduate mathematics and English requirements and current selection route."],
  ["B.Math","B.Math (ISI)","maths","Develop proof techniques in algebra, analysis and geometry.","Read the ISI test syllabus and check campus availability."],
  ["BDS","BDS","medicine","Bachelor of Dental Surgery combines oral health sciences with supervised clinical training.","Check NEET UG, counselling, recognition and internship requirements."],
  ["BHMS","BHMS","medicine","Bachelor of Homoeopathic Medicine and Surgery is a regulated AYUSH programme.","Check NEET UG and AYUSH counselling and confirm the college is currently approved."],
  ["B.Pharm","B.Pharm",["Medicine & Health","Pharmacy Council of India","https://www.pci.gov.in/"],"Bachelor of Pharmacy covers medicines, formulations and pharmacy practice.","Verify current PCI approval for the intake, Class 12 sciences and state admission process."],
  ["B.Sc.","B.Sc. Nursing",["Medicine & Health","Indian Nursing Council","https://indiannursingcouncil.org/"],"Study patient care, community nursing and supervised clinical practice.","Check physics, chemistry, biology, English, minimum age and the relevant nursing entrance notice."],
  ["BPT","BPT",["Medicine & Health","National Commission for Allied and Healthcare Professions","https://ncahp.abdm.gov.in/"],"Bachelor of Physiotherapy covers movement, rehabilitation and supervised patient assessment.","Check the current entry notice, clinical rotations, internship and recognition for your batch."],
  ["IPM","IPM (five-year integrated management programme)",["Management","IIM Rohtak","https://www.iimrohtak.ac.in/ipm-admission.php"],"Begin management study after Class 12 and progress to MBA-level work subject to institute rules.","Compare the award, exit options and separate IIM application processes for IPMAT and JIPMAT.","Integrated"],
  ["CA","Chartered Accountancy (CA)",["Commerce","ICAI","https://www.icai.org/"],"Learn accounting, audit and tax through professional exams and practical training.","Compare Foundation and direct entry requirements before registering.",professional],
  ["CS","Company Secretary (CS)",["Commerce","ICSI","https://www.icsi.edu/"],"Study corporate governance, company law and compliance.","Check CSEET eligibility, exemptions and training requirements.",professional],
  ["CMA","Cost and Management Accountancy (CMA)",["Commerce","ICMAI","https://icmai.in/"],"Develop skills in cost analysis, budgeting and management reporting.","Check Foundation and graduate entry options and practical training.",professional],
  ["B.Ed.","B.Ed.",["Education","NCTE","https://ncte.gov.in/"],"Bachelor of Education develops teaching methods through coursework and school placements.","For this graduate route, check your prior degree and teaching subjects. Class 12 applicants can explore integrated teacher education separately.",graduate],
  ["BJMC","BJMC",["Arts & Media","GGSIPU","https://www.ipu.ac.in/"],"Bachelor of Journalism and Mass Communication covers reporting, editing and media production.","Compare studio facilities, portfolio requirements and internship support."],
  ["M.Tech","M.Tech",["Engineering","GATE","https://gate2027.iitm.ac.in/"],"Master of Technology offers advanced engineering study and a specialist project.","Check eligible degrees and GATE paper codes with the department. Admission and assistantships have separate criteria.",PG]
];
export const studentCourses = courses.map(([degree,title,subject,summary,check,level="Undergraduate"])=>{
  const [field,source,url]=subjects[subject] || subject;
  const fields=[field];
  if (/^B\.Sc\. (Computer|Information)/.test(title)) fields.push("Computer Science & IT");
  if (level===professional) fields.push("Finance");
  return {id:"study-"+slug(title),degree,title,fields,level,kind:"Subject overview",supplement:true,
    summary,check,source,url,keywords:[degree,title,field,summary,title.includes("Information Technology")?"BSc IT B.Sc. IT":""].join(" ").trim()};
});
function slug(text){return text.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/-$/,"");}

const engineering="Engineering", management="Management";
export const studentExams = [
  ["BITSAT",engineering,"BITS Pilani","https://admissions.bits-pilani.ac.in/","BITS Admission Test","Match your Class 12 subjects to the first-degree programme before choosing sessions."],
  ["VITEEE",engineering,"VIT","https://viteee.vit.ac.in/","VIT Engineering Entrance Examination","Choose the correct mathematics or biology group and check the branches it permits."],
  ["MET",engineering,"Manipal Academy of Higher Education","https://www.manipal.edu/admissions/entrance-exams","Manipal Entrance Test","Check the programme list for your test phase and campus."],
  ["COMEDK UGET",engineering,"COMEDK","https://www.comedk.org/","Undergraduate Entrance Test for participating engineering colleges","Check participating colleges and the separate counselling registration window."],
  ["IPMAT Rohtak",management,"IIM Rohtak","https://www.iimrohtak.ac.in/ipm-admission.php","Integrated Programme in Management Aptitude Test at IIM Rohtak","Register with Rohtak separately and check the age and school score criteria."],
  ["XAT",management,"XLRI","https://xatonline.in/","Xavier Aptitude Test","Check which institutes need a separate programme application.",PG],
  ["SNAP",management,"Symbiosis International","https://www.snaptest.org/","Symbiosis National Aptitude Test","Select the test dates and pay each intended programme registration fee.",PG],
  ["NMAT",management,"GMAC","https://www.mba.com/exams/nmat","NMAT by GMAC","Check score recipients and each school’s rules for multiple attempts.",PG],
  ["MAT",management,"AIMA","https://mat.aima.in/","Management Aptitude Test","Confirm the test mode and that the school accepts your session.",PG],
  ["SET",management,"Symbiosis International","https://www.set-test.org/","Symbiosis Entrance Test","Confirm that your undergraduate course accepts SET and check its selection rounds."],
  ["SITEEE",engineering,"Symbiosis International","https://www.set-test.org/","Symbiosis Institute of Technology Engineering Entrance Examination","Check the eligible engineering campus and mathematics requirements."],
  ["SLAT","Law","Symbiosis International","https://www.slat-test.org/","Symbiosis Law Admission Test","Compare BA LL.B. and BBA LL.B. options and register for your intended campuses."],
  ["NPAT","Commerce","NMIMS","https://www.nmims.edu/npat/","National Test for Programs After Twelfth","Confirm the course and campus accept NPAT and check the current paper structure."],
  ["JIPMAT",management,"National Testing Agency","https://exams.nta.nic.in/jipmat/","Joint Integrated Programme in Management Admission Test","Check each participating IIM’s Class 10 and 12 criteria and selection process."]
].map(([title,field,source,url,note,check,level="Undergraduate"])=>({
  id:"route-"+slug(title),title,fields:[field],stages:[level],level,note,check,source,url,supplement:true,
  kind:"Official exam route",keywords:source+" "+note
}));
