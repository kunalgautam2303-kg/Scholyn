/* ==========================================================
   Scholyn
   Career Details
========================================================== */

"use strict";

document.addEventListener("DOMContentLoaded", initializeCareerDetails);

async function initializeCareerDetails() {
    const params = new URLSearchParams(window.location.search);
    let domainId = params.get("domain");
    let careerId = params.get("career") || params.get("id");

    if (!domainId || !careerId) {
        domainId = "engineering";
        careerId = "computer-science-engineer";
        const url = new URL(window.location.href);
        url.searchParams.set("domain", domainId);
        url.searchParams.set("career", careerId);
        window.history.replaceState({}, "", url.toString());
    }

    try {
        const domain = await getDomain(domainId);
        const listData = await loadDetailsJSON(domain.file);
        const listCareers = listData.careers || [];
        const detailFile = `${domain.file.replace(".json", "")}-details.json`;
        const detailData = await loadOptionalJSON(detailFile);
        const detailCareers = detailData.careers || [];
        const listCareer = listCareers.find(item => item.id === careerId) || null;
        const detailCareer = detailCareers.find(item => item.id === careerId) || null;

        if (!listCareer && !detailCareer) {
            showDetailsError("This career profile is not available yet.");
            return;
        }

        const autoCareer = makeCompleteCareerDetail(listCareer || detailCareer, domain, listCareers);
        const mergedCareer = {
            ...autoCareer,
            ...detailCareer,
            id: careerId,
            name: listCareer?.name || detailCareer?.name || autoCareer.name
        };
        const allCareers = mergeCareerLists(listCareers, detailCareers, domain);

        renderCareerDetails(mergedCareer, domain, allCareers);
        initializeDetailActions(mergedCareer, domain);
    }

    catch (error) {
        console.error(error);
        showDetailsError("Unable to load this career profile.");
    }
}

async function getDomain(domainId) {
    const data = await loadDetailsJSON("careers.json");
    const domain = (data.domains || []).find(item => item.id === domainId);

    if (!domain) {
        throw new Error(`Unknown domain: ${domainId}`);
    }

    return domain;
}

async function loadDetailsJSON(fileName) {
    const response = await fetch(`../data/${fileName}`);

    if (!response.ok) {
        throw new Error(`Unable to load ${fileName}`);
    }

    const text = await response.text();

    if (!text.trim()) {
        return {};
    }

    return JSON.parse(text);
}

async function loadOptionalJSON(fileName) {
    try {
        return await loadDetailsJSON(fileName);
    }
    catch (error) {
        console.warn(`Optional career detail file missing or invalid: ${fileName}`);
        return {};
    }
}

function mergeCareerLists(listCareers, detailCareers, domain) {
    const detailById = new Map((detailCareers || []).map(item => [item.id, item]));
    const merged = (listCareers || []).map(item => ({
        ...makeCompleteCareerDetail(item, domain, listCareers),
        ...(detailById.get(item.id) || {}),
        id: item.id,
        name: item.name
    }));

    (detailCareers || []).forEach(item => {
        if (!merged.some(career => career.id === item.id)) {
            merged.push({
                ...makeCompleteCareerDetail(item, domain, listCareers),
                ...item
            });
        }
    });

    return merged;
}

