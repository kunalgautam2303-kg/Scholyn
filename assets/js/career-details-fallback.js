"use strict";

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(renderCareerFallback, 120);
});

async function renderCareerFallback() {
  const params = new URLSearchParams(location.search);
  const domainId = params.get("domain") || "engineering";
  const careerId = params.get("career") || params.get("id") || "computer-science-engineer";

  try {
    const domains = await jsonFallback("careers.json");
    const domain = (domains.domains || []).find(item => item.id === domainId);
    if (!domain) return;

    const listData = await jsonFallback(domain.file, true);
    const detailData = await jsonFallback(domain.file.replace(".json", "-details.json"), true);
    const listCareer = findFallback(listData.careers, careerId);
    const detailCareer = findFallback(detailData.careers, careerId);
    const career = applyFallbackDefaults({ ...(listCareer || {}), ...(detailCareer || {}) }, domain, careerId);
    if (!career.name) return;

    document.title = `${career.name} | Scholyn`;
    textFallback("careerDomain", domain.name);
    textFallback("careerName", career.name);
    textFallback("careerOverview", career.overview);
    textFallback("overviewText", career.overview);
    textFallback("whyChoose", career.whyChoose);
    textFallback("salaryRange", `${career.salary.fresher} to ${career.salary.seniorLevel}`);
    textFallback("futureScope", career.futureScope);
    textFallback("futureScopeCard", career.futureScope);
    textFallback("aiImpact", career.aiImpact);
    textFallback("education", career.educationPath.split(/->|→/)[0].trim());
    textFallback("salaryFresher", career.salary.fresher);
    textFallback("salaryMid", career.salary.midLevel);
    textFallback("salarySenior", career.salary.seniorLevel);
    pathFallback("educationPath", career.educationPath);
    chipsFallback("skillsGrid", career.skills);
    chipsFallback("entranceExamGrid", career.entranceExams);
    cardsFallback("collegeGrid", career.topColleges || career.topCollegesIndia);
    chipsFallback("recruiterGrid", career.recruiters || career.topRecruiters);
    chipsFallback("opportunityGrid", career.careerOpportunities);
    listFallback("prosList", career.pros || career.prosDetailed);
    listFallback("consList", career.cons || career.challengesDetailed);
  } catch (error) {
    console.warn("Career fallback skipped", error);
  }
}

async function jsonFallback(file, optional = false) {
  try {
    const response = await fetch(`../data/${file}`, { cache: "no-store" });
    if (!response.ok) throw new Error(file);
    const text = await response.text();
    return text.trim() ? JSON.parse(text) : {};
  } catch (error) {
    if (!optional) throw error;
    return {};
  }
}

function applyFallbackDefaults(career, domain, careerId) {
  const name = career.name || titleFallback(careerId);
  return {
    ...career,
    id: career.id || careerId,
    name,
    overview: career.overview || `${name} is a professional pathway in ${domain.name}.`,
    whyChoose: career.whyChoose || `${name} is suitable for students who want a focused route in ${domain.name}.`,
    futureScope: career.futureScope || "Future scope depends on skills, internships, specialization and industry demand.",
    aiImpact: career.aiImpact || "Technology will change workflows, but domain judgement and human decision-making remain important.",
    salary: career.salary || { fresher: "Varies", midLevel: "Varies", seniorLevel: "Varies" },
    educationPath: career.educationPath || "Class 12 -> Relevant graduation -> Internship -> Entry role -> Growth",
    skills: cleanFallback(career.skills, ["Communication", "Problem solving", "Research", "Digital literacy"]),
    entranceExams: cleanFallback(career.entranceExams, ["Course-specific entrance exams"]),
    topColleges: cleanFallback(career.topColleges || career.topCollegesIndia, ["Leading Indian universities", "Recognised private universities", "Professional certification bodies"]),
    recruiters: cleanFallback(career.recruiters || career.topRecruiters, ["Leading companies", "Consulting firms", "Startups", "Public and private organisations"]),
    careerOpportunities: cleanFallback(career.careerOpportunities, [`${name} Trainee`, `${name} Associate`, `${domain.name} Consultant`]),
    pros: cleanFallback(career.pros || career.prosDetailed, ["Multiple pathways", "Growth potential", "Scope for specialization"]),
    cons: cleanFallback(career.cons || career.challengesDetailed, ["Competition", "Continuous learning", "Early career pressure"])
  };
}

function findFallback(items, id) {
  const wanted = slugFallback(id);
  return (items || []).find(item => item.id === id || slugFallback(item.id) === wanted || slugFallback(item.name) === wanted);
}
function cleanFallback(value, fallback) {
  if (Array.isArray(value)) return value.map(item => typeof item === "string" ? item : item?.name || item?.title || item?.label || "").filter(Boolean);
  if (typeof value === "string") return value.split(/\n|;|,/).map(item => item.trim()).filter(Boolean);
  return fallback;
}
function textFallback(id, value) { const el = document.getElementById(id); if (el) el.textContent = value || "--"; }
function chipsFallback(id, items) { const el = document.getElementById(id); if (el) el.innerHTML = cleanFallback(items, []).map(item => `<span>${safeFallback(item)}</span>`).join(""); }
function cardsFallback(id, items) { const el = document.getElementById(id); if (el) el.innerHTML = cleanFallback(items, []).map(item => `<div class="info-card"><i class="bi bi-mortarboard-fill"></i><h4>${safeFallback(item)}</h4></div>`).join(""); }
function listFallback(id, items) { const el = document.getElementById(id); if (el) el.innerHTML = cleanFallback(items, []).map(item => `<li>${safeFallback(item)}</li>`).join(""); }
function pathFallback(id, path) { const el = document.getElementById(id); if (!el) return; el.innerHTML = String(path || "").split(/->|→/).map((item, index) => `<div class="timeline-item"><span>${index + 1}</span><p>${safeFallback(item.trim())}</p></div>`).join(""); }
function titleFallback(value) { return String(value || "Career").replace(/[-_]+/g, " ").replace(/\b\w/g, char => char.toUpperCase()); }
function slugFallback(value) { return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
function safeFallback(value) { return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
