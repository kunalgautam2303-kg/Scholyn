"use strict";

document.addEventListener("DOMContentLoaded", initializePremiumCareerDetails);

async function initializePremiumCareerDetails() {
    const params = new URLSearchParams(window.location.search);
    const domainId = params.get("domain");
    const careerId = params.get("career") || params.get("id");
    if (!domainId || !careerId) return;

    try {
        const careerData = await premiumLoadJSON("careers.json");
        const domain = (careerData.domains || []).find(item => item.id === domainId);
        if (!domain) return;

        const detailsFile = domain.file.replace(".json", "-details.json");
        const detailData = await premiumLoadJSON(detailsFile);
        const career = (detailData.careers || []).find(item => item.id === careerId);
        if (!career) return;

        renderPremiumSections(career, domain);
    }
    catch (error) {
        console.warn("Premium career sections not loaded", error);
    }
}

async function premiumLoadJSON(fileName) {
    const response = await fetch(`../data/${fileName}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`Unable to load ${fileName}`);
    return response.json();
}

function renderPremiumSections(career, domain) {
    const container = document.createElement("div");
    container.id = "premiumCareerDetails";
    container.innerHTML = buildPremiumHTML(career, domain);

    const relatedSection = document.querySelector("#relatedCareerGrid")?.closest("section");
    const ctaSection = document.querySelector(".career-cta");
    const target = relatedSection || ctaSection || document.querySelector(".page-footer");
    if (target) target.parentNode.insertBefore(container, target);
}

function buildPremiumHTML(career, domain) {
    const sections = [];

    sections.push(section("Quick Snapshot", renderSnapshot(career, domain)));
    sections.push(section("Is This Career Right For You?", renderRightFit(career)));
    sections.push(section("Daily Work", renderListOrText(career.dailyWork || career.workDescription || defaultDailyWork(career))));
    sections.push(section("Key Responsibilities", renderListOrText(career.keyResponsibilities || defaultResponsibilities(career))));
    sections.push(section("Specializations", renderChips(career.specializations || defaultSpecializations(career, domain))));
    sections.push(section("Detailed Career Opportunities", renderOpportunityDetails(career)));
    sections.push(section("Industries Hiring", renderChips(career.industriesHiring || career.careerOpportunities)));
    sections.push(section("Eligibility", renderEligibility(career)));
    sections.push(section("Step-by-Step Career Roadmap", renderRoadmap(career)));
    sections.push(section("Stream Selection", renderStreamSelection(career, domain)));
    sections.push(section("Entrance Exam Details", renderExamDetails(career)));
    sections.push(section("Top Colleges in India", renderCards(career.topCollegesIndia || career.topColleges)));
    sections.push(section("Top Colleges Abroad", renderCards(career.topCollegesAbroad)));
    sections.push(section("Scholarships", renderListOrText(career.scholarships || defaultScholarships())));
    sections.push(section("Skills Required", renderSkillGroups(career)));
    sections.push(section("Software & Tools Used", renderChips(career.softwareUsed || defaultSoftware(domain))));
    sections.push(section("Subjects You Will Study", renderChips(career.subjectsStudied || defaultSubjects(domain))));
    sections.push(section("Salary", renderSalary(career)));
    sections.push(section("Career Growth", renderRoadmapFromArray(career.careerGrowth || defaultGrowth(career))));
    sections.push(section("Work Environment", renderListOrText(career.workEnvironmentDetailed || career.workEnvironment)));
    sections.push(section("AI Impact", renderListOrText(career.aiImpactDetailed || career.aiImpact)));
    sections.push(section("Future Scope", renderListOrText(career.futureScopeDetailed || career.futureScope)));
    sections.push(section("Advantages", renderListOrText(career.prosDetailed || career.pros)));
    sections.push(section("Challenges", renderListOrText(career.challengesDetailed || career.cons)));
    sections.push(section("Similar Careers", renderChips(career.similarCareers || career.relatedCareers)));
    sections.push(section("Latest Trends", renderListOrText(career.latestTrends || defaultTrends(domain))));
    sections.push(section("FAQs", renderFAQs(career.faqs || defaultFAQs(career))));
    sections.push(section("Certifications", renderCards(career.certifications || defaultCertifications(domain))));
    sections.push(section("Portfolio Guide", renderListOrText(career.portfolioGuide || defaultPortfolio(career, domain))));
    sections.push(section("Internship Opportunities", renderListOrText(career.internshipOpportunities || defaultInternships(domain))));
    sections.push(section("Study Resources", renderResources(career.studyResources || defaultResources(domain))));
    sections.push(section("Counselor Notes", renderCounselorNotes(career)));
    sections.push(section("Related Scholyn Resources", renderRelatedScholyn(career, domain)));

    return sections.filter(Boolean).join("");
}

function section(title, content) {
    if (!content || content.includes("premium-empty")) return "";
    return `<section class="premium-career-section"><div class="container premium-career-shell"><div class="premium-career-header"><div><span>Scholyn Career Detail</span><h2>${escapeHTML(title)}</h2></div></div>${content}</div></section>`;
}

function renderSnapshot(career, domain) {
    const salary = career.salary || {};
    const items = [
        ["Career Category", domain.name],
        ["Recommended Stream", career.recommendedStream || getRecommendedStream(domain)],
        ["Duration", career.duration || getDuration(domain)],
        ["Difficulty Level", career.difficultyLevel || "Moderate to High"],
        ["Future Demand", career.futureDemand || career.futureScope || "Strong, depending on skills and specialization"],
        ["AI Impact", career.aiImpact || "AI will change tools and workflows, not remove the need for skilled professionals"],
        ["Starting Salary", salary.fresher || career.startingSalary || "Varies by college, skill and location"],
        ["Experienced Salary", salary.seniorLevel || career.experiencedSalary || "Can grow strongly with experience and specialization"],
        ["Global Opportunities", career.globalOpportunities || "Available for skilled candidates with strong portfolio, projects and communication"]
    ];
    return `<div class="premium-grid">${items.map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(k)}</h3><p>${escapeHTML(v)}</p></article>`).join("")}</div>`;
}

function renderRightFit(career) {
    const fit = career.rightFit || {};
    return `<div class="premium-grid"><article class="premium-card"><h3>Ideal if you</h3>${renderList(fit.idealIfYou || defaultIdeal(career))}</article><article class="premium-card"><h3>May not be ideal if</h3>${renderList(fit.mayNotBeIdealIf || defaultNotIdeal())}</article></div>`;
}

function renderOpportunityDetails(career) {
    const opportunities = career.careerOpportunitiesDetailed || career.opportunityDetails;
    if (Array.isArray(opportunities) && opportunities.length && typeof opportunities[0] === "object") {
        return `<div class="premium-grid">${opportunities.map(item => `<article class="premium-card"><h3>${escapeHTML(item.title || item.name)}</h3><p>${escapeHTML(item.description || item.summary || "")}</p></article>`).join("")}</div>`;
    }
    return renderCards(career.careerOpportunities);
}

function renderEligibility(career) {
    const value = career.eligibilityDetailed;
    if (value && typeof value === "object" && !Array.isArray(value)) {
        return `<div class="premium-grid">${Object.entries(value).map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(toTitle(k))}</h3>${renderListOrText(v)}</article>`).join("")}</div>`;
    }
    return `<div class="premium-note">${escapeHTML(career.eligibility || "Eligibility depends on stream, course, entrance exam and institution requirements.")}</div>`;
}

function renderRoadmap(career) {
    const roadmap = career.stepByStepRoadmap || splitPath(career.educationPath);
    return renderRoadmapFromArray(roadmap);
}

function renderStreamSelection(career, domain) {
    const value = career.streamSelection || defaultStreamSelection(domain);
    if (Array.isArray(value)) return renderCards(value);
    if (typeof value === "object") return `<div class="premium-grid">${Object.entries(value).map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(k)}</h3><p>${escapeHTML(v)}</p></article>`).join("")}</div>`;
    return renderListOrText(value);
}

