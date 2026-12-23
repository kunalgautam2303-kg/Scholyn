/* ==========================================================
   Scholyn
   Homepage
   app-home.js
   Part 1
========================================================== */

"use strict";

/* ==========================================================
   ELEMENTS
========================================================== */

const body = document.body;

const pageLoader = document.getElementById("pageLoader");

const backToTop = document.getElementById("backToTop");

const openModal = document.getElementById("openModal");

const startModal = document.getElementById("startModal");

const closeModal = document.getElementById("closeModal");

const globalSearch = document.getElementById("globalSearch");

const heroSearch = document.getElementById("heroSearch");

const heroSearchBtn = document.getElementById("heroSearchBtn");

const mobileSearch = document.getElementById("mobileSearch");

let homeSearchIndex = [];
// Set by the production artifact optimizer to match the exact published index bytes.
const homeSearchIndexVersion = document.currentScript?.dataset?.publicIndexVersion || "";
// GitHub Pages adds a repository prefix; the production origin does not.
const homepageSearchBasePath = document.currentScript?.src
    ? new URL("../../", document.currentScript.src).pathname : "/";

function normalizePublicSearchHref(href) {
    const value = typeof href === "string" ? href : "";
    const candidate = homepageSearchBasePath !== "/" && value.startsWith(homepageSearchBasePath)
        ? "/" + value.slice(homepageSearchBasePath.length) : value;
    return /^\/(?:(?:careers|courses|exams)\/[a-z0-9-]+\/|discover\/\?read=(?:courses|exams)\/[a-z0-9-]+\/|counselor-library\/#module-[IVX]+|pathways\/)$/.test(candidate)
        ? homepageSearchBasePath + candidate.slice(1) : "";
}

/* ==========================================================
   PAGE LOADER
========================================================== */

window.addEventListener("load", () => {

    if (!pageLoader) return;

    pageLoader.style.opacity = "0";

    setTimeout(() => {

        pageLoader.style.display = "none";

    }, 400);

});

/* ==========================================================
   MODAL
========================================================== */

function openGetStartedModal() {

    if (!startModal) return;

    startModal.style.display = "flex";

    body.style.overflow = "hidden";

}

function closeGetStartedModal() {

    if (!startModal) return;

    startModal.style.display = "none";

    body.style.overflow = "";

}

if (openModal) {

    openModal.addEventListener("click", openGetStartedModal);

}

if (closeModal) {

    closeModal.addEventListener("click", closeGetStartedModal);

}

if (startModal) {

    startModal.addEventListener("click", (event) => {

        if (event.target === startModal) {

            closeGetStartedModal();

        }

    });

}

document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {

        closeGetStartedModal();

    }

});

/* ==========================================================
   SEARCH
========================================================== */

async function performSearch(keyword) {

    const query = keyword.trim();

    if (!query) return;

    // Resolve an exact PUBLIC entity first. If a career, course or exam is
    // selected by name, never force the student to search a second time.
    const searchCatalogue = homeSearchIndex.length ? homeSearchIndex : await loadHomeSearchIndex();
    const normalized = normalizeHomepageQuery(query);
    const matches = [...new Set(searchCatalogue
        .filter(item => normalizeHomepageQuery(item.name) === normalized ||
            (item.aliases || []).some(alias => normalizeHomepageQuery(alias) === normalized))
        .map(item => item.href))];
    if (matches.length === 1) {
        window.location.href = matches[0];
        return;
    }

    if (isStudyAbroadQuery(query)) {
        window.location.href = `study-abroad/countries/?search=${encodeURIComponent(query)}`;
        return;
    }

    const matchingKinds = [...new Set(searchCatalogue
        .filter(item => (item.kind === "Career" || item.kind === "Course" || item.kind === "Exam") &&
            normalizeHomepageQuery(item.name).includes(normalized))
        .map(item => item.kind))];
    const courseQuery = matchingKinds.length === 1 && matchingKinds[0] === "Course" ||
        /^(?:b\s?tech|m\s?tech|b\s?sc|m\s?sc|b\s?des|m\s?des|bba|mba|bca|mca|b\s?com|m\s?com|mbbs|bds|bpharm|barch|llb|llm)\b/i.test(normalized);
    const examQuery = matchingKinds.length === 1 && matchingKinds[0] === "Exam" ||
        /\b(?:jee|neet|cuet|clat|nift|nid dat|uceed|ceed|gate|cat|xat|nda|afcat|upsc)\b/i.test(normalized);
    if (courseQuery) {
        window.location.href = `/courses/?q=${encodeURIComponent(query)}`;
        return;
    }
    if (examQuery) {
        window.location.href = `/exams/?search=${encodeURIComponent(query)}`;
        return;
    }

    const institutionMatch = findInstitutionSearchMatch(query);
    window.location.href = institutionMatch
        ? `/universities/?search=${encodeURIComponent(query)}`
        : `/careers/?search=${encodeURIComponent(query)}`;

}

