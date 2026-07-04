"use strict";

const sharedDetailFiles40 = {
  "allied-medicine": ["medicine-details.json"],
  "life-science-environment": ["pure-sciences-research-details.json", "medicine-details.json"],
  "computer-application-it": ["computer-applications-it-details.json", "ai-data-science-details.json"],
  "data-science-artificial-intelligence": ["ai-data-science-details.json"],
  "commerce-accounts": ["finance-details.json", "commerce-finance-details.json"],
  "finance-banking": ["finance-details.json"],
  "education-training": ["education-details.json"],
  "hotel-management": ["hospitality-tourism-details.json"],
  defense: ["defence-public-services-details.json"],
  "ethical-hacking": ["cybersecurity-ethical-hacking-details.json"],
  "food-agriculture": ["agriculture-environment-details.json"],
  "animation-graphics": ["media-details.json", "performing-arts-details.json"],
  "film-making": ["media-details.json", "performing-arts-details.json"],
  "marketing-advertising": ["media-details.json", "management-details.json"]
};

const careerAliases40 = {
  "medical-lab-technologist": ["medical-laboratory-technologist"],
  "medical-laboratory-technologist": ["medical-lab-technologist"],
  "radiology-technologist": ["radiographer"],
  radiographer: ["radiology-technologist"],
  "speech-language-therapist": ["speech-therapist"],
  "speech-therapist": ["speech-language-therapist"],
  "emergency-medical-technician-emt": ["emergency-medical-technician"],
  "lab-technician": ["medical-laboratory-technologist", "medical-lab-technologist"]
};

document.addEventListener("DOMContentLoaded", initCareer40);

async function initCareer40() {
  const p = new URLSearchParams(location.search);
  const domainId = p.get("domain") || "engineering";
  const careerId = p.get("career") || p.get("id") || "computer-science-engineer";
  try {
    const domains = await load40("careers.json");
    const domain = (domains.domains || []).find(d => d.id === domainId) || { id: domainId, name: toTitle40(domainId), file: `${domainId}.json` };
    const list = await load40(domain.file).catch(() => ({ careers: [] }));
    const listCareers = list.careers || [];
    const listCareer = listCareers.find(c => c.id === careerId) || null;
    const detailCareers = await loadDetailsForDomain40(domain);
    const base = findMatchingDetail40(listCareer || { id: careerId, name: toTitle40(careerId) }, detailCareers) || {};
    const premium = await load40(`${domainId}-premium-details.json`).catch(() => ({ careers: [] }));
    const rich = findMatchingDetail40(listCareer || { id: careerId, name: toTitle40(careerId) }, premium.careers || []) || {};
    const auto = makeAutoCareer40(listCareer || base || { id: careerId, name: toTitle40(careerId) }, domain, listCareers);
    const career = { ...auto, ...base, ...rich, id: careerId, name: listCareer?.name || rich.name || base.name || auto.name || toTitle40(careerId) };
    render40(career, domain);
  } catch (error) {
    console.warn("40 section renderer failed", error);
  }
}

async function load40(file) {
  const res = await fetch(`../data/${file}`, { cache: "no-store" });
  if (!res.ok) throw new Error(file);
  return res.json();
}

async function loadDetailsForDomain40(domain) {
  const primary = domain.file.replace(".json", "-details.json");
  const files = [...new Set([primary, ...(sharedDetailFiles40[domain.id] || [])])];
  const loaded = await Promise.all(files.map(file => load40(file).catch(() => ({ careers: [] }))));
  const careers = [];
  loaded.forEach(data => {
    (data.careers || []).forEach(career => {
      if (!careers.some(item => item.id === career.id)) careers.push(career);
    });
  });
  return careers;
}

function findMatchingDetail40(career, details) {
  if (!career || !Array.isArray(details)) return null;
  const ids = new Set([career.id, ...(careerAliases40[career.id] || [])].filter(Boolean));
  const byId = details.find(item => ids.has(item.id));
  if (byId) return byId;
  const name = normalizeName40(career.name);
  return details.find(item => normalizeName40(item.name) === name) || null;
}