function renderExamDetails(career) {
    const exams = career.entranceExamDetails || (career.entranceExams || []).map(name => ({ name, purpose: "Admission or selection route for relevant courses.", officialWebsite: "" }));
    if (!exams.length) return renderListOrText("Entrance exams vary by course and institution.");
    return `<table class="premium-table"><thead><tr><th>Exam</th><th>Purpose</th><th>Website</th></tr></thead><tbody>${exams.map(exam => `<tr><td>${escapeHTML(exam.name || exam)}</td><td>${escapeHTML(exam.purpose || "Admission route")}</td><td>${exam.officialWebsite ? `<a class="premium-link" href="${escapeAttr(exam.officialWebsite)}" target="_blank" rel="noopener">Open <i class="bi bi-box-arrow-up-right"></i></a>` : "Update soon"}</td></tr>`).join("")}</tbody></table>`;
}

function renderSalary(career) {
    const salary = career.salaryDetailed || career.salary || {};
    if (typeof salary === "string") return renderListOrText(salary);
    const items = Object.entries(salary).map(([k,v]) => [toTitle(k), v]);
    return `<div class="premium-grid">${items.map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(k)}</h3><p>${escapeHTML(v)}</p></article>`).join("")}</div>`;
}

function renderSkillGroups(career) {
    const skills = career.skillsRequired;
    if (skills && typeof skills === "object" && !Array.isArray(skills)) {
        return `<div class="premium-grid">${Object.entries(skills).map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(toTitle(k))}</h3>${renderChips(v)}</article>`).join("")}</div>`;
    }
    return renderChips(career.skills);
}