function makeCompleteCareerDetail(career, domain, allListCareers) {
    const name = career?.name || toTitle(career?.id || "career");
    const template = getDomainTemplate(domain);
    const relatedCareers = (allListCareers || [])
        .filter(item => item.id !== career?.id)
        .slice(0, 4)
        .map(item => item.name);

    return {
        id: career?.id || slugify(name),
        name,
        overview: `${name} ${template.overview}`,
        whyChoose: `${name} is a strong option for students who want ${template.whyChoose}`,
        eligibility: template.eligibility,
        educationPath: template.educationPath,
        feeRange: template.feeRange,
        workEnvironment: template.workEnvironment,
        salary: template.salary,
        futureScope: template.futureScope,
        aiImpact: template.aiImpact,
        skills: template.skills,
        entranceExams: template.entranceExams,
        topColleges: template.topColleges,
        careerOpportunities: template.careerOpportunities,
        recruiters: template.recruiters,
        pros: template.pros,
        cons: template.cons,
        relatedCareers,
        duration: template.duration,
        recommendedStream: template.recommendedStream,
        difficultyLevel: template.difficultyLevel,
        futureDemand: template.futureDemand,
        dailyWork: template.dailyWork(name),
        keyResponsibilities: template.keyResponsibilities(name),
        specializations: template.specializations(name),
        industriesHiring: template.industriesHiring,
        eligibilityDetailed: template.eligibilityDetailed,
        streamSelection: template.streamSelection,
        entranceExamDetails: template.entranceExams.map(exam => ({
            name: exam,
            purpose: "Admission, eligibility or professional progression route",
            officialWebsite: ""
        })),
        topCollegesIndia: template.topColleges,
        topCollegesAbroad: template.topCollegesAbroad,
        scholarships: template.scholarships,
        skillsRequired: template.skillsRequired,
        softwareUsed: template.softwareUsed,
        subjectsStudied: template.subjectsStudied,
        salaryDetailed: template.salary,
        globalSalary: template.globalSalary,
        careerGrowth: template.careerGrowth(name),
        workEnvironmentDetailed: [template.workEnvironment, "Projects, deadlines, teamwork and continuous learning are common in this pathway."],
        aiImpactDetailed: [template.aiImpact, "Students should learn digital tools and focus on judgement, ethics, creativity and domain expertise."],
        futureScopeDetailed: [template.futureScope, "The best outcomes come from strong fundamentals, internships, projects and professional networking."],
        prosDetailed: template.pros,
        challengesDetailed: template.cons,
        similarCareers: relatedCareers,
        successStories: [`Students can enter ${name} through the right course, internships, portfolio or project work, and steady skill building.`],
        latestTrends: template.latestTrends,
        faqs: [
            { question: `What is ${name}?`, answer: `${name} ${template.overview}` },
            { question: "Which stream is recommended?", answer: template.recommendedStream },
            { question: "Is this career future-ready?", answer: template.futureScope }
        ],
        videos: ["Official college and institute videos", "Career talks by professionals", "Skill-building lectures and webinars"],
        books: template.books,
        certifications: template.certifications,
        portfolioGuide: template.portfolioGuide(name),
        internshipOpportunities: template.internshipOpportunities,
        studyResources: [
            { label: "Career Library", url: "index.html" },
            { label: "College Library", url: "../universities/index.html" },
            { label: "Exam Library", url: "exams.html" }
        ],
        counselorNotes: "Counselors should check aptitude, subject fit, financial planning, family expectations, academic performance and long-term motivation before recommending this pathway.",
        relatedScholynResources: ["Career Library", "College Library", "Exam Library", "Career Assessment", "Counselor Dashboard"]
    };
}