function makeAutoCareer40(career, domain, allCareers) {
  const name = career?.name || toTitle40(career?.id || "career");
  const t = getAutoTemplate40(domain);
  const related = (allCareers || []).filter(x => x.id !== career?.id).slice(0, 4).map(x => x.name);
  return {
    id: career?.id || slug40(name),
    name,
    overview: `${name} ${t.overview}`,
    whyChoose: `${name} is suitable for students who want ${t.whyChoose}`,
    duration: t.duration,
    recommendedStream: t.recommendedStream,
    difficultyLevel: t.difficultyLevel,
    futureDemand: t.futureDemand,
    eligibility: t.eligibility,
    educationPath: t.educationPath,
    salary: t.salary,
    futureScope: t.futureScope,
    aiImpact: t.aiImpact,
    skills: t.skills,
    entranceExams: t.entranceExams,
    topColleges: t.topColleges,
    recruiters: t.recruiters,
    careerOpportunities: t.careerOpportunities,
    relatedCareers: related,
    dailyWork: [`Research and plan work related to ${name}.`, "Use professional tools and methods.", "Coordinate with teams, clients or stakeholders.", "Document work and improve outcomes."],
    keyResponsibilities: [`Understand requirements for ${name}.`, "Apply subject knowledge to practical tasks.", "Maintain quality, deadlines and ethical standards.", "Present outcomes clearly."],
    specializations: [name, `${domain.name} Research`, `${domain.name} Consulting`, `${domain.name} Operations`],
    industriesHiring: t.industriesHiring,
    topRecruiters: t.recruiters,
    eligibilityDetailed: t.eligibilityDetailed,
    streamSelection: t.streamSelection,
    entranceExamDetails: t.entranceExams.map(exam => ({ name: exam, purpose: "Admission, eligibility or professional progression route", officialWebsite: "" })),
    topCollegesIndia: t.topColleges,
    topCollegesAbroad: t.topCollegesAbroad,
    scholarships: ["Merit scholarships", "Need-based aid", "Government scholarships", "Institute financial aid"],
    skillsRequired: t.skillsRequired,
    softwareUsed: t.softwareUsed,
    subjectsStudied: t.subjectsStudied,
    salaryDetailed: t.salary,
    globalSalary: "International salary varies by country, role, employer, portfolio, experience and work authorization.",
    careerGrowth: ["Student", "Intern", `Entry-level ${name}`, "Specialist", "Manager/Lead", "Senior Expert or Entrepreneur"],
    workEnvironment: t.workEnvironment,
    workEnvironmentDetailed: [t.workEnvironment, "Projects, deadlines, teamwork and continuous learning are common in this pathway."],
    aiImpactDetailed: [t.aiImpact, "Students should learn digital tools and focus on judgement, ethics, creativity and domain expertise."],
    futureScopeDetailed: [t.futureScope, "The best outcomes come from fundamentals, internships, projects and professional networking."],
    pros: t.pros,
    cons: t.cons,
    prosDetailed: t.pros,
    challengesDetailed: t.cons,
    similarCareers: related,
    successStories: [`Students can enter ${name} through the right course, internships, portfolio or project work, and consistent skill building.`],
    latestTrends: t.latestTrends,
    faqs: [
      { question: `What is ${name}?`, answer: `${name} ${t.overview}` },
      { question: "Which stream is recommended?", answer: t.recommendedStream },
      { question: "Is this career future-ready?", answer: t.futureScope }
    ],
    videos: ["Official institute videos", "Career talks", "Skill-building lectures"],
    books: t.books,
    certifications: t.certifications,
    portfolioGuide: [`Build 3-5 projects related to ${name}.`, "Document process and outcome.", "Add internships and certificates."],
    internshipOpportunities: ["Apply through college placement cells.", "Build project proof before applying.", "Use internships, volunteering and live projects."]
  };
}