function normalizeHomepageQuery(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function isStudyAbroadQuery(query) {

    return /\b(study abroad|abroad|overseas|usa|united states|uk|united kingdom|canada|australia|germany|ireland|france|new zealand|netherlands|singapore|italy|uae|ielts|toefl|pte|duolingo|gre|gmat|sat|student visa|scholarship)\b/i.test(query);

}

if (heroSearch) {

    heroSearch.addEventListener("keydown", (event) => {

        if (event.key === "Enter") {

            performSearch(heroSearch.value);

        }

    });

}

async function initializeHomeSearchSuggestions() {

    if (!globalSearch && !heroSearch && !mobileSearch) return;
    homeSearchIndex = await loadHomeSearchIndex();

    [globalSearch, heroSearch, mobileSearch].forEach(input => {

        if (!input) return;

        const results = createSearchResults(input);

        input.addEventListener("input", () => {

            renderSearchSuggestions(input, results);

        });

        input.addEventListener("focus", () => {

            renderSearchSuggestions(input, results);

        });

    });

    document.addEventListener("click", (event) => {

        if (!event.target.closest(".search-wrapper")) {

            document
                .querySelectorAll(".live-search-results")
                .forEach(results => results.classList.remove("active"));

        }

    });

}

async function loadHomeSearchIndex() {

    try {

        // Compact, versioned list of exactly the public SEO-approved pages.
        // No internal institution candidate records or unpublished course paths.
        let publicItems = [];
        try {
            const response = await fetch("data/generated/public-search-index.json" +
                (homeSearchIndexVersion ? "?v=" + encodeURIComponent(homeSearchIndexVersion) : ""));
            if (response.ok) {
                const payload = await response.json();
                if (payload.schemaVersion === 1 && payload.source === "published-seo-collections") {
                    publicItems = (Array.isArray(payload.records) ? payload.records : [])
                        .filter(item => /^(Career|Course|Exam|Guide)$/.test(item.kind) &&
                            normalizePublicSearchHref(item.href))
                        .map(item => ({
                            ...item, href: normalizePublicSearchHref(item.href), name: String(item.name || ""),
                            domainName: String(item.domainName || item.kind),
                            aliases: Array.isArray(item.aliases) ? item.aliases : [],
                            searchableText: [item.name, item.domainName, ...(item.aliases || [])].join(" ")
                        }));
                }
            }
        } catch (indexError) {
            console.warn("Using fallback career search inventory", indexError);
        }
        if (!publicItems.length) {
            const response = await fetch("data/careers.json");
            if (response.ok) {
                const data = await response.json();
                const groups = await Promise.all((data.domains || []).map(async domain => {
                    const listResponse = await fetch(`data/${domain.file}`);
                    if (!listResponse.ok) return [];
                    const text = await listResponse.text();
                    if (!text.trim()) return [];
                    return (JSON.parse(text).careers || []).map(career => ({
                        id: career.id, name: career.name, domainId: domain.id,
                        domainName: domain.name, kind: "Career",
                        href: `/careers/${encodeURIComponent(career.id)}/`,
                        searchableText: `${career.name} ${domain.name}`
                    }));
                }));
                publicItems = groups.flat();
            }
        }

        let universityItems = [];

        try {

            if (window.ScholynInstitutionData?.load) {

                const universityData = await window.ScholynInstitutionData.load({
                    baseUrl: "data/institutions"
                });
                universityItems = (universityData.universities || []).map(university => ({

                    id: university.id,
                    name: university.name,
                    aliases: university.aliases || [],
                    domainName: `${university.city}, ${university.state}`,
                    kind: university.type && university.type.includes("College") ? "College" : "University",
                    href: `universities/details.html?id=${encodeURIComponent(university.id)}`,
                    searchableText: [
                        university.name,
                        university.type,
                        university.city,
                        university.state,
                        ...(university.aliases || []),
                        ...(university.streams || []),
                        ...(university.entranceExams || []),
                        ...(university.programs || []).flatMap(program => [
                            program.name,
                            program.stream,
                            program.level,
                            program.eligibility
                        ])
                    ].join(" ")

                }));

            }

        } catch (universityError) {

            console.error(universityError);

        }

        const studyAbroadItems = [
            {
                id: "study-abroad",
                name: "Study Abroad Library",
                domainName: "Countries, universities, courses, visas, scholarships and costs",
                kind: "Study Abroad",
                href: "study-abroad/",
                searchableText: "study abroad overseas countries universities courses visas scholarships cost calculator eligibility checker"
            },
            {
                id: "study-abroad-countries",
                name: "Study Abroad Countries",
                domainName: "USA, UK, Canada, Australia, Germany, Ireland, France and more",
                kind: "Study Abroad",
                href: "study-abroad/countries/",
                searchableText: "usa united states uk united kingdom canada australia germany ireland france new zealand netherlands singapore italy uae study abroad countries"
            },
            {
                id: "study-abroad-cost",
                name: "Study Abroad Cost Calculator",
                domainName: "Tuition, living cost, scholarship, visa, insurance and travel",
                kind: "Study Abroad Tool",
                href: "study-abroad/cost-calculator/",
                searchableText: "study abroad cost calculator tuition living scholarship visa insurance travel"
            }
        ];

        return [...studyAbroadItems, ...publicItems, ...universityItems];

    }

    catch (error) {

        console.error(error);

        return [];

    }

}

function createSearchResults(input) {

    const wrapper = document.createElement("div");
    const results = document.createElement("div");

    wrapper.className = "search-wrapper";
    results.className = "live-search-results";

    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);
    wrapper.appendChild(results);

    return results;

}