function getDomainTemplate(domain) {
    const id = domain?.id || "";
    const name = domain?.name || "Career";
    const base = {
        overview: `is a professional pathway in ${name} focused on practical skills, problem solving and career growth.`,
        whyChoose: "a structured career path, multiple job options and scope to build professional expertise.",
        eligibility: "Class 12 eligibility depends on the course and institution. Some programs may require specific subjects or entrance tests.",
        educationPath: "Class 12 → Relevant degree/diploma → Projects or internship → Entry-level role → Specialization or higher study",
        feeRange: "₹50,000–₹20 lakh depending on course, institution and location",
        workEnvironment: "Professional workplaces, institutions, consultancies, startups, field locations or hybrid teams depending on the role.",
        salary: { fresher: "₹2.5–6 LPA", midLevel: "₹6–15 LPA", seniorLevel: "₹15–40+ LPA" },
        futureScope: "Strong for students who build practical skills, communication, digital literacy and domain expertise.",
        aiImpact: "AI will automate routine work and increase demand for professionals who can use tools with judgement and ethics.",
        skills: ["Communication", "Problem Solving", "Research", "Digital Literacy", "Teamwork", "Professional Ethics"],
        entranceExams: ["CUET", "University Entrance Tests", "Institute Admission Process"],
        topColleges: ["Leading central universities", "State universities", "Private universities", "Specialized institutes"],
        topCollegesAbroad: ["University of Oxford", "University of Cambridge", "National University of Singapore", "University of Toronto"],
        careerOpportunities: ["Specialist", "Consultant", "Research Associate", "Coordinator", "Manager"],
        recruiters: ["Private companies", "Startups", "Consulting firms", "Government bodies", "Research organisations"],
        pros: ["Multiple pathways", "Scope for specialization", "Transferable skills", "Growing demand"],
        cons: ["Competition", "Continuous learning required", "Early career uncertainty"],
        duration: "3–4 years for undergraduate study; higher study depends on specialization",
        recommendedStream: "Depends on course eligibility; check the institution before applying.",
        difficultyLevel: "Moderate to High",
        futureDemand: "Strong with the right skills and specialization",
        industriesHiring: [name, "Consulting", "Research", "Education", "Government", "Private sector"],
        scholarships: ["Merit scholarships", "Need-based aid", "Government scholarships", "Institute financial aid"],
        skillsRequired: { core: ["Domain knowledge", "Analytical thinking", "Communication"], technical: ["Digital tools", "Research tools", "Presentation tools"], personal: ["Discipline", "Curiosity", "Adaptability"] },
        softwareUsed: ["Excel", "Presentation tools", "Research tools", `${name} specific tools`],
        subjectsStudied: ["Core domain subjects", "Projects", "Professional skills", "Ethics", "Digital tools"],
        globalSalary: "International salaries vary by country, role, skills, employer and work authorization.",
        latestTrends: ["AI-assisted work", "Digital transformation", "Sustainability", "Skill-based hiring", "Global collaboration"],
        books: ["Introductory textbooks", "Industry case studies", "Skill development books"],
        certifications: ["NPTEL/SWAYAM courses", "Tool certifications", "Industry workshops", "Internship certificates"],
        internshipOpportunities: ["Apply through college placement cells", "Build project proof before applying", "Use internships, volunteering and live projects"],
        eligibilityDetailed: { class12: "Complete Class 12 from a recognized board.", undergraduate: "Choose a relevant undergraduate degree or diploma.", postgraduate: "Higher study is useful for specialization and senior roles." },
        streamSelection: { science: "Useful for technical and research-linked routes.", commerce: "Useful for business, finance and management-linked routes.", humanities: "Useful for communication, policy, design, social science and service-linked routes." },
        dailyWork: careerName => [`Research and plan work related to ${careerName}.`, "Use professional tools and methods.", "Coordinate with teams, clients or stakeholders.", "Document work and improve outcomes."],
        keyResponsibilities: careerName => [`Understand requirements for ${careerName}.`, "Apply subject knowledge to practical tasks.", "Maintain quality, deadlines and ethical standards.", "Present outcomes clearly."],
        specializations: careerName => [careerName, `${name} Research`, `${name} Consulting`, `${name} Operations`],
        careerGrowth: careerName => ["Student", "Intern", `Entry-level ${careerName}`, "Specialist", "Manager/Lead", "Senior Expert or Entrepreneur"],
        portfolioGuide: careerName => [`Build 3–5 projects related to ${careerName}.`, "Document your process and final outcomes.", "Add internships, certificates and measurable achievements."]
    };

    const overrides = getTemplateOverrides(id);
    return mergeTemplate(base, overrides);
}