function getAutoTemplate40(domain) {
  const id = domain?.id || "";
  const name = domain?.name || "Career";
  const base = {
    overview: `is a professional career in ${name} focused on practical skills, problem solving and career growth.`,
    whyChoose: "a structured pathway, multiple job options and scope to build professional expertise.",
    duration: "3-4 years for undergraduate study; higher study depends on specialization",
    recommendedStream: "Depends on course eligibility; check the institution before applying.",
    difficultyLevel: "Moderate to High",
    futureDemand: "Strong with the right skills and specialization",
    eligibility: "Class 12 eligibility depends on the course and institution. Some programs may require specific subjects or entrance tests.",
    educationPath: "Class 12 -> Relevant degree/diploma -> Projects or internship -> Entry-level role -> Specialization or higher study",
    salary: { fresher: "₹2.5-6 LPA", midLevel: "₹6-15 LPA", seniorLevel: "₹15-40+ LPA" },
    futureScope: "Strong for students who build practical skills, communication, digital literacy and domain expertise.",
    aiImpact: "AI will automate routine work and increase demand for professionals who can use tools with judgement and ethics.",
    skills: ["Communication", "Problem Solving", "Research", "Digital Literacy", "Teamwork"],
    entranceExams: ["CUET", "University Entrance Tests", "Institute Admission Process"],
    topColleges: ["Leading central universities", "State universities", "Private universities", "Specialized institutes"],
    topCollegesAbroad: ["University of Oxford", "University of Cambridge", "National University of Singapore", "University of Toronto"],
    recruiters: ["Private companies", "Startups", "Consulting firms", "Government bodies", "Research organisations"],
    careerOpportunities: ["Specialist", "Consultant", "Research Associate", "Coordinator", "Manager"],
    industriesHiring: [name, "Consulting", "Research", "Education", "Government", "Private sector"],
    pros: ["Multiple pathways", "Scope for specialization", "Transferable skills", "Growing demand"],
    cons: ["Competition", "Continuous learning required", "Early career uncertainty"],
    eligibilityDetailed: { class12: "Complete Class 12 from a recognized board.", undergraduate: "Choose a relevant undergraduate degree or diploma.", postgraduate: "Higher study is useful for specialization and senior roles." },
    streamSelection: { science: "Useful for technical and research-linked routes.", commerce: "Useful for business and management-linked routes.", humanities: "Useful for communication, policy, design and service-linked routes." },
    skillsRequired: { core: ["Domain knowledge", "Analytical thinking", "Communication"], technical: ["Digital tools", "Research tools", "Presentation tools"], personal: ["Discipline", "Curiosity", "Adaptability"] },
    softwareUsed: ["Excel", "Presentation tools", "Research tools", `${name} specific tools`],
    subjectsStudied: ["Core domain subjects", "Projects", "Professional skills", "Ethics", "Digital tools"],
    latestTrends: ["AI-assisted work", "Digital transformation", "Sustainability", "Skill-based hiring", "Global collaboration"],
    books: ["Introductory textbooks", "Industry case studies", "Skill development books"],
    certifications: ["NPTEL/SWAYAM courses", "Tool certifications", "Industry workshops", "Internship certificates"],
    workEnvironment: "Professional workplaces, institutions, consultancies, startups, field locations or hybrid teams depending on the role."
  };
  if (id.includes("medicine") || id.includes("life-science") || id.includes("food-agriculture") || id.includes("geography")) return merge40(base, { overview: "is a science-linked healthcare career focused on patient care, diagnostics, rehabilitation, life systems, environment, research and public wellbeing.", recommendedStream: "Science with PCB for healthcare and life science; Science/Geography for environment and geospatial routes.", eligibility: "Class 12 with PCB is preferred for health and life science routes; some allied health courses may have institute-specific requirements.", educationPath: "Class 12 with PCB/Science -> Relevant allied health degree/diploma -> Clinical/lab/field exposure -> Internship -> Specialist role", salary: { fresher: "₹3-7 LPA", midLevel: "₹7-18 LPA", seniorLevel: "₹18-50+ LPA" }, entranceExams: ["NEET UG", "CUET", "University Entrance Tests", "Institute Admission Process"], topColleges: ["AIIMS Delhi", "CMC Vellore", "Manipal Academy", "Jamia Hamdard", "Delhi University", "BHU"], recruiters: ["Hospitals", "Diagnostics labs", "Research institutes", "Rehabilitation centres", "Healthcare companies"], skills: ["Scientific Thinking", "Observation", "Patient Care", "Lab/Clinical Skills", "Data Handling"], softwareUsed: ["Excel", "Lab systems", "Hospital information systems", "Research databases", "Statistical tools"], subjectsStudied: ["Biology", "Anatomy", "Physiology", "Clinical Practice", "Research Methods"], careerOpportunities: ["Clinical Practice", "Diagnostics", "Rehabilitation", "Research", "Public Health"] });
  return base;
}