function renderSearchSuggestions(input, results) {

    const query = input.value.trim().toLowerCase();

    if (query.length < 1) {

        results.classList.remove("active");
        results.innerHTML = "";
        return;

    }

    const matches = homeSearchIndex
        .map(career => {

            const name = career.name.toLowerCase();
            const domain = career.domainName.toLowerCase();
            const aliases = career.aliases || [];
            const aliasText = aliases.join(" ").toLowerCase();
            const searchText = (career.searchableText || "").toLowerCase();
            let score = 0;

            if (aliases.some(alias => alias.toLowerCase() === query)) score += 24;
            if (name.startsWith(query)) score += 18;
            if (name.includes(query)) score += 14;
            if (aliases.some(alias => alias.toLowerCase().startsWith(query))) score += 12;
            if (aliasText.includes(query)) score += 9;
            if (domain.includes(query)) score += 5;
            if (searchText.includes(query)) score += 3;

            return { career, score };
        })
        .filter(entry => entry.score > 0)
        .sort((first, second) => second.score - first.score)
        .map(entry => entry.career)
        .slice(0, 8);

    if (matches.length === 0) {

        results.innerHTML = `
            <button type="button" class="live-search-empty">
                No matching results found
            </button>
        `;
        results.classList.add("active");
        return;

    }

    results.innerHTML = matches.map(career => `
        <a href="${career.href}" class="live-search-item">
            <span>${career.name}</span>
            <small>${career.kind || "Career"} - ${career.domainName}</small>
        </a>
    `).join("");

    results.classList.add("active");

}

function findInstitutionSearchMatch(query) {

    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery || !homeSearchIndex.length) return null;

    const institutionWords = [
        "university",
        "college",
        "iit",
        "iim",
        "nit",
        "iiit",
        "aiims",
        "nift",
        "nid",
        "nlu",
        "iisc",
        "bits"
    ];

    return homeSearchIndex.find(item => {

        if (!["University", "College"].includes(item.kind)) return false;

        const name = item.name.toLowerCase();
        const aliases = item.aliases || [];
        const looksLikeInstitution = institutionWords.some(word => normalizedQuery.includes(word));

        return name === normalizedQuery ||
            aliases.some(alias => alias.toLowerCase() === normalizedQuery) ||
            name.startsWith(normalizedQuery) ||
            aliases.some(alias => alias.toLowerCase().startsWith(normalizedQuery)) ||
            (looksLikeInstitution && name.includes(normalizedQuery));

    });

}

if (heroSearchBtn && heroSearch) {

    heroSearchBtn.addEventListener("click", () => {

        performSearch(heroSearch.value);

    });

}

if (globalSearch) {

    globalSearch.addEventListener("keydown", (event) => {

        if (event.key === "Enter") {

            performSearch(globalSearch.value);

        }

    });

}

if (mobileSearch) {

    mobileSearch.addEventListener("keydown", (event) => {

        if (event.key === "Enter") {

            performSearch(mobileSearch.value);

        }

    });

}

/* ==========================================================
   BACK TO TOP
========================================================== */

window.addEventListener("scroll", () => {

    if (!backToTop) return;

    if (window.scrollY > 400) {

        backToTop.classList.add("active");

    }

    else {

        backToTop.classList.remove("active");

    }

});

if (backToTop) {

    backToTop.addEventListener("click", () => {

        window.scrollTo({

            top: 0,

            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"

        });

    });

}

/* ==========================================================
   COUNTER ANIMATION
========================================================== */

function animateCounter(id, target) {

    const element = document.getElementById(id);

    if (!element) return;

    let value = 0;

    const increment = Math.ceil(target / 80);

    const timer = setInterval(() => {

        value += increment;

        if (value >= target) {

            value = target;

            clearInterval(timer);

        }

        element.textContent = value.toLocaleString() + "+";

    }, 20);

}