function getTemplateOverrides(id) {
    if (id.includes("engineering") || id.includes("computer") || id.includes("data-science") || id.includes("ethical-hacking") || id.includes("maths")) {
        return {
            overview: "is a technical career focused on systems, data, computing, analysis, problem solving and innovation.",
            whyChoose: "technical depth, strong demand, good salary growth and opportunities in emerging industries.",
            eligibility: "Class 12 with Mathematics is strongly recommended; PCM is required for most engineering routes.",
            educationPath: "Class 12 with Mathematics/PCM → B.Tech/B.Sc/BCA or relevant degree → Projects → Internship → Technical role",
            recommendedStream: "Science with PCM or Mathematics; Computer Science is helpful where available.",
            salary: { fresher: "₹4–10 LPA", midLevel: "₹10–25 LPA", seniorLevel: "₹25–80+ LPA" },
            entranceExams: ["JEE Main", "JEE Advanced", "BITSAT", "VITEEE", "CUET", "University Entrance Tests"],
            topColleges: ["IIT Bombay", "IIT Delhi", "IIT Madras", "NIT Trichy", "BITS Pilani", "IIIT Hyderabad"],
            recruiters: ["Google", "Microsoft", "Amazon", "TCS", "Infosys", "Accenture", "L&T"],
            skills: ["Mathematics", "Coding", "Logical Reasoning", "Problem Solving", "Data Analysis", "Project Work"],
            softwareUsed: ["Python", "Excel", "GitHub", "SQL", "Cloud platforms", "Domain-specific software"],
            subjectsStudied: ["Mathematics", "Programming", "Data Structures", "Systems", "Projects", "Professional Ethics"]
        };
    }

    if (id.includes("medicine") || id.includes("life-science") || id.includes("food-agriculture") || id.includes("geography")) {
        return {
            overview: "is a science-linked career focused on health, life systems, environment, diagnostics, research and public wellbeing.",
            whyChoose: "meaningful work, social impact, research scope and steady demand in health, science and sustainability sectors.",
            eligibility: "Class 12 with PCB is preferred for health and life science routes; some environmental and geography routes accept other streams.",
            educationPath: "Class 12 with PCB/Science → Relevant degree → Lab/field/clinical exposure → Internship → Specialist role",
            recommendedStream: "Science with PCB for healthcare and life science; Science/Geography for environment and geospatial routes.",
            salary: { fresher: "₹3–7 LPA", midLevel: "₹7–18 LPA", seniorLevel: "₹18–50+ LPA" },
            entranceExams: ["NEET UG", "CUET", "ICAR AIEEA", "University Entrance Tests"],
            topColleges: ["AIIMS Delhi", "CMC Vellore", "Delhi University", "IARI Delhi", "Banaras Hindu University", "Manipal Academy"],
            recruiters: ["Hospitals", "Diagnostics labs", "Research institutes", "NGOs", "Government departments", "Healthcare companies"],
            skills: ["Scientific Thinking", "Observation", "Lab Skills", "Empathy", "Data Handling", "Ethics"],
            softwareUsed: ["Excel", "Lab information systems", "GIS tools", "Research databases", "Statistical tools"],
            subjectsStudied: ["Biology", "Chemistry", "Research Methods", "Public Health", "Environment", "Ethics"]
        };
    }

    if (id.includes("design") || id.includes("animation") || id.includes("applied-arts") || id.includes("architecture") || id.includes("film") || id.includes("marketing")) {
        return {
            overview: "is a creative career focused on visual thinking, storytelling, user needs, aesthetics, communication and practical execution.",
            whyChoose: "creative expression, portfolio-based growth, digital opportunities and work across brands, media and products.",
            eligibility: "Class 12 in any stream; portfolio and entrance exams may be required for design, architecture, media or arts programs.",
            educationPath: "Class 12 → Portfolio/Entrance preparation → Relevant degree/diploma → Projects → Internship → Creative role",
            recommendedStream: "Any stream for most creative fields; Mathematics is required for architecture.",
            salary: { fresher: "₹3–7 LPA", midLevel: "₹7–18 LPA", seniorLevel: "₹18–50+ LPA" },
            entranceExams: ["NID DAT", "UCEED", "NIFT Entrance", "NATA", "CUET", "Private University Tests"],
            topColleges: ["NID Ahmedabad", "NIFT Delhi", "IIT Bombay IDC", "CEPT University", "Srishti Manipal", "Whistling Woods"],
            recruiters: ["Design studios", "Media houses", "Advertising agencies", "Product companies", "Fashion brands", "Startups"],
            skills: ["Creativity", "Design Thinking", "Visual Communication", "Storytelling", "Research", "Software Tools"],
            softwareUsed: ["Adobe Creative Cloud", "Figma", "Canva", "Blender", "AutoCAD", "Video editing tools"],
            subjectsStudied: ["Design Fundamentals", "Visual Communication", "History", "Studio Practice", "Portfolio", "Digital Tools"]
        };
    }

    if (id.includes("law") || id.includes("civil-services") || id.includes("defense") || id.includes("international-relations")) {
        return {
            overview: "is a public-service and governance-linked career focused on law, policy, administration, security, rights and national or global affairs.",
            whyChoose: "public impact, respected roles, leadership responsibility and scope to contribute to society.",
            eligibility: "Class 12 in any stream for many undergraduate routes; defence and civil service pathways may have age, fitness and exam rules.",
            educationPath: "Class 12 → Relevant degree or entrance route → Preparation/training → Internship or selection process → Public service/legal role",
            recommendedStream: "Humanities is useful, but Science and Commerce students can also enter many pathways.",
            salary: { fresher: "₹4–10 LPA", midLevel: "₹10–25 LPA", seniorLevel: "₹25–70+ LPA" },
            entranceExams: ["CLAT", "AILET", "UPSC CSE", "NDA", "CDS", "CUET"],
            topColleges: ["NLSIU Bengaluru", "NLU Delhi", "Delhi University", "JNU", "National Defence Academy", "IIMC/Policy schools"],
            recruiters: ["Government bodies", "Courts", "Law firms", "Armed forces", "Think tanks", "International organizations"],
            skills: ["Reasoning", "Writing", "Current Affairs", "Leadership", "Ethics", "Communication"],
            softwareUsed: ["Research databases", "Document tools", "Presentation tools", "Data dashboards", "Legal or policy databases"],
            subjectsStudied: ["Political Science", "Law", "History", "Economics", "International Affairs", "Ethics"]
        };
    }

    if (id.includes("commerce") || id.includes("finance") || id.includes("economics") || id.includes("management") || id.includes("entrepreneurship") || id.includes("distribution")) {
        return {
            overview: "is a business career focused on money, markets, operations, strategy, decision making, growth and organizational performance.",
            whyChoose: "wide industry demand, leadership possibilities, entrepreneurial scope and strong professional growth.",
            eligibility: "Class 12 Commerce is useful, but many management and business programs are open to all streams.",
            educationPath: "Class 12 → B.Com/BBA/Economics/Relevant degree → Internship → Certifications or MBA optional → Business role",
            recommendedStream: "Commerce is preferred for finance and accounts; any stream can enter many management routes.",
            salary: { fresher: "₹3–8 LPA", midLevel: "₹8–22 LPA", seniorLevel: "₹22–70+ LPA" },
            entranceExams: ["CUET", "CA Foundation", "CMA Foundation", "CS Executive Entrance", "IPMAT", "CAT"],
            topColleges: ["SRCC", "Hindu College", "St. Xavier's College", "Christ University", "IIM Indore", "NMIMS"],
            recruiters: ["Deloitte", "EY", "KPMG", "PwC", "HDFC Bank", "Amazon", "Tata Group"],
            skills: ["Numeracy", "Business Awareness", "Data Analysis", "Communication", "Leadership", "Problem Solving"],
            softwareUsed: ["Excel", "Tally/ERP", "Power BI", "CRM tools", "Accounting software", "Presentation tools"],
            subjectsStudied: ["Accounting", "Economics", "Business Studies", "Finance", "Marketing", "Operations"]
        };
    }

    if (id.includes("education") || id.includes("language")) {
        return {
            overview: "is an education and communication career focused on learning, training, language, mentoring and human development.",
            whyChoose: "meaningful work, stable demand, communication-led roles and opportunities in schools, training and EdTech.",
            eligibility: "Class 12 followed by graduation; B.Ed, D.El.Ed, language certification, NET or specialization may be required for some roles.",
            educationPath: "Class 12 → Graduation → Teaching/language/training qualification → Internship/practice → Education or language role",
            recommendedStream: "Any stream depending on subject specialization; Humanities is useful for language and education pathways.",
            salary: { fresher: "₹2.5–6 LPA", midLevel: "₹6–15 LPA", seniorLevel: "₹15–35+ LPA" },
            entranceExams: ["CUET", "CTET", "TET", "NET/JRF", "University Entrance Tests"],
            topColleges: ["Delhi University", "Jamia Millia Islamia", "EFLU Hyderabad", "TISS", "Banaras Hindu University"],
            recruiters: ["Schools", "Colleges", "EdTech companies", "Publishing houses", "Training organizations", "NGOs"],
            skills: ["Communication", "Teaching", "Listening", "Writing", "Patience", "Mentoring"],
            softwareUsed: ["Learning management systems", "Presentation tools", "Google Workspace", "Language tools", "Assessment tools"],
            subjectsStudied: ["Pedagogy", "Language", "Psychology", "Assessment", "Curriculum", "Communication"]
        };
    }

    if (id.includes("aviation") || id.includes("cabin-crew") || id.includes("hotel") || id.includes("culinary")) {
        return {
            overview: "is a service and hospitality career focused on customer experience, safety, operations, travel, food or guest satisfaction.",
            whyChoose: "people-facing work, practical training, travel exposure and growing opportunities in service industries.",
            eligibility: "Class 12 in any stream; some roles require fitness, communication standards, hospitality training or licensing.",
            educationPath: "Class 12 → Relevant diploma/degree/training → Practical exposure → Internship/selection → Service or operations role",
            recommendedStream: "Any stream; English communication and personality development are important.",
            salary: { fresher: "₹2.5–6 LPA", midLevel: "₹6–15 LPA", seniorLevel: "₹15–45+ LPA" },
            entranceExams: ["NCHM JEE", "CUET", "Aviation Institute Tests", "Airline Selection Process", "University Entrance Tests"],
            topColleges: ["IHM Pusa", "Welcomgroup Graduate School", "Christ University", "Amity University", "Frankfinn/aviation institutes"],
            recruiters: ["Airlines", "Hotels", "Restaurants", "Cruise lines", "Airport operators", "Travel companies"],
            skills: ["Communication", "Grooming", "Customer Service", "Safety Awareness", "Teamwork", "Problem Solving"],
            softwareUsed: ["Reservation systems", "POS systems", "Property management systems", "Excel", "Communication tools"],
            subjectsStudied: ["Hospitality Operations", "Food Production", "Customer Service", "Safety", "Communication", "Management"]
        };
    }

    return {};
}