function merge40(base, override) { return { ...base, ...override, skillsRequired: { ...base.skillsRequired, ...(override.skillsRequired || {}) }, eligibilityDetailed: { ...base.eligibilityDetailed, ...(override.eligibilityDetailed || {}) }, streamSelection: { ...base.streamSelection, ...(override.streamSelection || {}) } }; }
function slug40(v) { return String(v || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function normalizeName40(v) { return String(v || "").toLowerCase().replace(/&/g, "and").replace(/technologist/g, "technician").replace(/laboratory/g, "lab").replace(/[^a-z0-9]+/g, " ").trim(); }
function toTitle40(v) { return String(v || "").replace(/([A-Z])/g, " $1").replace(/[-_]/g, " ").replace(/^./, c => c.toUpperCase()); }

function render40(career, domain) {
  const old = document.getElementById("career40Sections");
  if (old) old.remove();
  document.body.classList.add("has-career-40");
  const wrap = document.createElement("div");
  wrap.id = "career40Sections";
  wrap.innerHTML = sections40(career, domain).map((s, i) => section40(i + 1, s[0], s[1])).join("");
  const before = document.querySelector(".career-cta") || document.querySelector(".page-footer");
  if (before?.parentNode) before.parentNode.insertBefore(wrap, before);
}

function sections40(c, d) {
  return [
    ["Career Overview", grid40([["What is this career?", c.overview || `${c.name} is a professional career in ${d.name}.`], ["What professionals do", listText40(c.dailyWork || defDaily(c))], ["Why this career matters", c.whyChoose || "It helps industries solve problems and create value."], ["Industries", chips40(c.industriesHiring || c.careerOpportunities || defIndustries(d))]])],
    ["Quick Snapshot", grid40([["Career Category", d.name], ["Duration", c.duration || defDuration(d)], ["Recommended Stream", c.recommendedStream || defStream(d)], ["Difficulty Level", c.difficultyLevel || "Moderate to High"], ["Future Demand", c.futureDemand || c.futureScope || "Strong with right skills"], ["AI Impact", c.aiImpact || "AI will change workflows and increase skill expectations"], ["Starting Salary", c.salary?.fresher || "Varies"], ["Experienced Salary", c.salary?.seniorLevel || "Can grow with expertise"], ["Global Opportunities", c.globalOpportunities || "Available for strong profiles"]])],
    ["Is This Career Right For You?", grid40([["Ideal if you", listText40(c.rightFit?.idealIfYou || defIdeal(c))], ["May not be ideal if", listText40(c.rightFit?.mayNotBeIdealIf || defNotIdeal())]])],
    ["Career Summary", note40(c.careerSummary || c.overview || `${c.name} combines learning, practical exposure and professional growth.`)],
    ["Daily Work", list40(c.dailyWork || defDaily(c))],
    ["Key Responsibilities", list40(c.keyResponsibilities || defResp(c))],
    ["Career Specializations", chips40(c.specializations || defSpecial(c, d))],
    ["Career Opportunities", opportunities40(c.careerOpportunitiesDetailed || c.careerOpportunities || defIndustries(d))],
    ["Industries Hiring", chips40(c.industriesHiring || c.careerOpportunities || defIndustries(d))],
    ["Top Recruiters", chips40(c.topRecruiters || c.recruiters || defRecruiters())],
    ["Eligibility", object40(c.eligibilityDetailed) || note40(c.eligibility || "Eligibility depends on stream, course and institution rules.")],
    ["Step-by-Step Career Roadmap", steps40(c.stepByStepRoadmap || splitPath(c.educationPath))],
    ["Stream Selection", object40(c.streamSelection) || object40(defStreamSelection(d))],
    ["Entrance Exams", exams40(c.entranceExamDetails || (c.entranceExams || []).map(x => ({ name: x, purpose: "Admission route", officialWebsite: "" })))],
    ["Top Colleges in India", cards40(c.topCollegesIndia || c.topColleges || defIndianColleges(d))],
    ["Top Colleges Abroad", cards40(c.topCollegesAbroad || defGlobalColleges())],
    ["Scholarships", list40(c.scholarships || ["Merit scholarships", "Need-based aid", "Government scholarships", "Institute financial aid"])],
    ["Skills Required", object40(c.skillsRequired) || chips40(c.skills || defSkills())],
    ["Software & Tools Used", chips40(c.softwareUsed || ["Excel", "Presentation tools", "Research tools", `${d.name} specific tools`])],
    ["Subjects You Will Study", chips40(c.subjectsStudied || ["Core subjects", "Projects", "Professional skills", "Ethics", "Digital tools"])],
    ["Salary", object40(c.salaryDetailed || c.salary) || note40("Salary varies by skills, college, role, city and employer.")],
    ["Global Salary", note40(c.globalSalary || "International salary varies by country, role, experience, employer and work authorisation.")],
    ["Career Growth", steps40(c.careerGrowth || ["Student", "Intern", "Entry role", "Specialist", "Manager", "Senior expert"])],
    ["Work Environment", list40(c.workEnvironmentDetailed || c.workEnvironment || ["Office, field, lab, studio, remote or hybrid depending on role.", "Teamwork and deadlines are common."])],
    ["AI Impact", list40(c.aiImpactDetailed || c.aiImpact || ["AI automates routine work.", "Human judgement, creativity and domain expertise remain important."])],
    ["Future Scope", list40(c.futureScopeDetailed || c.futureScope || ["Future scope is strong for skilled and adaptable students."])],
    ["Advantages", list40(c.prosDetailed || c.pros || ["Multiple career options", "Growth potential", "Scope for specialization"])],
    ["Challenges", list40(c.challengesDetailed || c.cons || ["Competition", "Continuous learning", "Early career pressure"])],
    ["Similar Careers", chips40(c.similarCareers || c.relatedCareers || [c.name, `${d.name} Consultant`, `${d.name} Researcher`])],
    ["Success Stories", list40(c.successStories || [`Students can grow into ${c.name} roles through projects, internships and consistent learning.`])],
    ["Latest Trends", list40(c.latestTrends || ["AI-assisted work", "Digital transformation", "Sustainability", "Global collaboration", "Project-based hiring"])],
    ["FAQs", faqs40(c.faqs || [{ question: `What is ${c.name}?`, answer: c.overview || `${c.name} is a professional pathway.` }, { question: "Which stream is preferred?", answer: c.eligibility || "It depends on course eligibility." }, { question: "Is this future-proof?", answer: c.futureScope || "It depends on skills and adaptability." }])],
    ["Videos", list40(c.videos || ["Official institute videos", "Career talks", "Skill-building lectures"])],
    ["Books", list40(c.books || ["Introductory books", "Industry case studies", "Skill development books"])],
    ["Certifications", cards40(c.certifications || ["NPTEL / SWAYAM courses", "Tool certifications", "Industry workshops", "Internship certificates"])],
    ["Portfolio Guide", list40(c.portfolioGuide || [`Build 3-5 projects related to ${c.name}.`, "Document process and outcome.", "Add internships and certificates."])],
    ["Internship Opportunities", list40(c.internshipOpportunities || ["Apply to relevant companies.", "Use college placement cell.", "Build project proof before applying."])],
    ["Study Resources", resources40(c.studyResources || [{ label: "Career Library", url: "index.html" }, { label: "College Library", url: "../universities/index.html" }])],
    ["Counselor Notes", note40(c.counselorNotes || "Counselors should check aptitude, interest, academic fit, family context, financial planning and long-term motivation before recommending this path.")],
    ["Related Scholyn Resources", chips40(c.relatedScholynResources || ["Career Library", "College Library", "Exam Library", "Psychometric Assessment", "Career Roadmap", "Counselor Dashboard"])]
  ];
}

function section40(n, title, content) { return `<section class="premium-career-section"><div class="container premium-career-shell"><div class="premium-career-header"><div><span>${String(n).padStart(2,"0")} · Scholyn Career Detail</span><h2>${esc(title)}</h2></div></div>${content}</div></section>`; }
function grid40(items) { return `<div class="premium-grid">${items.map(x => `<article class="premium-card"><h3>${esc(x[0])}</h3>${typeof x[1] === "string" && x[1].startsWith("<") ? x[1] : `<p>${esc(x[1])}</p>`}</article>`).join("")}</div>`; }
function cards40(items) { return `<div class="premium-grid">${arr(items).map(x => `<article class="premium-card"><h3>${esc(x)}</h3></article>`).join("")}</div>`; }
function list40(items) { return `<ul class="premium-list">${arr(items).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; }
function listText40(items) { return list40(items); }
function chips40(items) { return `<div class="premium-chips">${arr(items).map(x => `<span class="premium-chip">${esc(x)}</span>`).join("")}</div>`; }
function note40(text) { return `<div class="premium-note">${esc(text)}</div>`; }
function steps40(items) { return `<div class="premium-timeline">${arr(items).map((x,i) => `<div class="premium-step"><b>${i+1}</b><div>${esc(x)}</div></div>`).join("")}</div>`; }
function object40(obj) { if (!obj || typeof obj !== "object" || Array.isArray(obj)) return ""; return grid40(Object.entries(obj).map(([k,v]) => [toTitle40(k), Array.isArray(v) ? listText40(v) : String(v)])); }
function opportunities40(items) { if (Array.isArray(items) && items[0] && typeof items[0] === "object") return grid40(items.map(x => [x.title || x.name, x.description || x.summary || ""])); return cards40(items); }
function exams40(items) { return `<table class="premium-table"><thead><tr><th>Exam</th><th>Purpose</th><th>Website</th></tr></thead><tbody>${arrObj(items).map(x => `<tr><td>${esc(x.name || x)}</td><td>${esc(x.purpose || "Admission route")}</td><td>${x.officialWebsite ? `<a class="premium-link" href="${esc(x.officialWebsite)}" target="_blank" rel="noopener">Open</a>` : "Update soon"}</td></tr>`).join("")}</tbody></table>`; }
function faqs40(items) { return grid40(arrObj(items).map(x => [x.question || x.q, x.answer || x.a || "Update soon"])); }
function resources40(items) { return `<div class="premium-grid">${arrObj(items).map(x => typeof x === "string" ? `<article class="premium-card"><h3>${esc(x)}</h3></article>` : `<article class="premium-card"><h3>${esc(x.label || x.name)}</h3>${x.url ? `<a class="premium-link" href="${esc(x.url)}" target="_blank" rel="noopener">Open Resource</a>` : ""}</article>`).join("")}</div>`; }
function arr(v) { if (!v) return []; if (Array.isArray(v)) return v.map(x => typeof x === "string" ? x : x.name || x.title || x.label || JSON.stringify(x)); if (typeof v === "string") return v.split(/\n|;|,/).map(x => x.trim()).filter(Boolean); return []; }
function arrObj(v) { return Array.isArray(v) ? v : []; }
function splitPath(v) { return String(v || "Class 12 -> Relevant Degree -> Internship -> Entry Role -> Growth").split(/->|→/).map(x => x.trim()).filter(Boolean); }
function defDuration(d) { return d.id === "engineering" ? "4 years for B.Tech/B.E.; 2 years for M.Tech/M.E." : "Depends on course level"; }
function defStream(d) { return d.id === "engineering" ? "Science with PCM" : "Depends on eligibility"; }
function defDaily(c) { return [`Research and plan work related to ${c.name}.`, "Use tools and methods to solve practical problems.", "Coordinate with teams and stakeholders.", "Document work and improve quality."]; }
function defResp(c) { return [`Understand requirements for ${c.name}.`, "Apply technical and analytical knowledge.", "Maintain quality and ethical standards.", "Present outcomes clearly."]; }
function defSpecial(c,d) { return [c.name, `${d.name} Research`, `${d.name} Consulting`, `${d.name} Operations`]; }
function defIndustries(d) { return [d.name, "Consulting", "Research", "Startups", "Government", "Private sector"]; }
function defRecruiters() { return ["Leading companies", "Startups", "Consulting firms", "Research organisations", "Government bodies"]; }
function defIndianColleges(d) { return d.id === "engineering" ? ["IIT Bombay", "IIT Delhi", "IIT Madras", "NIT Trichy", "BITS Pilani"] : ["Leading Indian universities", "Government institutions", "Private universities"]; }
function defGlobalColleges() { return ["MIT", "Stanford University", "University of Cambridge", "National University of Singapore"]; }
function defSkills() { return ["Communication", "Problem solving", "Research", "Digital literacy", "Teamwork"]; }
function defIdeal(c) { return ["You enjoy problem solving.", "You can work consistently.", "You are curious about this field.", `You want to explore ${c.name}.`]; }
function defNotIdeal() { return ["You dislike continuous learning.", "You want results without preparation.", "You dislike deadlines or feedback."]; }
function defStreamSelection(d) { return { "Science PCM": "Strong route for technical careers.", "Science PCB": "Suitable for life-science linked routes depending on eligibility.", "Commerce/Humanities": "Possible for selected allied routes; check eligibility." }; }
function esc(v) { return String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"); }