document.addEventListener("DOMContentLoaded", () => {

    animateCounter("careerCount", 1500);

    animateCounter("universityCount", 500);

    animateCounter("schoolCount", 100);

    animateCounter("expertCount", 1000);

    initializeHomeSearchSuggestions();

});
/* ==========================================================
   Scholyn
   Homepage
   app-home.js
   Part 2
========================================================== */

"use strict";

/* ==========================================================
   CONTINUE EXPLORING
========================================================== */

const continueGrid = document.getElementById("continueGrid");

if (continueGrid) {

    const continueCards = [

        {
            icon: '<i class="bi bi-palette-fill"></i>',
            title: "Design Careers",
            tag: "Creative"
        },

        {
            icon: '<i class="bi bi-pc-display"></i>',
            title: "Technology Careers",
            tag: "Trending"
        },

        {
            icon: '<i class="bi bi-heart-pulse-fill"></i>',
            title: "Healthcare Careers",
            tag: "Popular"
        },

        {
            icon: '<i class="bi bi-graph-up-arrow"></i>',
            title: "Business Careers",
            tag: "Management"
        }

    ];

    continueGrid.innerHTML = continueCards.map(card => `

        <div class="continue-card">

            <div class="continue-image">

                ${card.icon}

            </div>

            <div class="continue-content">

                <h3>${card.title}</h3>

                <span>${card.tag}</span>

            </div>

        </div>

    `).join("");

}

/* ==========================================================
   FEATURED CAREER DOMAINS
========================================================== */

const featuredDomains = document.getElementById("featuredDomains");

if (featuredDomains) {

    const domains = [

        "Engineering",
        "Medical",
        "Design",
        "Business",
        "Law",
        "Computer Science"

    ];

    featuredDomains.innerHTML = domains.map(domain => `

        <div class="domain-card">

            <div class="domain-banner"></div>

            <div class="domain-content">

                <h3>${domain}</h3>

                <p>

                    Explore career opportunities,
                    entrance exams,
                    colleges and future scope.

                </p>

                <div class="domain-footer">

                    <span>View Careers</span>

                    <a href="careers/index.html">

                        <i class="bi bi-arrow-right"></i>

                    </a>

                </div>

            </div>

        </div>

    `).join("");

}

/* ==========================================================
   FEATURED UNIVERSITIES
========================================================== */

const featuredUniversities =
document.getElementById("featuredUniversities");

if (featuredUniversities) {

    const universities = [

        "IIT Delhi",
        "NIFT Delhi",
        "IIM Ahmedabad"

    ];

    featuredUniversities.innerHTML =
    universities.map(name => `

        <div class="university-card">

            <div class="university-image">

                <div class="university-rank">

                    Featured

                </div>

            </div>

            <div class="university-content">

                <h3>${name}</h3>

                <p>

                    Explore courses,
                    admissions,
                    scholarships and placements.

                </p>

                <div class="university-btn">

                    View Profile

                    <i class="bi bi-arrow-right"></i>

                </div>

            </div>

        </div>

    `).join("");

}

/* ==========================================================
   VERIFIED CAREER EXPERTS
========================================================== */

const expertGrid =
document.getElementById("expertGrid");

if (expertGrid) {

    const experts = [

        "Career Counselor",
        "Design Mentor",
        "Education Consultant"

    ];

    expertGrid.innerHTML =
    experts.map(title => `

        <div class="expert-card">

            <div class="expert-image">

                <img src="assets/images/default-avatar.webp"
                     alt="${title}"
                     loading="lazy">

            </div>

            <h3>${title}</h3>

            <p class="expert-designation">

                Verified Expert

            </p>

            <div class="expert-details">

                <div>

                    <strong>500+</strong>

                    <span>Sessions</span>

                </div>

                <div>

                    <strong>4.9/5</strong>

                    <span>Rating</span>

                </div>

            </div>

            <div class="verify-badge">

                <i class="bi bi-patch-check-fill"></i>

                Verified

            </div>

        </div>

    `).join("");

}

/* ==========================================================
   SECTION ANIMATION
========================================================== */

const sections = document.querySelectorAll("section:not([data-hm])");

const observer = new IntersectionObserver(

(entries) => {

    entries.forEach(entry => {

        if (entry.isIntersecting) {

            entry.target.style.opacity = "1";

            entry.target.style.transform =
            "translateY(0)";

        }

    });

},

{

    threshold:0.15

}

);

sections.forEach(section => {

    section.style.opacity = "0";

    section.style.transform = "translateY(40px)";

    section.style.transition =
    "all .7s ease";

    observer.observe(section);

});

/* ==========================================================
   INITIALIZE
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    console.log("Scholyn Homepage Loaded Successfully");

});