function mergeTemplate(base, override) {
    const merged = { ...base, ...override };
    merged.skillsRequired = { ...base.skillsRequired, ...(override.skillsRequired || {}) };
    merged.eligibilityDetailed = { ...base.eligibilityDetailed, ...(override.eligibilityDetailed || {}) };
    merged.streamSelection = { ...base.streamSelection, ...(override.streamSelection || {}) };
    return merged;
}

function renderCareerDetails(career, domain, allCareers) {
    document.title = `${career.name} | Scholyn`;

    setText("careerDomain", domain.name);
    setText("careerName", career.name);
    setText("careerOverview", career.overview);
    setText("overviewText", career.overview);
    setText("whyChoose", career.whyChoose);
    setText("salaryRange", getSalaryRange(career.salary));
    setText("futureScope", career.futureScope);
    setText("futureScopeCard", career.futureScope);
    setText("aiImpact", career.aiImpact);
    setText("education", getShortEducation(career));
    setText("salaryFresher", getSalaryValue(career.salary, "fresher"));
    setText("salaryMid", getSalaryValue(career.salary, "midLevel"));
    setText("salarySenior", getSalaryValue(career.salary, "seniorLevel"));

    renderEducationPath(career.educationPath);
    renderChips("skillsGrid", career.skills);
    renderExamLinks("entranceExamGrid", career.entranceExams);
    renderCards("collegeGrid", career.topColleges, "bi-mortarboard-fill");
    renderChips("recruiterGrid", career.recruiters);
    renderChips("opportunityGrid", career.careerOpportunities);
    renderList("prosList", career.pros);
    renderList("consList", career.cons);
    renderRelatedCareers(career, domain, allCareers);
}