function renderFAQs(faqs) {
    if (!Array.isArray(faqs) || !faqs.length) return "";
    return `<div class="premium-grid">${faqs.map(item => `<article class="premium-card"><h3>${escapeHTML(item.question || item.q)}</h3><p>${escapeHTML(item.answer || item.a)}</p></article>`).join("")}</div>`;
}

function renderResources(resources) {
    if (!Array.isArray(resources)) return renderListOrText(resources);
    return `<div class="premium-grid">${resources.map(item => {
        if (typeof item === "string") return `<article class="premium-card"><h3>${escapeHTML(item)}</h3></article>`;
        return `<article class="premium-card"><h3>${escapeHTML(item.label || item.name)}</h3>${item.url ? `<a class="premium-link" href="${escapeAttr(item.url)}" target="_blank" rel="noopener">Open Resource <i class="bi bi-box-arrow-up-right"></i></a>` : ""}</article>`;
    }).join("")}</div>`;
}

function renderCounselorNotes(career) {
    return `<div class="premium-note">${escapeHTML(career.counselorNotes || "For counselors: connect this career with the student's aptitude, subjects, motivation, family context, entrance readiness, financial planning and long-term adaptability before recommending it as a final pathway.")}</div>`;
}

function renderRelatedScholyn(career, domain) {
    const resources = career.relatedScholynResources || ["Career Library", "College Library", "Entrance Exam Planner", "Career Roadmap", "Counselor Dashboard"];
    return renderChips(resources.filter(resource => !/^(?:psychometric|career) assessment$/i.test(resource)));
}

function renderListOrText(value) {
    if (!value) return "";
    if (Array.isArray(value)) return renderList(value);
    if (typeof value === "object") return `<div class="premium-grid">${Object.entries(value).map(([k,v]) => `<article class="premium-card"><h3>${escapeHTML(toTitle(k))}</h3>${renderListOrText(v)}</article>`).join("")}</div>`;
    return `<div class="premium-note">${escapeHTML(value)}</div>`;
}