async function initializeDetailActions(career, domain) {
    const saveButton = document.getElementById("saveCareerBtn");
    const shareButton = document.querySelector(".hero-buttons .btn-outline");
    const compareButton = document.querySelectorAll(".hero-buttons .btn-outline")[1];
    const backend = await waitForScholynBackend();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();
    const careerEntry = {
        id: career.id,
        name: career.name,
        domainId: domain.id,
        domainName: domain.name,
        url: window.location.href,
        savedAt: new Date().toISOString()
    };

    if (saveButton) {
        let isSaved = isCareerSaved(session, career.id);
        updateSaveButton(saveButton, isSaved);

        saveButton.addEventListener("click", async () => {
            const currentBackend = await waitForScholynBackend();
            const currentSession = currentBackend?.getCurrentSession
                ? await currentBackend.getCurrentSession()
                : readStoredSession();

            if (!currentSession) {
                window.location.href = `../auth/login.html?redirect=${encodeURIComponent(window.location.href)}`;
                return;
            }

            if (currentSession.needsProfile || !currentSession.role) {
                window.location.href = `../auth/role-selection.html?completeProfile=1&redirect=${encodeURIComponent(window.location.href)}`;
                return;
            }

            saveButton.disabled = true;

            try {
                if (isSaved && currentBackend?.removeCareer) {
                    await currentBackend.removeCareer(career.id);
                    syncSavedCareerToDashboard(careerEntry, false, currentSession);
                    isSaved = false;
                }
                else if (currentBackend?.saveCareer) {
                    await currentBackend.saveCareer(careerEntry);
                    syncSavedCareerToDashboard(careerEntry, true, currentSession);
                    isSaved = true;
                }

                updateSaveButton(saveButton, isSaved);
            }
            catch (error) {
                console.warn("Could not save career", error);
                saveButton.innerHTML = '<i class="bi bi-exclamation-circle"></i> Try Again';
            }
            finally {
                saveButton.disabled = false;
            }
        });
    }

    if (shareButton) {
        shareButton.addEventListener("click", async () => {
            const shareData = {
                title: `${career.name} | Scholyn`,
                text: `Explore ${career.name} in ${domain.name}.`,
                url: window.location.href
            };

            if (navigator.share) {
                await navigator.share(shareData);
                return;
            }

            await navigator.clipboard.writeText(window.location.href);
            shareButton.innerHTML = '<i class="bi bi-check2"></i> Copied';
        });
    }

    if (compareButton) {
        compareButton.addEventListener("click", () => {
            window.location.href = `index.html?domain=${domain.id}`;
        });
    }
}

function updateSaveButton(button, isSaved) {
    button.classList.toggle("is-saved", isSaved);
    button.innerHTML = isSaved
        ? '<i class="bi bi-bookmark-fill"></i> Saved'
        : '<i class="bi bi-bookmark"></i> Save Career';
}

function isCareerSaved(session, careerId) {
    const savedCareers = normalizeSavedCareers(session?.profile?.savedCareers);
    return savedCareers.some(item => item.id === careerId);
}

function normalizeSavedCareers(items) {
    if (!Array.isArray(items)) return [];

    return items
        .map(item => {
            if (!item) return null;
            if (typeof item === "string") {
                return {
                    id: slugify(item),
                    name: item
                };
            }
            return {
                id: item.id || slugify(item.name),
                name: item.name || item.title || "Saved Career",
                domainId: item.domainId || "",
                domainName: item.domainName || "",
                url: item.url || ""
            };
        })
        .filter(Boolean);
}

function syncSavedCareerToDashboard(careerEntry, shouldSave, session) {
    const storeKey = "usscConnectDashboardStore.v1";
    const store = JSON.parse(localStorage.getItem(storeKey) || "{}");
    const userKey = session?.uid || session?.email || "guest";
    const userStore = store[userKey] || {};
    const saved = Array.isArray(userStore.savedCareers) ? userStore.savedCareers : [];
    const filtered = saved.filter(item => item.id !== careerEntry.id);

    userStore.savedCareers = shouldSave ? [careerEntry, ...filtered] : filtered;
    store[userKey] = userStore;
    localStorage.setItem(storeKey, JSON.stringify(store));
}