function renderList(items) {
    const arr = normalize(items);
    return arr.length ? `<ul class="premium-list">${arr.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : "";
}

function renderCards(items) {
    const arr = normalize(items);
    return arr.length ? `<div class="premium-grid">${arr.map(item => `<article class="premium-card"><h3>${escapeHTML(typeof item === "string" ? item : item.name || item.title)}</h3>${typeof item === "object" && item.description ? `<p>${escapeHTML(item.description)}</p>` : ""}</article>`).join("")}</div>` : "";
}

function renderChips(items) {
    const arr = normalize(items);
    return arr.length ? `<div class="premium-chips">${arr.map(item => `<span class="premium-chip">${escapeHTML(item)}</span>`).join("")}</div>` : "";
}

function renderRoadmapFromArray(items) {
    const arr = normalize(items);
    return arr.length ? `<div class="premium-timeline">${arr.map((item, index) => `<div class="premium-step"><b>${index + 1}</b><div>${escapeHTML(item)}</div></div>`).join("")}</div>` : "";
}

function normalize(value) {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean).map(item => typeof item === "string" ? item : item.name || item.title || item.label || JSON.stringify(item));
    if (typeof value === "string") return value.split(/\n|;|,/).map(item => item.trim()).filter(Boolean);
    return [];
}

function splitPath(path) {
    return String(path || "Class 12 -> Relevant degree or training -> Internship -> Entry role -> Higher studies or specialization")
        .split(/->|→/).map(item => item.trim()).filter(Boolean);
}

function defaultDailyWork(career) { return [`Research and plan work related to ${career.name}.`, "Use domain tools, data, materials or methods to solve practical problems.", "Coordinate with teams, clients, faculty, vendors or stakeholders.", "Document work, test outcomes and improve quality."]; }
function defaultResponsibilities(career) { return [`Understand requirements for ${career.name} projects.`, "Apply technical and analytical knowledge.", "Maintain quality, safety and ethical standards.", "Communicate progress and present outcomes.", "Keep learning new tools, trends and methods."]; }
function defaultSpecializations(career, domain) { return [career.name, `${domain.name} Research`, `${domain.name} Consulting`, `${domain.name} Operations`, `${domain.name} Technology`]; }
function defaultScholarships() { return ["Merit scholarships", "Need-based scholarships", "Government scholarships", "Institute financial aid", "International scholarships where applicable"]; }
function defaultIdeal(career) { return ["You enjoy problem solving and structured thinking.", "You are willing to build strong academic foundations.", "You can work consistently on projects and skills.", `You are curious about ${career.name}.`]; }
function defaultNotIdeal() { return ["You want results without long-term preparation.", "You strongly dislike continuous learning.", "You are not comfortable with deadlines, feedback or technical depth."]; }
function defaultStreamSelection(domain) { return { "Science PCM": "Usually the strongest route for most engineering and technology careers.", "Science PCB": "Suitable for life-science linked technical fields depending on course eligibility.", "Commerce/Humanities": "May enter some allied or design/management routes, but core technical eligibility must be checked." }; }
function defaultSoftware(domain) { return ["Excel", "Presentation tools", "Research databases", "Project management tools", `${domain.name} specific software`]; }
function defaultSubjects(domain) { return ["Mathematics", "Science fundamentals", "Domain core subjects", "Projects", "Communication", "Professional ethics"]; }
function defaultGrowth(career) { return ["Student projects", "Internship or trainee role", `Entry-level ${career.name}`, "Specialist or team lead", "Manager or consultant", "Senior expert or entrepreneur"]; }
function defaultTrends(domain) { return ["Digital transformation", "Automation and AI-assisted workflows", "Sustainability and responsible innovation", "Global collaboration", "Portfolio and project-based hiring"]; }
function defaultFAQs(career) { return [{ question: `What is ${career.name}?`, answer: career.overview || `${career.name} is a professional pathway in this domain.` }, { question: "Which stream is preferred?", answer: career.recommendedStream || career.eligibility || "The preferred stream depends on the course and college eligibility." }, { question: "Is this career future-proof?", answer: career.futureScope || "Future scope depends on skills, adaptability and industry demand." }]; }
function defaultCertifications(domain) { return ["NPTEL / SWAYAM courses", "Tool-based certifications", "Industry workshops", "Internship certificates", `${domain.name} professional certifications`]; }
function defaultPortfolio(career, domain) { return [`Build 3-5 projects related to ${career.name}.`, "Document problem, process, tools, outcome and learning.", "Add internships, competitions, certifications and case studies.", "Keep work clean, evidence-based and shareable."]; }
function defaultInternships(domain) { return ["Apply to companies in the domain.", "Use college training and placement cell.", "Build project proof before applying.", "Track deadlines and follow up professionally."]; }
function defaultResources(domain) { return [{ label: "Career Library", url: "index.html" }, { label: "College Library", url: "../universities/index.html" }, { label: "Official admission portals", url: "../careers/exams.html" }]; }
function getRecommendedStream(domain) { return domain.id === "engineering" ? "Science with PCM" : "Depends on course eligibility"; }
function getDuration(domain) { return domain.id === "engineering" ? "4 years for B.Tech/B.E.; 2 years for M.Tech/M.E." : "Depends on course and qualification level"; }
function toTitle(value) { return String(value || "").replace(/([A-Z])/g, " $1").replace(/[-_]/g, " ").replace(/^./, c => c.toUpperCase()); }
function escapeHTML(value) { return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;"); }
function escapeAttr(value) { return escapeHTML(value).replace(/`/g,"&#096;"); }