function readStoredSession() {
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

function waitForScholynBackend() {
    if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
    return new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 800);
        window.addEventListener("scholyn-firebase-ready", () => {
            clearTimeout(timeout);
            resolve(window.ScholynFirebase || null);
        }, { once: true });
    });
}

function getSalaryRange(salary) {
    if (!salary) return "Varies";
    return `${salary.fresher || "--"} to ${salary.seniorLevel || "--"}`;
}

function getSalaryValue(salary, key) {
    return salary?.[key] || "--";
}

function getShortEducation(career) {
    if (!career.educationPath) return career.eligibility || "--";
    return career.educationPath.split("→")[0] || career.eligibility;
}

function renderEducationPath(path) {
    const container = document.getElementById("educationPath");
    if (!container) return;

    const steps = String(path || "").split(/→|->/).map(item => item.trim()).filter(Boolean);
    container.innerHTML = steps.map((step, index) => `
        <div class="timeline-item">
            <span>${index + 1}</span>
            <p>${escapeHTML(step)}</p>
        </div>
    `).join("");
}

function renderChips(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `<span>${escapeHTML(item)}</span>`)
        .join("");
}

function renderExamLinks(containerId, items) {
    renderChips(containerId, items);
}

function renderCards(containerId, items, iconClass) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `
            <div class="info-card">
                <i class="bi ${iconClass || "bi-arrow-right-circle"}"></i>
                <h4>${escapeHTML(item)}</h4>
            </div>
        `)
        .join("");
}

function renderList(containerId, items) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = (items || [])
        .map(item => `<li>${escapeHTML(item)}</li>`)
        .join("");
}

function renderRelatedCareers(career, domain, allCareers) {
    const container = document.getElementById("relatedCareerGrid");
    if (!container) return;

    const related = (allCareers || [])
        .filter(item => item.id !== career.id)
        .slice(0, 4);

    container.innerHTML = related.map(item => `
        <a href="details.html?domain=${domain.id}&career=${item.id}" class="career-card">
            <h3>${escapeHTML(item.name)}</h3>
            <p>${escapeHTML(item.overview || "Explore this related career path.")}</p>
            <span>View Career <i class="bi bi-arrow-right"></i></span>
        </a>
    `).join("");
}

function showDetailsError(message) {
    setText("careerName", "Career Not Found");
    setText("careerOverview", message);
    setText("overviewText", message);
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value || "--";
}

function toTitle(value) {
    return String(value || "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, char => char.toUpperCase());
}

function slugify(value) {
    return String(value || "")
        .toLowerCase()
        .trim()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
