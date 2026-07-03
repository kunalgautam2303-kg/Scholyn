/* ==========================================================
   Scholyn
   Dashboard Suite Interactions + Local Data Store
========================================================== */

"use strict";

const SCHOLYN_STORE_KEY = "scholynDashboardStore.v1";
const SCHOLYN_LOCAL_USERS_KEY = "scholynAuthUsers.v1";
let dashboardCloudSyncStarted = false;

document.addEventListener("DOMContentLoaded", () => {
    const renderedRoleDashboard = initializeRoleDashboard();

    if (!renderedRoleDashboard) {
        initializeSuiteSearch();
        initializeSuiteTabs();
        initializeSuiteActions();
    }

    queueDashboardCloudSync();
});

window.addEventListener("scholyn-firebase-ready", queueDashboardCloudSync);

function initializeRoleDashboard() {
    const role = getDashboardRole();
    const content = document.querySelector(".suite-content");

    if (!role || !content) return false;

    const store = getStore();
    const session = readDashboardSession();
    updateSuiteUser(session, role);

    if (requiresPremiumOnboarding(role) && !hasPremiumAccess(session, role, store)) {
        content.innerHTML = renderPremiumOnboarding(role, session);
        bindOnboardingRequests(role);
        initializeSuiteSearch();
        return true;
    }

    content.innerHTML = renderRole(role, store);
    bindDashboardForms(role);
    bindDashboardButtons(role);
    initializeSuiteSearch();
    initializeSuiteTabs();
    initializeSuiteActions();
    return true;
}

function getDashboardRole() {
    const path = window.location.pathname.replace(/\\/g, "/").toLowerCase();

    if (path.includes("/admin/")) return "admin";
    if (path.includes("/student/")) return "student";
    if (path.includes("/school/dashboard")) return "school";
    if (path.includes("/counselor/")) return "counselor";
    if (path.includes("/university/dashboard")) return "university";
    if (path.includes("/school-connect/")) return "schoolConnect";
    if (path.includes("/university-connect/")) return "universityConnect";

    return "";
}

function updateSuiteUser(session, role) {
    const user = document.querySelector(".suite-user");
    if (!user) return;

    const name = session?.displayName || session?.profile?.displayName || getRoleLabel(role);
    const label = getRoleLabel(role);
    user.innerHTML = `
        <div class="suite-avatar">${escapeHTML(getInitials(name))}</div>
        <div><strong>${escapeHTML(name)}</strong><span>${escapeHTML(label)}</span></div>
        <button class="suite-logout" type="button" data-session-logout>
            <i class="bi bi-box-arrow-right"></i>
            Logout
        </button>
    `;

    bindSessionLogoutButtons();
}

function getInitials(name) {
    return String(name || "SC")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part[0])
        .join("")
        .toUpperCase() || "SC";
}

function getRoleLabel(role) {
    const labels = {
        admin: "Admin Dashboard",
        student: "Student Workspace",
        school: "School Dashboard",
        counselor: "School Counselor Dashboard",
        university: "University Dashboard",
        schoolConnect: "School Connect",
        universityConnect: "University Connect"
    };
    return labels[role] || "Scholyn Dashboard";
}

function requiresPremiumOnboarding(role) {
    return false;
}

function bindSessionLogoutButtons() {
    document.querySelectorAll("[data-session-logout]").forEach(button => {
        if (button.dataset.logoutBound === "true") return;
        button.dataset.logoutBound = "true";
        button.addEventListener("click", async () => {
            const backend = await waitForScholynFirebase();

            try {
                if (backend?.signOut) {
                    await backend.signOut();
                }
            }
            catch (error) {
                console.warn("Could not sign out from backend", error);
            }

            localStorage.removeItem("scholynPrototypeSession");
            window.location.href = "../index.html";
        });
    });
}

function hasPremiumAccess(session, role, store) {
    if (!session?.role) return false;

    const profile = session.profile || {};
    const status = String(profile.subscriptionStatus || session.subscriptionStatus || "").toLowerCase();
    const onboardingStatus = String(profile.onboardingStatus || session.onboardingStatus || "").toLowerCase();
    const paymentStatus = String(profile.paymentStatus || session.paymentStatus || "").toLowerCase();
    const hasVerifiedPayment = onboardingStatus === "onboarded" ||
        profile.isOnboarded === true ||
        session.isOnboarded === true ||
        paymentStatus === "paid";

    if ((status === "premium-active" || status === "active") && hasVerifiedPayment) {
        return true;
    }

    if (role === "counselor") {
        const counselor = store.counselors.find(item => item.id === session.uid);
        const school = counselor?.schoolId ? getSchool(store, counselor.schoolId) : null;
        const schoolPremium = String(school?.subscription || "").toLowerCase().includes("premium");
        return schoolPremium && school?.isOnboarded === true;
    }

    return false;
}

function hasOnboardedFlag(session) {
    const profile = session?.profile || {};
    const status = String(profile.subscriptionStatus || session?.subscriptionStatus || "").toLowerCase();
    const onboardingStatus = String(profile.onboardingStatus || session?.onboardingStatus || "").toLowerCase();
    const paymentStatus = String(profile.paymentStatus || session?.paymentStatus || "").toLowerCase();

    return (status === "premium-active" || status === "active") && (
        onboardingStatus === "onboarded" ||
        profile.isOnboarded === true ||
        session?.isOnboarded === true ||
        paymentStatus === "paid"
    );
}

function renderPremiumOnboarding(role, session) {
    const config = getPremiumPreviewConfig(role);
    const accountRole = getOnboardingAccountRole(role, session);
    const profileName = session?.displayName || session?.profile?.schoolName || session?.profile?.universityName || "your profile";
    const hasPrice = config.pricing.length > 0;
    const amount = getPaymentAmount(accountRole, session?.profile || {});

    return `
        <section class="suite-hero onboarding-hero">
            <div class="suite-hero-card">
                <span class="suite-badge premium"><i class="bi bi-gem"></i> ${escapeHTML(config.badge)}</span>
                <h1>${escapeHTML(config.title)}</h1>
                <p>${escapeHTML(config.text)}</p>
                <div class="premium-access-card">
                    <strong><i class="bi bi-lock-fill"></i> Account status</strong>
                    <p>${escapeHTML(profileName)} is logged in, but this premium workspace is not active yet. Complete the short onboarding details, then use the test payment button to unlock the dashboard for testing.</p>
                </div>
            </div>
            <aside class="suite-panel onboarding-price-panel">
                <h2>${escapeHTML(config.priceTitle)}</h2>
                ${hasPrice ? config.pricing.map(item => `
                    <article>
                        <strong>${escapeHTML(item.label)}</strong>
                        <span>${escapeHTML(item.value)}</span>
                    </article>
                `).join("") : `
                    <p>${escapeHTML(config.priceNote)}</p>
                `}
                <article>
                    <strong>Testing activation</strong>
                    <span>${escapeHTML(amount ? `${amount} simulated payment` : "No test payment required")}</span>
                </article>
            </aside>
        </section>
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Complete Onboarding Details</h2>
                    <p>Keep login simple. Add professional or institution information here before the dashboard opens.</p>
                </div>
            </div>
            ${renderOnboardingDetailsForm(accountRole, session)}
        </section>
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Payment Step For Testing</h2>
                    <p>Actual UPI/payment gateway can be connected later. For now, this button marks the account as paid and onboarded in local storage and Firebase dashboard data.</p>
                </div>
            </div>
            <div class="dashboard-work-grid">
                <article class="suite-card" data-search-item="payment onboarding premium activation ${escapeAttribute(accountRole)}">
                    <div class="suite-card-icon"><i class="bi bi-credit-card-fill"></i></div>
                    <h3>${escapeHTML(amount || "Included Access")}</h3>
                    <p>${escapeHTML(getPaymentCopy(accountRole, session))}</p>
                    <button class="suite-btn" type="button" data-onboarding-activate="${escapeAttribute(role)}">
                        <i class="bi bi-check2-circle"></i>
                        I have completed payment - Activate for testing
                    </button>
                </article>
                <article class="suite-card">
                    <div class="suite-card-icon"><i class="bi bi-database-check"></i></div>
                    <h3>Firebase Ready</h3>
                    <p>After activation, the profile is saved to the local test session and the dashboard store is pushed to Firebase when your Firestore rules allow it.</p>
                </article>
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>${escapeHTML(config.featuresTitle)}</h2>
                    <p>${escapeHTML(config.featuresIntro)}</p>
                </div>
            </div>
            <div class="suite-grid">
                ${config.features.map(feature => `
                    <article class="suite-card" data-search-item="${escapeAttribute([feature.title, feature.text].join(" "))}">
                        <div class="suite-card-icon"><i class="bi ${escapeAttribute(feature.icon)}"></i></div>
                        <h3>${escapeHTML(feature.title)}</h3>
                        <p>${escapeHTML(feature.text)}</p>
                    </article>
                `).join("")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Privacy & Access Rules</h2>
                    <p>Only onboarded accounts can use premium actions. Personal contact details are kept private.</p>
                </div>
            </div>
            <div class="suite-grid">
                ${config.privacy.map(item => infoCard(item.title, item.text, item.icon)).join("")}
            </div>
        </section>
    `;
}

function renderOnboardingDetailsForm(accountRole, session) {
    const profile = session?.profile || {};
    const fields = getOnboardingFields(accountRole, profile, session);

    return `
        <form class="suite-form suite-form-wide" data-onboarding-form="${escapeAttribute(accountRole)}">
            <div class="form-grid">
                ${fields.map(field => renderOnboardingField(field)).join("")}
            </div>
            <label>Short profile note
                <textarea name="bio" rows="3" placeholder="${escapeAttribute(getOnboardingBioPlaceholder(accountRole))}">${escapeHTML(profile.bio || profile.overview || "")}</textarea>
            </label>
            <button type="submit">
                <i class="bi bi-save2"></i>
                Save Onboarding Details
            </button>
        </form>
    `;
}

function getOnboardingFields(accountRole, profile, session) {
    const email = session?.email || profile.email || profile.officialEmail || "";
    const displayName = session?.displayName || profile.displayName || profile.fullname || "";

    if (accountRole === "school") {
        return [
            { label: "School name", name: "schoolName", value: profile.schoolName || displayName, required: true },
            { label: "Official email", name: "email", type: "email", value: email, required: true },
            { label: "City / location", name: "city", value: profile.city || profile.location || "", required: true },
            { label: "Education board", name: "board", value: profile.board || "CBSE" },
            { label: "Contact person", name: "contactPerson", value: profile.contactPerson || "" },
            { label: "Expected student profiles", name: "expectedStudents", value: profile.expectedStudents || "" },
            { label: "Current school fee structure", name: "feeStructure", value: profile.feeStructure || "" },
            { label: "Website", name: "website", type: "url", value: profile.website || "" }
        ];
    }

    if (accountRole === "university") {
        return [
            { label: "University / college name", name: "universityName", value: profile.universityName || displayName, required: true },
            { label: "Official email", name: "email", type: "email", value: email, required: true },
            { label: "City / campus location", name: "city", value: profile.city || profile.location || "", required: true },
            { label: "Official website", name: "website", type: "url", value: profile.website || "" },
            { label: "Program areas", name: "programAreas", value: profile.programAreas || profile.programs || "" },
            { label: "Admissions contact name", name: "contactPerson", value: profile.contactPerson || "" },
            { label: "Entrance exam / admission route", name: "admissionRoute", value: profile.admissionRoute || "" },
            { label: "Annual fee range", name: "feeRange", value: profile.feeRange || "" }
        ];
    }

    return [
        { label: "Counselor full name", name: "fullName", value: profile.fullName || profile.fullname || displayName, required: true },
        { label: "Email", name: "email", type: "email", value: email, required: true },
        { label: "Counselor type", name: "counselorType", value: profile.counselorType || profile.organizationType || "individual", placeholder: "individual / school" },
        { label: "School / organization", name: "schoolName", value: profile.schoolName || profile.organization || "" },
        { label: "Experience", name: "experience", value: profile.experience || "", placeholder: "5+ years" },
        { label: "Specializations", name: "specializations", value: arrayToField(profile.specializations || profile.expertise), placeholder: "Engineering, Design, NEET" },
        { label: "Languages", name: "languages", value: arrayToField(profile.languages), placeholder: "English, Hindi" },
        { label: "Session fee", name: "sessionFee", value: profile.sessionFee || "", placeholder: "Rs 999 / session" }
    ];
}

function renderOnboardingField(field) {
    return `
        <label>${escapeHTML(field.label)}
            <input
                name="${escapeAttribute(field.name)}"
                type="${escapeAttribute(field.type || "text")}"
                value="${escapeAttribute(field.value || "")}"
                placeholder="${escapeAttribute(field.placeholder || "")}"
                ${field.required ? "required" : ""}>
        </label>
    `;
}

function getOnboardingBioPlaceholder(accountRole) {
    if (accountRole === "school") return "Briefly describe your school, classes served and career guidance needs.";
    if (accountRole === "university") return "Briefly describe your institution, major programs, admissions support and outreach goals.";
    return "Write your counseling experience, areas of guidance, certifications and session approach.";
}

function getOnboardingAccountRole(role, session) {
    if (role === "schoolConnect" || role === "universityConnect") {
        return ["school", "university"].includes(session?.role) ? session.role : (role === "schoolConnect" ? "school" : "university");
    }

    return role;
}

function getPaymentAmount(accountRole, profile = {}) {
    if (accountRole === "school") return "Rs 5,000 / year + Rs 100 per student profile";
    if (accountRole === "university") return "Rs 10,000 / year";
    if (accountRole === "counselor") {
        const type = String(profile.counselorType || profile.organizationType || "").toLowerCase();
        return type.includes("school") ? "Included with onboarded school" : "Rs 500 individual counselor activation";
    }
    return "";
}

function getPaymentCopy(accountRole, session) {
    if (accountRole === "school") {
        return "School dashboard activation includes one counselor workspace, student management, career fairs and school connect tools.";
    }

    if (accountRole === "university") {
        return "University dashboard activation includes program showcase, fair registration, school proposals and university connect tools.";
    }

    const type = String(session?.profile?.counselorType || session?.profile?.organizationType || "").toLowerCase();
    if (type.includes("school")) {
        return "School-linked counselor access is included when the school dashboard is onboarded. Use this test step to activate during development.";
    }

    return "Individual counselor activation lets the profile appear in Find a Counselor and unlocks student notes, roadmaps and sessions.";
}

function arrayToField(value) {
    return Array.isArray(value) ? value.join(", ") : (value || "");
}

function getPremiumPreviewConfig(role) {
    const configs = {
        school: {
            badge: "Premium School Dashboard",
            title: "Onboard your school to unlock student, counselor and event management.",
            text: "Schools can manage student profiles, receive one included counselor dashboard, post workshops, request career fairs and track all guidance activity from one place.",
            priceTitle: "School Pricing",
            pricing: [
                { label: "Annual dashboard fee", value: "Rs 5,000 / year" },
                { label: "Student profile fee", value: "Rs 100 per student profile" },
                { label: "Included", value: "One school counselor dashboard free" }
            ],
            featuresTitle: "What Your School Gets",
            featuresIntro: "Show these capabilities before payment so schools clearly understand what they are buying.",
            features: [
                { icon: "bi-people-fill", title: "Student Profile Management", text: "Add and manage student records, streams, interests, saved careers, roadmaps and guidance history." },
                { icon: "bi-person-workspace", title: "Included Counselor Workspace", text: "One counselor dashboard is included with school onboarding to maintain notes and student plans." },
                { icon: "bi-calendar-event", title: "Workshop Requests", text: "Post required workshops such as stream selection, exam planning, design careers or parent orientation." },
                { icon: "bi-megaphone-fill", title: "Career Fair Requests", text: "Request and manage career fairs, university participation, approvals and event status." }
            ],
            privacy: [
                { icon: "bi-shield-lock-fill", title: "Private Student Details", text: "Student contact details stay inside the school/counselor workspace and are not shown publicly." },
                { icon: "bi-chat-dots-fill", title: "In-App Communication", text: "Schools and universities can communicate through Scholyn instead of exchanging personal contacts." },
                { icon: "bi-person-check-fill", title: "Admin Verified", text: "Scholyn admin can review onboarding, payment and profile activation before tools unlock." }
            ]
        },
        schoolConnect: {
            badge: "School Connect",
            title: "School Connect opens after your school is onboarded.",
            text: "To post workshops, career fairs and university invitations, please onboard with Scholyn as a school first.",
            priceTitle: "Activation",
            pricing: [
                { label: "Requires", value: "Onboarded school profile" },
                { label: "Annual dashboard fee", value: "Rs 5,000 / year" },
                { label: "Student profile fee", value: "Rs 100 per student profile" }
            ],
            featuresTitle: "School Connect Features",
            featuresIntro: "These tools become available after school onboarding.",
            features: [
                { icon: "bi-megaphone-fill", title: "Post Career Fairs", text: "Publish fair requirements, categories, student count, dates and available university slots." },
                { icon: "bi-calendar-plus", title: "Request Workshops", text: "Ask universities and counselors for sessions on careers, courses, entrance exams and parent guidance." },
                { icon: "bi-send-check-fill", title: "Review Proposals", text: "Approve or reject university fair applications and workshop proposals from one dashboard." },
                { icon: "bi-graph-up-arrow", title: "Track Engagement", text: "Track fair applications, workshops, student interest and event activity." }
            ],
            privacy: [
                { icon: "bi-eye-slash-fill", title: "No Public Contacts", text: "University users see school name and context, not private contact details." },
                { icon: "bi-chat-square-text-fill", title: "Message In App", text: "Communication happens through Scholyn messages and proposal workflows." },
                { icon: "bi-patch-check-fill", title: "Onboarded Only", text: "Only active school accounts can post requests or approve proposals." }
            ]
        },
        university: {
            badge: "Premium University Dashboard",
            title: "Onboard your university to manage programs, outreach and school connections.",
            text: "Universities can publish programs, admissions information, open houses, workshop ideas and school outreach proposals after onboarding.",
            priceTitle: "University Access",
            pricing: [
                { label: "Annual dashboard fee", value: "Rs 10,000 / year" },
                { label: "Requires", value: "Verified university onboarding" },
                { label: "Contact details", value: "Hidden from other users" },
                { label: "Communication", value: "In-app messaging only" }
            ],
            featuresTitle: "What Your University Gets",
            featuresIntro: "The dashboard is built for admissions and outreach teams.",
            features: [
                { icon: "bi-mortarboard-fill", title: "Program Showcase", text: "Add courses, eligibility, fees, duration, admissions routes and scholarship information." },
                { icon: "bi-megaphone-fill", title: "Career Fair Registration", text: "Register for school career fairs and track approval status." },
                { icon: "bi-calendar-event", title: "Workshop Proposals", text: "Respond to school workshop requests or publish your own workshop ideas." },
                { icon: "bi-chat-dots-fill", title: "Counselor Messaging", text: "Text onboarded counselors inside Scholyn without exposing private contact details." }
            ],
            privacy: [
                { icon: "bi-shield-check", title: "Limited Profile Visibility", text: "Other users see institution name and school/university context only." },
                { icon: "bi-person-lock", title: "Admin-Only Contact Access", text: "Phone/email/contact information is visible only to Scholyn admin workflows." },
                { icon: "bi-send-check", title: "Proposal-Based Connection", text: "Universities connect through proposals, event registrations and in-app messages." }
            ]
        },
        universityConnect: {
            badge: "University Connect",
            title: "University Connect opens after your university is onboarded.",
            text: "To register for career fairs, send workshop proposals and publish webinars, please onboard with Scholyn as a university first.",
            priceTitle: "Activation",
            pricing: [
                { label: "Requires", value: "Onboarded university profile" },
                { label: "School visibility", value: "Name and school context only" },
                { label: "Messaging", value: "In-app only" }
            ],
            featuresTitle: "University Connect Features",
            featuresIntro: "These tools become available after university onboarding.",
            features: [
                { icon: "bi-send-check-fill", title: "Register for Career Fairs", text: "Apply to school fairs and track whether the school accepts or rejects your application." },
                { icon: "bi-file-earmark-check-fill", title: "Send Workshop Proposals", text: "Respond to requested school workshops with speaker, mode, duration and learning outcomes." },
                { icon: "bi-broadcast", title: "Publish Webinars", text: "Display open houses, scholarship clinics, entrance exam sessions and course discovery webinars." },
                { icon: "bi-search", title: "View School Needs", text: "See which schools requested which workshops and what student groups they want to support." }
            ],
            privacy: [
                { icon: "bi-eye-slash-fill", title: "No Direct Contact Exposure", text: "Schools and counselors can message, but private details are not shown." },
                { icon: "bi-chat-left-dots-fill", title: "Text Inside Scholyn", text: "Conversation stays inside the platform for safer outreach." },
                { icon: "bi-patch-check-fill", title: "Verified Universities Only", text: "Only onboarded university accounts can use the connect tools." }
            ]
        },
        counselor: {
            badge: "Premium Counselor Dashboard",
            title: "Build a premium counselor profile and receive guidance sessions.",
            text: "This dashboard is only for verified counselors. It helps you receive Scholyn session requests, maintain student records, write notes, build roadmaps and earn from counseling sessions.",
            priceTitle: "Counselor Access",
            priceNote: "Create a premium counselor profile to get verified by Scholyn. School counselors can also receive this workspace when their school dashboard is onboarded.",
            pricing: [
                { label: "Individual counselor", value: "Rs 500 activation" },
                { label: "School-linked counselor", value: "Included with onboarded school" },
                { label: "Public profile", value: "Shown in Find a Counselor after activation" }
            ],
            featuresTitle: "Why Make A Premium Counselor Profile?",
            featuresIntro: "Only counselor advantages are shown here, so the workspace feels focused and professional.",
            features: [
                { icon: "bi-cash-coin", title: "Earn From Paid Sessions", text: "Receive counseling session requests from students and families through Scholyn." },
                { icon: "bi-person-plus-fill", title: "Maintain Student Profiles", text: "Manage private students or students linked through an onboarded school." },
                { icon: "bi-pencil-square", title: "Write Counseling Notes", text: "Keep private notes or share selected notes with the student dashboard." },
                { icon: "bi-map-fill", title: "Create Roadmaps", text: "Build action plans, university recommendations, follow-ups and career roadmaps." }
            ],
            privacy: [
                { icon: "bi-shield-lock-fill", title: "Controlled Sharing", text: "Counselor notes can be private or shared with the student." },
                { icon: "bi-building-check", title: "School-Linked Access", text: "A school counselor dashboard can be included with the paid school dashboard." },
                { icon: "bi-chat-dots-fill", title: "In-App Sessions", text: "Session requests and student communication stay inside Scholyn workflows." }
            ]
        }
    };

    return configs[role] || configs.school;
}

function getDefaultStore() {
    return {
        activeStudentId: "student-aanya",
        activeSchoolId: "school-dps-dwarka",
        activeCounselorId: "counselor-ria",
        activeUniversityId: "university-abc-design",
        schools: [
            {
                id: "school-dps-dwarka",
                name: "Delhi Public School Dwarka",
                board: "CBSE",
                city: "New Delhi",
                website: "https://www.dpsdwarka.com/",
                contactPerson: "Ms. Neha Kapoor",
                principalName: "Principal, DPS Dwarka",
                careerCounselorName: "Ria Mehra",
                mobile: "",
                address: "Dwarka, New Delhi",
                studentCount: "1200",
                schoolCode: "SCH-4728",
                approvalStatus: "Approved",
                subscription: "Free next year earned through Scholyn Career Fair",
                careerFairCount: 1,
                freeNextYearEligible: true,
                counselorIds: ["counselor-ria"]
            }
        ],
        counselors: [
            {
                id: "counselor-ria",
                name: "Ria Mehra",
                email: "ria.mehra@dpsdwarka.edu",
                mobile: "",
                type: "School Counselor",
                schoolId: "school-dps-dwarka",
                schoolCode: "SCH-4728",
                schoolName: "Delhi Public School Dwarka",
                canManagePrivateStudents: true
            }
        ],
        students: [
            {
                id: "student-aanya",
                name: "Aanya Sharma",
                email: "aanya.sharma@student.scholyn",
                classLevel: "XI",
                stream: "PCM",
                schoolId: "school-dps-dwarka",
                schoolCode: "SCH-4728",
                schoolName: "Delhi Public School Dwarka",
                counselorId: "counselor-ria",
                interests: ["Engineering", "Design", "Data Science"],
                savedCareers: ["Computer Science Engineer", "UI Designer"],
                savedUniversities: ["ABC Design University"],
                personalNotes: ["Compare B.Tech CSE with Design Technology programs."],
                psychometricStatus: "Not purchased"
            },
            {
                id: "student-kabir",
                name: "Kabir Malhotra",
                email: "kabir@student.scholyn",
                classLevel: "XII",
                stream: "Commerce",
                schoolId: "school-dps-dwarka",
                schoolCode: "SCH-4728",
                schoolName: "Delhi Public School Dwarka",
                counselorId: "counselor-ria",
                interests: ["Management", "Finance"],
                savedCareers: ["Business Manager"],
                savedUniversities: [],
                personalNotes: [],
                psychometricStatus: "Paid result available"
            }
        ],
        universities: [
            {
                id: "university-abc-design",
                name: "ABC Design University",
                city: "Mumbai",
                website: "https://example.edu",
                overview: "Design, management and creative technology programs.",
                subscription: "Premium Active"
            }
        ],
        programs: [
            {
                id: "program-bdes",
                universityId: "university-abc-design",
                name: "B.Des Product Design",
                level: "UG",
                eligibility: "Class 12 + design aptitude/portfolio",
                fees: "Rs 4.5L/year",
                duration: "4 years"
            }
        ],
        careerFairs: [
            {
                id: "fair-dps-july",
                schoolId: "school-dps-dwarka",
                title: "Career Fair for Classes XI-XII",
                dateTime: "20 July 2026, 10:00 AM",
                location: "School campus",
                targetStudents: "Class XI, XII",
                expectedStudents: "200",
                categories: "Design, Management, Law, Liberal Arts, Study Abroad",
                participationType: "Invitation-based",
                slots: "15",
                status: "Open"
            }
        ],
        fairApplications: [
            {
                id: "fair-app-abc",
                fairId: "fair-dps-july",
                universityId: "university-abc-design",
                message: "We would like to present design and creative technology careers.",
                status: "Pending"
            }
        ],
        workshopRequests: [
            {
                id: "workshop-req-design",
                schoolId: "school-dps-dwarka",
                title: "Design Thinking Workshop",
                classRange: "IX-XII",
                topic: "Design careers, portfolio and entrance exams",
                datePreference: "July 2026",
                mode: "Offline",
                expectedStudents: "100",
                objective: "Career awareness",
                status: "Open for proposals"
            }
        ],
        workshopProposals: [
            {
                id: "proposal-abc-design",
                universityId: "university-abc-design",
                schoolId: "school-dps-dwarka",
                requestId: "workshop-req-design",
                title: "Introduction to Design Careers",
                suitableClasses: "IX-XII",
                duration: "90 minutes",
                mode: "Offline",
                speaker: "Prof. Aditi Rao, Dean of Design",
                outcome: "Career awareness + portfolio guidance",
                status: "Pending"
            }
        ],
        counselorNotes: [
            {
                id: "note-aanya-1",
                studentId: "student-aanya",
                counselorId: "counselor-ria",
                sharedWithStudent: true,
                text: "Aanya is strong in visual problem solving. Discuss UCEED and B.Tech design-tech options.",
                createdAt: "2026-07-01"
            }
        ],
        roadmaps: [
            {
                id: "roadmap-aanya-1",
                studentId: "student-aanya",
                counselorId: "counselor-ria",
                title: "Design + Engineering Exploration",
                steps: ["Complete UCEED research", "Compare CSE and Product Design", "Prepare portfolio folder"],
                status: "In progress"
            }
        ],
        universityRecommendations: [
            {
                id: "rec-aanya-abc",
                studentId: "student-aanya",
                counselorId: "counselor-ria",
                university: "ABC Design University",
                program: "B.Des Product Design",
                reason: "Strong design interest and portfolio potential."
            }
        ],
        followups: [
            {
                id: "follow-aanya",
                studentId: "student-aanya",
                counselorId: "counselor-ria",
                task: "Review portfolio samples with student",
                dueDate: "2026-07-15",
                status: "Pending"
            }
        ],
        broadcasts: [
            {
                id: "broadcast-open-house",
                universityId: "university-abc-design",
                title: "Design Open House",
                dateTime: "28 July 2026, 5:00 PM",
                audience: "Class XI-XII",
                status: "Published"
            }
        ],
        counselingBookings: [],
        supportTickets: [],
        notifications: [],
        payments: [],
        documents: [],
        reports: []
    };
}

function getStore() {
    const defaults = getDefaultStore();
    const session = readDashboardSession();

    try {
        const stored = JSON.parse(localStorage.getItem(SCHOLYN_STORE_KEY) || "null");
        if (stored && stored.schools && stored.students) {
            const normalized = applySessionToStore(normalizeStore(stored, defaults), session);
            saveStore(normalized);
            return normalized;
        }
    }
    catch (error) {
        console.error(error);
    }

    const seeded = applySessionToStore(defaults, session);
    saveStore(seeded);
    return seeded;
}

function normalizeStore(stored, defaults) {
    const store = { ...defaults, ...stored };
    const listKeys = [
        "schools",
        "counselors",
        "students",
        "universities",
        "programs",
        "careerFairs",
        "fairApplications",
        "workshopRequests",
        "workshopProposals",
        "counselorNotes",
        "roadmaps",
        "universityRecommendations",
        "followups",
        "broadcasts",
        "counselingBookings",
        "supportTickets",
        "notifications",
        "payments",
        "documents",
        "reports"
    ];

    listKeys.forEach(key => {
        if (!Array.isArray(store[key])) store[key] = defaults[key] || [];
    });

    ["schools", "counselors", "students", "universities"].forEach(key => {
        if (!store[key].length) store[key] = defaults[key];
    });

    store.schools = store.schools.map(school => {
        const normalized = {
            counselorIds: [],
            subscription: "Career Fair condition active",
            approvalStatus: "Approved",
            schoolCode: "",
            careerFairCount: 0,
            ...school
        };

        normalized.counselorIds = Array.isArray(normalized.counselorIds)
            ? normalized.counselorIds
            : [];

        return normalized;
    });

    store.students = store.students.map(student => {
        const normalized = {
            interests: [],
            savedCareers: [],
            savedUniversities: [],
            savedExams: [],
            personalNotes: [],
            psychometricStatus: "Not purchased",
            ...student
        };

        normalized.interests = Array.isArray(normalized.interests) ? normalized.interests : [];
        normalized.savedCareers = Array.isArray(normalized.savedCareers) ? normalized.savedCareers : [];
        normalized.savedUniversities = Array.isArray(normalized.savedUniversities) ? normalized.savedUniversities : [];
        normalized.savedExams = Array.isArray(normalized.savedExams) ? normalized.savedExams : [];
        normalized.personalNotes = Array.isArray(normalized.personalNotes) ? normalized.personalNotes : [];

        return normalized;
    });

    if (!store.schools.some(school => school.id === store.activeSchoolId)) {
        store.activeSchoolId = store.schools[0] ? store.schools[0].id : defaults.activeSchoolId;
    }

    if (!store.counselors.some(counselor => counselor.id === store.activeCounselorId)) {
        store.activeCounselorId = store.counselors[0] ? store.counselors[0].id : defaults.activeCounselorId;
    }

    if (!store.students.some(student => student.id === store.activeStudentId)) {
        store.activeStudentId = store.students[0] ? store.students[0].id : defaults.activeStudentId;
    }

    if (!store.universities.some(university => university.id === store.activeUniversityId)) {
        store.activeUniversityId = store.universities[0] ? store.universities[0].id : defaults.activeUniversityId;
    }

    return store;
}

function saveStore(store) {
    localStorage.setItem(SCHOLYN_STORE_KEY, JSON.stringify(store));
    saveStoreToCloud(store);
}

function readDashboardSession() {
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

function applySessionToStore(store, session) {
    if (!session?.uid || !session.role || session.needsProfile) return store;

    const profile = session.profile || {};
    const displayName = session.displayName || profile.displayName || session.email || "Scholyn User";

    if (session.role === "student") {
        const school = getSchoolByCode(store, profile.schoolCode) || getOrCreateSchoolByName(store, profile.schoolName || profile.school || "");
        const existing = store.students.find(item => item.id === session.uid);
        const savedCareers = normalizeSavedCareers(profile.savedCareers || existing?.savedCareers || []);
        const student = mergeSessionRecord(existing, {
            id: session.uid,
            name: displayName,
            email: session.email || profile.email || "",
            mobile: profile.mobile || existing?.mobile || "",
            classLevel: profile.studentClass || profile.classLevel || profile.class || "",
            stream: profile.stream || profile.interest || "",
            schoolId: school?.id || existing?.schoolId || "",
            schoolCode: profile.schoolCode || school?.schoolCode || existing?.schoolCode || "",
            schoolName: profile.schoolName || school?.name || existing?.schoolName || "",
            counselorId: existing?.counselorId || "",
            interests: normalizeArray(profile.interests || profile.careerInterests || profile.stream || []),
            savedCareers,
            savedUniversities: normalizeArray(profile.savedUniversities || existing?.savedUniversities || []),
            savedExams: normalizeArray(profile.savedExams || existing?.savedExams || []),
            personalNotes: normalizeArray(existing?.personalNotes || profile.personalNotes || []),
            psychometricStatus: existing?.psychometricStatus || "Not purchased"
        });

        upsertById(store.students, student);
        store.activeStudentId = session.uid;
    }

    if (session.role === "school") {
        const isOnboarded = hasOnboardedFlag(session);
        const existing = store.schools.find(item => item.id === session.uid);
        const school = mergeSessionRecord(existing, {
            id: session.uid,
            name: profile.schoolName || displayName,
            principalName: profile.principalName || existing?.principalName || "",
            careerCounselorName: profile.careerCounselorName || existing?.careerCounselorName || "",
            board: profile.board || existing?.board || "CBSE",
            city: profile.city || profile.schoolCity || existing?.city || "",
            website: profile.website || existing?.website || "",
            contactPerson: profile.contactPerson || existing?.contactPerson || "",
            mobile: profile.mobile || existing?.mobile || "",
            address: profile.address || existing?.address || "",
            studentCount: profile.studentCount || existing?.studentCount || "",
            schoolCode: profile.schoolCode || existing?.schoolCode || "",
            approvalStatus: profile.approvalStatus || existing?.approvalStatus || "Pending Approval",
            subscription: profile.approvalStatus === "Approved" || existing?.approvalStatus === "Approved" ? (existing?.subscription || "Career Fair condition active") : "Pending Approval",
            isOnboarded: isOnboarded || profile.approvalStatus === "Approved" || existing?.approvalStatus === "Approved",
            expectedStudents: profile.expectedStudents || existing?.expectedStudents || "",
            feeStructure: profile.feeStructure || existing?.feeStructure || "",
            counselorIds: normalizeArray(existing?.counselorIds || [])
        });

        upsertById(store.schools, school);
        store.activeSchoolId = session.uid;
    }

    if (session.role === "counselor") {
        const isOnboarded = hasOnboardedFlag(session);
        const school = getSchoolByCode(store, profile.schoolCode) || getOrCreateSchoolByName(store, profile.schoolName || "");
        const existing = store.counselors.find(item => item.id === session.uid);
        const counselor = mergeSessionRecord(existing, {
            id: session.uid,
            name: profile.fullName || profile.fullname || displayName,
            email: session.email || profile.email || "",
            mobile: profile.mobile || existing?.mobile || "",
            type: "School Counselor",
            schoolId: school?.id || existing?.schoolId || "",
            schoolCode: profile.schoolCode || school?.schoolCode || existing?.schoolCode || "",
            schoolName: profile.schoolName || school?.name || existing?.schoolName || "",
            canManagePrivateStudents: false,
            subscription: "School Linked",
            isOnboarded: true,
            publicProfile: false,
            organization: profile.organization || profile.schoolName || existing?.organization || "",
            experience: profile.experience || existing?.experience || "",
            specializations: normalizeArray(profile.specializations || existing?.specializations || []),
            languages: normalizeArray(profile.languages || existing?.languages || []),
            sessionFee: profile.sessionFee || existing?.sessionFee || "",
            bio: profile.bio || existing?.bio || ""
        });

        upsertById(store.counselors, counselor);
        if (school && !school.counselorIds.includes(counselor.id)) {
            school.counselorIds.push(counselor.id);
        }
        store.activeCounselorId = session.uid;
    }

    if (session.role === "university") {
        const isOnboarded = hasOnboardedFlag(session);
        const existing = store.universities.find(item => item.id === session.uid);
        const university = mergeSessionRecord(existing, {
            id: session.uid,
            name: profile.universityName || displayName,
            city: profile.city || profile.location || existing?.city || "",
            website: profile.website || existing?.website || "",
            overview: profile.overview || existing?.overview || "University admissions and outreach profile.",
            subscription: isOnboarded ? "Premium Active" : "Premium Pending",
            isOnboarded,
            programAreas: profile.programAreas || existing?.programAreas || "",
            admissionRoute: profile.admissionRoute || existing?.admissionRoute || "",
            feeRange: profile.feeRange || existing?.feeRange || ""
        });

        upsertById(store.universities, university);
        store.activeUniversityId = session.uid;
    }

    return store;
}

function mergeSessionRecord(existing, fallback) {
    if (!existing) return fallback;

    const merged = { ...fallback, ...existing };

    Object.entries(fallback).forEach(([key, value]) => {
        if (Array.isArray(value)) {
            merged[key] = Array.isArray(existing[key]) && existing[key].length ? existing[key] : value;
            return;
        }

        if (existing[key] === undefined || existing[key] === null || existing[key] === "") {
            merged[key] = value;
        }
    });

    return merged;
}

function upsertById(list, record) {
    const index = list.findIndex(item => item.id === record.id);
    if (index >= 0) {
        list[index] = record;
    }
    else {
        list.unshift(record);
    }
}

function getOrCreateSchoolByName(store, schoolName) {
    const name = String(schoolName || "").trim();
    if (!name) return null;

    let school = store.schools.find(item => item.name.toLowerCase() === name.toLowerCase());
    if (school) return school;

    school = {
        id: createId("school"),
        name,
        board: "CBSE",
        city: "",
        website: "",
        contactPerson: "",
        subscription: "Premium Pending",
        counselorIds: []
    };
    store.schools.push(school);
    return school;
}

function normalizeArray(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === "string" && value.trim()) {
        return value.split(",").map(item => item.trim()).filter(Boolean);
    }
    return [];
}

function normalizeSavedCareers(items) {
    if (!Array.isArray(items)) return [];

    return items
        .map(item => {
            if (!item) return null;
            if (typeof item === "string") {
                return {
                    id: slugifyDashboardId(item),
                    name: item,
                    domainId: "",
                    domainName: "",
                    url: ""
                };
            }

            return {
                id: item.id || slugifyDashboardId(item.name),
                name: item.name || item.title || "Saved Career",
                domainId: item.domainId || "",
                domainName: item.domainName || "",
                url: item.url || "",
                savedAt: item.savedAt || ""
            };
        })
        .filter(Boolean);
}

function renderRole(role, store) {
    const renderers = {
        admin: renderAdminDashboard,
        student: renderStudentWorkspace,
        school: renderSchoolDashboard,
        counselor: renderCounselorDashboard,
        university: renderUniversityDashboard,
        schoolConnect: renderSchoolConnect,
        universityConnect: renderUniversityConnect
    };

    return renderers[role] ? renderers[role](store) : "";
}

function renderAdminDashboard(store) {
    const pendingSchools = store.schools.filter(school => String(school.approvalStatus || "").toLowerCase().includes("pending"));
    const approvedSchools = store.schools.filter(school => String(school.approvalStatus || "Approved").toLowerCase().includes("approved"));
    const bookings = store.counselingBookings || [];
    const payments = store.payments || [];
    const supportTickets = store.supportTickets || [];

    return `
        ${heroBlock("Admin Dashboard", "Scholyn control centre", "Approve schools, generate school codes, monitor students and counselors, track career fairs, bookings, payments, notifications, reports and support.", [
            ["Pending Schools", "#pendingSchools", "bi-building-fill-check"],
            ["Reports", "#adminReports", "bi-clipboard-data-fill"]
        ], true)}
        ${statsBlock([
            ["Schools", store.schools.length, "bi-building-fill"],
            ["Pending Approval", pendingSchools.length, "bi-hourglass-split"],
            ["Students", store.students.length, "bi-mortarboard-fill"],
            ["Counselors", store.counselors.length, "bi-person-workspace"]
        ])}
        <section id="pendingSchools" class="suite-section">
            <div class="suite-section-head"><div><h2>School Approvals</h2><p>Approve a school to generate its unique school code.</p></div></div>
            <div class="suite-table">
                ${pendingSchools.map(renderPendingSchoolRow).join("") || emptyRow("No schools pending approval.")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Schools</h2><p>Approved school partners and their Scholyn codes.</p></div></div>
            <div class="suite-table">
                ${approvedSchools.map(renderAdminSchoolRow).join("") || emptyRow("No approved schools yet.")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Students & Counselors</h2><p>School-linked platform users.</p></div></div>
            <div class="dashboard-work-grid">
                <div class="suite-table">${store.students.map(student => renderAdminUserRow(student, "Student")).join("") || emptyRow("No students yet.")}</div>
                <div class="suite-table">${store.counselors.map(counselor => renderAdminUserRow(counselor, "Counselor")).join("") || emptyRow("No counselors yet.")}</div>
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Career Fair & Workshop Requests</h2><p>Operational requests from schools.</p></div></div>
            <div class="dashboard-work-grid">
                <div class="suite-table">${store.careerFairs.map(fair => renderAdminFairRow(fair, store)).join("") || emptyRow("No career fairs yet.")}</div>
                <div class="suite-table">${store.workshopRequests.map(request => renderAdminWorkshopRow(request, store)).join("") || emptyRow("No workshop requests yet.")}</div>
            </div>
        </section>
        <section id="adminReports" class="suite-section">
            <div class="suite-section-head"><div><h2>Payments, Reports & Support</h2><p>Testing view for counseling bookings, payments, reports and tickets.</p></div></div>
            <div class="suite-grid">
                ${infoCard("Counseling Bookings", `${bookings.length} booking requests. ${bookings.filter(item => item.status === "Paid").length} paid.`, "bi-calendar2-check")}
                ${infoCard("Payments", `${payments.length} payment records tracked.`, "bi-credit-card-fill")}
                ${infoCard("Support Tickets", `${supportTickets.length} open/support records.`, "bi-life-preserver")}
                ${infoCard("Platform Analytics", `${store.students.length} students, ${store.careerFairs.length} fairs, ${store.workshopRequests.length} workshop requests.`, "bi-graph-up-arrow")}
            </div>
        </section>
    `;
}

function renderStudentWorkspace(store) {
    const student = getActiveStudent(store);
    const school = getSchool(store, student.schoolId);
    const counselor = getCounselor(store, student.counselorId);
    const notes = store.counselorNotes.filter(note => note.studentId === student.id && note.sharedWithStudent);
    const roadmaps = store.roadmaps.filter(roadmap => roadmap.studentId === student.id);
    const savedCareers = normalizeSavedCareers(student.savedCareers);
    const savedColleges = normalizeArray(student.savedUniversities || student.savedColleges || []);
    const savedExams = normalizeArray(student.savedExams || []);

    return `
        ${heroBlock("Student Workspace", "Your free career planning space", "Explore careers, save options, link your school, write personal notes and view counselor-shared roadmaps.", [
            ["Explore Careers", "../careers/index.html", "bi-search"],
            ["Plan After Class 12", "../careers/guide.html?guide=plan-after-class-12", "bi-signpost-split"]
        ], false)}
        ${statsBlock([
            ["Saved Careers", savedCareers.length, "bi-bookmark-check"],
            ["Saved Colleges", savedColleges.length, "bi-bank"],
            ["Shared Notes", notes.length, "bi-chat-square-text"],
            ["Saved Exams", savedExams.length, "bi-journal-check"]
        ])}
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>My Student Profile</h2><p>Keep your class, stream and interests updated so saved recommendations stay useful.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="student-profile">
                    <label>Full name<input name="name" value="${escapeAttribute(student.name || "")}" required></label>
                    <label>Email<input name="email" type="email" value="${escapeAttribute(student.email || "")}"></label>
                    <label>Class<input name="classLevel" value="${escapeAttribute(student.classLevel || "")}" placeholder="X / XI / XII"></label>
                    <label>Stream / interest<input name="stream" value="${escapeAttribute(student.stream || "")}" placeholder="PCM / Commerce / Humanities / Design"></label>
                    <button type="submit">Save Student Profile</button>
                </form>
                <article class="workspace-profile-card" data-search-item="${escapeAttribute([student.name, student.email, student.classLevel, student.stream, student.interests].join(" "))}">
                    <div class="workspace-profile-head">
                        <div class="suite-avatar">${escapeHTML(getInitials(student.name))}</div>
                        <div><h3>${escapeHTML(student.name || "Student")}</h3><p>${escapeHTML(student.email || "Email not added")}</p></div>
                        <span class="suite-pill blue">Free</span>
                    </div>
                    <div class="workspace-profile-meta">
                        <span><strong>${escapeHTML(student.classLevel || "Add class")}</strong>Class</span>
                        <span><strong>${escapeHTML(student.stream || "Add stream")}</strong>Interest</span>
                        <span><strong>${escapeHTML(school ? school.name : "Not linked")}</strong>School</span>
                    </div>
                </article>
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Saved Careers</h2><p>Career profiles saved from the Career Library appear here.</p></div><a class="suite-btn secondary" href="../careers/index.html">Browse Careers</a></div>
            <div class="suite-grid">
                ${savedCareers.map(renderSavedCareerCard).join("") || emptyCard("No saved careers yet. Open a career profile and press Save Career.")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Saved Colleges & Exams</h2><p>Your saved college and exam shortlist appears here.</p></div><a class="suite-btn secondary" href="../universities/index.html">Browse Colleges</a></div>
            <div class="suite-grid two">
                ${savedColleges.map(item => infoCard("Saved College", item.name || item, "bi-bank")).join("") || emptyCard("No saved colleges yet.")}
                ${savedExams.map(item => infoCard("Saved Exam", item.name || item, "bi-journal-check")).join("") || emptyCard("No saved exams yet.")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>School Link</h2><p>If your school has purchased Scholyn, link your profile to appear in the school and counselor dashboard.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="link-school">
                    <label>School name</label>
                    <input name="schoolName" value="${escapeAttribute(school ? school.name : "")}" placeholder="Delhi Public School Dwarka" required>
                    <button type="submit">Link School</button>
                </form>
                <article class="suite-card">
                    <div class="suite-card-icon"><i class="bi bi-buildings-fill"></i></div>
                    <h3>${school ? escapeHTML(school.name) : "No school linked"}</h3>
                    <p>${school ? `Linked counselor: ${escapeHTML(counselor ? counselor.name : "Not assigned")}` : "Enter your school name to link your student profile."}</p>
                </article>
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Student Notes</h2><p>Write your own notes. Counselor-shared notes and roadmaps appear below.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="student-note">
                    <label>Personal note</label>
                    <textarea name="note" rows="4" placeholder="Write what you want to remember..." required></textarea>
                    <button type="submit">Save Note</button>
                </form>
                <div class="suite-list">${renderSimpleList(student.personalNotes, "bi-pencil-square", "No personal notes yet.")}</div>
            </div>
        </section>
        ${renderStudentCounselingAccess(student, school, counselor, store)}
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Shared Roadmap & Notes</h2><p>Only notes shared by your counselor are visible here.</p></div></div>
            <div class="suite-grid two">
                ${roadmaps.map(renderRoadmapCard).join("") || emptyCard("No roadmap shared yet.")}
                ${notes.map(note => infoCard("Counselor Note", note.text, "bi-chat-heart")).join("") || emptyCard("No shared notes yet.")}
            </div>
        </section>
    `;
}

function renderStudentCounselingAccess(student, school, counselor, store) {
    const bookings = (store.counselingBookings || []).filter(item => item.studentId === student.id);

    if (counselor && student.counselorId) {
        return `
            <section class="suite-section">
                <div class="suite-section-head"><div><h2>Book Appointment</h2><p>Your school counselor is linked to your Scholyn profile.</p></div></div>
                <div class="suite-grid two">
                    ${infoCard("School Counselor", `${counselor.name} from ${school ? school.name : "your school"}. Use your school process to schedule a session.`, "bi-person-workspace")}
                    ${bookings.map(renderStudentBookingCard).join("") || emptyCard("No appointment requests yet.")}
                </div>
            </section>
        `;
    }

    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Book Appointment</h2><p>Your school has no counselor linked yet. Scholyn admin can assign one of our counselors after payment.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="student-counseling-booking">
                    <label>Session type
                        <select name="sessionType" required>
                            <option value="College/Course Consultation">College/Course Consultation - Rs 100</option>
                            <option value="Complete Career Counseling">Complete Career Counseling - Rs 500</option>
                        </select>
                    </label>
                    <label>Question / Need<textarea name="message" rows="4" placeholder="Tell us what you need help with..." required></textarea></label>
                    <button type="submit">Mark Payment Done & Request Counselor</button>
                    <p class="form-hint">Testing mode: this creates a paid request for admin assignment. No password/payment data is stored here.</p>
                </form>
                <div class="suite-table">${bookings.map(renderStudentBookingRow).join("") || emptyRow("No counseling requests yet.")}</div>
            </div>
        </section>
    `;
}

function renderSchoolDashboard(store) {
    const school = getSchool(store, store.activeSchoolId);
    if (!isSchoolApproved(school)) {
        return renderSchoolPendingApproval(school);
    }

    const students = getSchoolStudents(store, school.id);
    const counselors = store.counselors.filter(counselor => counselor.schoolId === school.id);
    const fairs = store.careerFairs.filter(fair => fair.schoolId === school.id);
    const requests = store.workshopRequests.filter(request => request.schoolId === school.id);
    const applications = store.fairApplications.filter(app => fairs.some(fair => fair.id === app.fairId));
    const proposals = store.workshopProposals.filter(proposal => proposal.schoolId === school.id);

    return `
        ${heroBlock("School Dashboard", "Institution control centre", "Manage school profile, counselor account, connected students, career fairs, workshop requests, reports and subscription status.", [
            ["Open School Connect", "../school-connect/index.html", "bi-diagram-3-fill"],
            ["School Code Active", "#premium", "bi-key-fill"]
        ], true)}
        ${statsBlock([
            ["Connected Students", students.length, "bi-people-fill"],
            ["Counselor Accounts", counselors.length, "bi-person-workspace"],
            ["Career Fairs", fairs.length, "bi-megaphone-fill"],
            ["Workshop Requests", requests.length, "bi-calendar-event"]
        ])}
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>School Profile & Access</h2><p>Institution-level premium settings.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="school-profile">
                    <label>School name</label><input name="name" value="${escapeAttribute(school.name)}" required>
                    <label>School code</label><input name="schoolCode" value="${escapeAttribute(school.schoolCode || "")}" readonly>
                    <label>Website</label><input name="website" value="${escapeAttribute(school.website || "")}">
                    <label>Board</label><input name="board" value="${escapeAttribute(school.board || "")}">
                    <label>City</label><input name="city" value="${escapeAttribute(school.city || "")}">
                    <label>Contact person</label><input name="contactPerson" value="${escapeAttribute(school.contactPerson || "")}">
                    <button type="submit">Save School Profile</button>
                </form>
                <article class="workspace-profile-card">
                    <div class="workspace-profile-head">
                        <div class="suite-avatar">${escapeHTML(getInitials(school.name))}</div>
                        <div><h3>${escapeHTML(school.name)}</h3><p>${escapeHTML(school.schoolCode || "Code pending")}</p></div>
                        <span class="suite-pill ${school.freeNextYearEligible ? "" : "gold"}">${escapeHTML(school.freeNextYearEligible ? "Free Next Year" : "Fair Condition")}</span>
                    </div>
                    <p>If this school conducts at least one Scholyn Career Fair in the academic year, the School Dashboard remains free for the following year.</p>
                    <div class="workspace-profile-meta">
                        <span><strong>${escapeHTML(String(school.careerFairCount || 0))}</strong>Career fairs completed</span>
                        <span><strong>${escapeHTML(school.subscription || "Career Fair condition active")}</strong>Subscription</span>
                        <span><strong>${escapeHTML(String(students.length))}</strong>Linked students</span>
                    </div>
                </article>
                <form class="suite-form" data-dashboard-form="add-counselor">
                    <label>Included school counselor name</label><input name="name" placeholder="Counselor name" required>
                    <label>Email</label><input name="email" type="email" placeholder="name@school.edu" required>
                    <button type="submit">Add Counselor</button>
                    <p class="form-hint">One counselor account is included with the school premium dashboard.</p>
                </form>
                <div class="suite-table suite-table-premium">
                    ${counselors.map(renderCounselorRow).join("") || emptyRow("No counselor added yet.")}
                </div>
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Student Management</h2><p>Students linked to ${escapeHTML(school.name)} appear here automatically.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="add-school-student">
                    <label>Student name</label><input name="name" required>
                    <label>Email</label><input name="email" type="email">
                    <label>Class</label><input name="classLevel" placeholder="XI">
                    <label>Stream / interest</label><input name="stream" placeholder="PCM / Commerce / Humanities">
                    <button type="submit">Add Student</button>
                </form>
                <div class="suite-table">${students.map(renderStudentRow).join("") || emptyRow("No students linked yet.")}</div>
            </div>
        </section>
        ${marketplaceForms("school")}
        ${proposalReviewBlock(applications, proposals, store, "school")}
        ${analyticsAndBillingBlock(students, applications, proposals)}
    `;
}

function renderSchoolPendingApproval(school) {
    return `
        ${heroBlock("School Partnership", "Approval pending", "Your school registration has been received. Scholyn admin will review it and generate a unique school code after approval.", [
            ["Back to Home", "../index.html", "bi-house-fill"],
            ["Contact Scholyn", "../index.html#footer", "bi-chat-dots-fill"]
        ], false)}
        <section class="suite-section">
            <div class="suite-grid">
                ${infoCard("Status", school?.approvalStatus || "Pending Approval", "bi-hourglass-split")}
                ${infoCard("School Code", school?.schoolCode || "Generated after admin approval", "bi-key-fill")}
                ${infoCard("Free Year Condition", "School Dashboard remains free for the following year if at least one Scholyn Career Fair is conducted during the academic year.", "bi-megaphone-fill")}
            </div>
        </section>
    `;
}

function isSchoolApproved(school) {
    return String(school?.approvalStatus || "").toLowerCase().includes("approved");
}

function renderCounselorDashboard(store) {
    const counselor = getCounselor(store, store.activeCounselorId);
    const school = getSchool(store, counselor.schoolId);
    const schoolStudents = counselor.schoolId ? getSchoolStudents(store, counselor.schoolId) : [];
    const privateStudents = store.students.filter(student => student.counselorId === counselor.id && !student.schoolId);
    const students = [...schoolStudents, ...privateStudents];
    const notes = store.counselorNotes.filter(note => note.counselorId === counselor.id);
    const roadmaps = store.roadmaps.filter(item => item.counselorId === counselor.id);
    const recommendations = store.universityRecommendations.filter(item => item.counselorId === counselor.id);
    const followups = store.followups.filter(item => item.counselorId === counselor.id);

    return `
        ${heroBlock("School Counselor Dashboard", "Counselor command centre", "Manage school-linked student profiles, session notes, roadmaps, college recommendations and follow-ups in one clean workspace.", [
            ["Open Career Library", "../careers/index.html", "bi-journal-bookmark"],
            ["Compare Careers", "../careers/guide.html?guide=compare-careers", "bi-columns-gap"]
        ], true)}
        ${statsBlock([
            ["Managed Students", students.length, "bi-people-fill"],
            ["Session Notes", notes.length, "bi-chat-square-text"],
            ["Roadmaps", roadmaps.length, "bi-map"],
            ["Follow-ups", followups.length, "bi-calendar-check"]
        ])}
        ${renderCounselorProfilePanel(counselor, school, students)}
        ${renderCounselorStudentSection(store, counselor, students)}
        ${renderCounselorPlanningForms(students)}
        ${counselorRecordsBlock(store, counselor.id)}
    `;
}

function renderCounselorProfilePanel(counselor, school, students) {
    const tags = [
        counselor.type || "Career Counselor",
        counselor.experience || "",
        ...(normalizeArray(counselor.specializations || []).slice(0, 4))
    ].filter(Boolean);

    return `
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Counselor Profile & Visibility</h2>
                    <p>This is the profile students see in Find a Counselor after onboarding.</p>
                </div>
            </div>
            <div class="dashboard-work-grid premium-work-grid">
                <article class="workspace-profile-card" data-search-item="${escapeAttribute([counselor.name, counselor.email, counselor.type, counselor.organization, counselor.bio, tags].join(" "))}">
                    <div class="workspace-profile-head">
                        <div class="suite-avatar">${escapeHTML(getInitials(counselor.name))}</div>
                        <div>
                            <h3>${escapeHTML(counselor.name || "Career Counselor")}</h3>
                            <p>${escapeHTML(counselor.email || "Email not added")}</p>
                        </div>
                        <span class="suite-pill ${counselor.publicProfile ? "" : "gold"}">${escapeHTML(counselor.publicProfile ? "Public Profile" : "Private Draft")}</span>
                    </div>
                    <p>${escapeHTML(counselor.bio || "Add your counseling summary so students understand your expertise and session style.")}</p>
                    <div class="workspace-chip-row">
                        ${tags.map(tag => `<span>${escapeHTML(tag)}</span>`).join("") || "<span>Career Guidance</span>"}
                    </div>
                    <div class="workspace-profile-meta">
                        <span><strong>${escapeHTML(school ? school.name : "Independent")}</strong>Linked organization</span>
                        <span><strong>${students.length}</strong>Managed students</span>
                        <span><strong>${escapeHTML(counselor.sessionFee || "Set fee")}</strong>Session fee</span>
                    </div>
                </article>
                <form class="suite-form suite-form-compact" data-dashboard-form="counselor-profile">
                    <label>Public name<input name="name" value="${escapeAttribute(counselor.name || "")}" required></label>
                    <label>Professional title<input name="type" value="${escapeAttribute(counselor.type || "Career Counselor")}"></label>
                    <label>Organization / school<input name="organization" value="${escapeAttribute(counselor.organization || (school ? school.name : ""))}"></label>
                    <label>Experience<input name="experience" value="${escapeAttribute(counselor.experience || "")}" placeholder="5+ years"></label>
                    <label>Specializations<input name="specializations" value="${escapeAttribute(arrayToField(counselor.specializations || []))}" placeholder="Engineering, Design, NEET"></label>
                    <label>Languages<input name="languages" value="${escapeAttribute(arrayToField(counselor.languages || []))}" placeholder="English, Hindi"></label>
                    <label>Session fee<input name="sessionFee" value="${escapeAttribute(counselor.sessionFee || "")}" placeholder="Rs 999 / session"></label>
                    <label>Profile summary<textarea name="bio" rows="4" placeholder="Write your counseling approach, experience and guidance areas.">${escapeHTML(counselor.bio || "")}</textarea></label>
                    <label class="inline-check"><input name="publicProfile" type="checkbox" ${counselor.publicProfile ? "checked" : ""}> Show in Find a Counselor</label>
                    <button type="submit">Save Counselor Profile</button>
                </form>
            </div>
        </section>
    `;
}

function renderCounselorStudentSection(store, counselor, students) {
    const notes = store.counselorNotes.filter(note => note.counselorId === counselor.id);

    return `
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Student Profiles & Session Notes</h2>
                    <p>Add a student, select them in the session form, and saved notes appear immediately below.</p>
                </div>
            </div>
            <div class="dashboard-work-grid premium-work-grid">
                <div class="suite-table suite-table-premium">
                    ${students.map(student => renderCounselorStudentRow(student, store)).join("") || emptyRow("No students added yet. Add your first student from the form.")}
                </div>
                <div class="workspace-stack">
                    <form class="suite-form suite-form-compact" data-dashboard-form="add-private-student">
                        <label>Student name<input name="name" required></label>
                        <label>Email<input name="email" type="email"></label>
                        <label>Class<input name="classLevel" placeholder="X / XI / XII"></label>
                        <label>Interest / stream<input name="stream" placeholder="Design / Medicine / Engineering"></label>
                        <button type="submit">Add Student Profile</button>
                    </form>
                    <form class="suite-form suite-form-compact" data-dashboard-form="counselor-note">
                        <label>Student${studentSelect(students)}</label>
                        <label>Session type<input name="sessionType" placeholder="Initial counseling / follow-up / parent meeting"></label>
                        <label>Session note<textarea name="text" rows="5" placeholder="Write discussion summary, observations and recommendations..." required></textarea></label>
                        <label>Next action<input name="nextAction" placeholder="Share roadmap / compare colleges / parent call"></label>
                        <label class="inline-check"><input name="sharedWithStudent" type="checkbox" checked> Share with student dashboard</label>
                        <button type="submit" ${students.length ? "" : "disabled"}>Save Session Note</button>
                    </form>
                </div>
            </div>
            <div class="workspace-record-strip">
                ${notes.slice(0, 3).map(note => renderCounselorNoteCard(note, store)).join("") || emptyCard("Saved session notes will appear here.")}
            </div>
        </section>
    `;
}

function renderCounselorPlanningForms(students) {
    return `
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Roadmaps, Recommendations & Follow-ups</h2>
                    <p>Create the next steps after a live guidance session.</p>
                </div>
            </div>
            <div class="suite-grid dashboard-action-grid">
                <form class="suite-form suite-form-compact" data-dashboard-form="roadmap">
                    <label>Student${studentSelect(students)}</label>
                    <label>Roadmap title<input name="title" placeholder="Class 12 design admission plan" required></label>
                    <label>Steps<textarea name="steps" rows="4" placeholder="Research entrance exams, shortlist colleges, prepare portfolio" required></textarea></label>
                    <button type="submit" ${students.length ? "" : "disabled"}>Create Roadmap</button>
                </form>
                <form class="suite-form suite-form-compact" data-dashboard-form="university-recommendation">
                    <label>Student${studentSelect(students)}</label>
                    <label>University / college<input name="university" required></label>
                    <label>Program<input name="program" required></label>
                    <label>Reason<textarea name="reason" rows="4" required></textarea></label>
                    <button type="submit" ${students.length ? "" : "disabled"}>Recommend University</button>
                </form>
                <form class="suite-form suite-form-compact" data-dashboard-form="followup">
                    <label>Student${studentSelect(students)}</label>
                    <label>Follow-up task<input name="task" required></label>
                    <label>Due date<input name="dueDate" type="date"></label>
                    <button type="submit" ${students.length ? "" : "disabled"}>Add Follow-up</button>
                </form>
            </div>
        </section>
    `;
}

function renderUniversityDashboard(store) {
    const university = getUniversity(store, store.activeUniversityId);
    const programs = store.programs.filter(program => program.universityId === university.id);
    const applications = store.fairApplications.filter(app => app.universityId === university.id);
    const proposals = store.workshopProposals.filter(proposal => proposal.universityId === university.id);
    const broadcasts = store.broadcasts.filter(broadcast => broadcast.universityId === university.id);

    return `
        ${heroBlock("Premium University Dashboard", "Admissions and outreach workspace", "Manage university profile, programs, admissions details, fair applications, workshop proposals, webinars, broadcasts and proposal tracking.", [
            ["Open University Connect", "../university-connect/index.html", "bi-send-check-fill"],
            ["Premium Active", "#premium", "bi-gem"]
        ], true)}
        ${statsBlock([
            ["Programs", programs.length, "bi-mortarboard-fill"],
            ["Fair Applications", applications.length, "bi-megaphone-fill"],
            ["Workshop Proposals", proposals.length, "bi-calendar-event"],
            ["Broadcasts", broadcasts.length, "bi-broadcast"]
        ])}
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>University Profile & Programs</h2><p>Publish programs, eligibility, fees and admissions information.</p></div></div>
            <div class="dashboard-work-grid">
                <form class="suite-form" data-dashboard-form="university-profile">
                    <label>University name</label><input name="name" value="${escapeAttribute(university.name)}" required>
                    <label>Website</label><input name="website" value="${escapeAttribute(university.website || "")}">
                    <label>Location</label><input name="city" value="${escapeAttribute(university.city || "")}">
                    <label>Overview</label><textarea name="overview" rows="3">${escapeHTML(university.overview || "")}</textarea>
                    <button type="submit">Save Profile</button>
                </form>
                <form class="suite-form" data-dashboard-form="program">
                    <label>Program name</label><input name="name" required>
                    <label>Level</label><input name="level" placeholder="UG / PG">
                    <label>Eligibility</label><input name="eligibility">
                    <label>Fees</label><input name="fees">
                    <label>Duration</label><input name="duration">
                    <button type="submit">Add Program</button>
                </form>
                <div class="suite-table suite-table-premium">
                    ${programs.map(renderProgramRow).join("") || emptyRow("No programs added yet.")}
                </div>
            </div>
        </section>
        ${universityActivityBlock(store)}
        ${trackingBlock(applications, proposals, broadcasts, store)}
    `;
}

function renderSchoolConnect(store) {
    const session = readDashboardSession();
    if (session?.role === "university") {
        return renderUniversitySchoolConnect(store);
    }

    const school = getSchool(store, store.activeSchoolId);
    const fairs = store.careerFairs.filter(fair => fair.schoolId === school.id);
    const requests = store.workshopRequests.filter(request => request.schoolId === school.id);
    const applications = store.fairApplications.filter(app => fairs.some(fair => fair.id === app.fairId));
    const proposals = store.workshopProposals.filter(proposal => proposal.schoolId === school.id);

    return `
        ${heroBlock("School Connect", "School partnership hub", "Post career fair requirements, request workshops, track Scholyn proposals and manage school guidance activities.", [
            ["Post Career Fair", "#careerFairForm", "bi-megaphone-fill"],
            ["Request Workshop", "#workshopRequestForm", "bi-calendar-plus"]
        ], true)}
        ${statsBlock([
            ["Posted Fairs", fairs.length, "bi-megaphone-fill"],
            ["Partner Responses", applications.length, "bi-send-check"],
            ["Workshop Requests", requests.length, "bi-calendar-event"],
            ["Workshop Proposals", proposals.length, "bi-file-earmark-check"]
        ])}
        ${marketplaceForms("schoolConnect")}
        ${proposalReviewBlock(applications, proposals, store, "schoolConnect")}
    `;
}

function renderUniversityConnect(store) {
    const session = readDashboardSession();
    if (session?.role === "school") {
        return renderSchoolUniversityConnect(store);
    }

    const university = getUniversity(store, store.activeUniversityId);
    const openFairs = store.careerFairs.filter(fair => fair.status === "Open");
    const openRequests = store.workshopRequests.filter(request => request.status.includes("Open"));

    return `
        ${heroBlock("Premium University Connect", "University outreach marketplace", "Apply for school career fairs, send workshop proposals, publish workshop ideas and create paid broadcasts or open houses.", [
            ["Apply to Fairs", "#openFairs", "bi-send-check-fill"],
            ["Create Broadcast", "#broadcastForm", "bi-broadcast"]
        ], true)}
        ${statsBlock([
            ["Open Fairs", openFairs.length, "bi-megaphone-fill"],
            ["Workshop Requests", openRequests.length, "bi-calendar-event"],
            ["Programs", store.programs.filter(program => program.universityId === university.id).length, "bi-mortarboard"],
            ["Broadcasts", store.broadcasts.filter(broadcast => broadcast.universityId === university.id).length, "bi-broadcast"]
        ])}
        ${universityConnectMarketplace(store, openFairs, openRequests)}
    `;
}

function renderUniversitySchoolConnect(store) {
    const university = getUniversity(store, store.activeUniversityId);
    const openFairs = store.careerFairs.filter(fair => fair.status === "Open");
    const openRequests = store.workshopRequests.filter(request => String(request.status || "").includes("Open") || String(request.status || "").includes("Requested"));

    return `
        ${heroBlock("Premium School Connect", "Respond to school opportunities", "See school career fairs and workshop requirements, then register or send a proposal from your university profile.", [
            ["Apply to Fairs", "#openFairs", "bi-send-check-fill"],
            ["Send Proposal", "#openRequests", "bi-file-earmark-check"]
        ], true)}
        ${statsBlock([
            ["Open School Fairs", openFairs.length, "bi-megaphone-fill"],
            ["Workshop Needs", openRequests.length, "bi-calendar-event"],
            ["Your Programs", store.programs.filter(program => program.universityId === university.id).length, "bi-mortarboard"],
            ["Your Proposals", store.workshopProposals.filter(proposal => proposal.universityId === university.id).length, "bi-send-check"]
        ])}
        ${universityConnectMarketplace(store, openFairs, openRequests)}
    `;
}

function renderSchoolUniversityConnect(store) {
    const school = getSchool(store, store.activeSchoolId);
    const workshopIdeas = store.workshopProposals.filter(proposal => proposal.status === "Published idea");
    const broadcasts = store.broadcasts.filter(item => item.status === "Published");

    return `
        ${heroBlock("Premium University Connect", "Discover university outreach", "View university open houses, published workshops and broadcasts. Request the same workshop at your school or post a new requirement.", [
            ["Request Workshop", "#workshopRequestForm", "bi-calendar-plus"],
            ["Open School Connect", "../school-connect/index.html", "bi-diagram-3-fill"]
        ], true)}
        ${statsBlock([
            ["Workshop Ideas", workshopIdeas.length, "bi-lightbulb-fill"],
            ["Open Houses", broadcasts.length, "bi-broadcast"],
            ["School Requests", store.workshopRequests.filter(request => request.schoolId === school.id).length, "bi-calendar-event"],
            ["Career Fairs", store.careerFairs.filter(fair => fair.schoolId === school.id).length, "bi-megaphone-fill"]
        ])}
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>University Workshop Ideas</h2><p>Request any published university workshop for your school.</p></div></div>
            <div class="suite-grid">
                ${workshopIdeas.map(proposal => `
                    <article class="suite-card" data-search-item="${escapeAttribute([proposal.title, proposal.outcome, proposal.speaker, getUniversity(store, proposal.universityId).name].join(" "))}">
                        <div class="suite-card-icon"><i class="bi bi-lightbulb-fill"></i></div>
                        <h3>${escapeHTML(proposal.title)}</h3>
                        <p>${escapeHTML(getUniversity(store, proposal.universityId).name)} - ${escapeHTML(proposal.outcome || "Workshop idea")}</p>
                        <span class="suite-pill blue">${escapeHTML(proposal.mode || "Mode flexible")}</span>
                        <button data-dashboard-action="request-workshop-idea" data-id="${escapeAttribute(proposal.id)}">Request For My School</button>
                    </article>
                `).join("") || emptyCard("No university workshop ideas published yet.")}
            </div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>University Open Houses & Broadcasts</h2><p>Schools can shortlist events and message the posting university inside Scholyn.</p></div></div>
            <div class="suite-grid">
                ${broadcasts.map(item => `
                    <article class="suite-card" data-search-item="${escapeAttribute([item.title, item.audience, getUniversity(store, item.universityId).name].join(" "))}">
                        <div class="suite-card-icon"><i class="bi bi-broadcast"></i></div>
                        <h3>${escapeHTML(item.title)}</h3>
                        <p>${escapeHTML(getUniversity(store, item.universityId).name)} - ${escapeHTML(item.dateTime || "Date to be announced")}</p>
                        <span class="suite-pill gold">${escapeHTML(item.audience || "Students")}</span>
                        <button data-dashboard-action="message-university" data-id="${escapeAttribute(item.universityId)}">Message University</button>
                    </article>
                `).join("") || emptyCard("No university broadcasts published yet.")}
            </div>
        </section>
        ${marketplaceForms("school")}
    `;
}

function heroBlock(label, title, text, actions, premium) {
    return `
        <section class="suite-hero">
            <div class="suite-hero-card">
                <span class="suite-badge ${premium ? "premium" : ""}"><i class="bi ${premium ? "bi-gem" : "bi-stars"}"></i> ${escapeHTML(label)}</span>
                <h1>${escapeHTML(title)}</h1>
                <p>${escapeHTML(text)}</p>
                <div class="suite-actions">
                    ${actions.map(action => `<a class="suite-btn ${action[0].includes("Premium") ? "secondary" : ""}" href="${escapeAttribute(action[1])}"><i class="bi ${escapeAttribute(action[2])}"></i> ${escapeHTML(action[0])}</a>`).join("")}
                </div>
                ${premium ? '<div class="premium-access-card"><strong><i class="bi bi-lock-fill"></i> Premium area</strong><p>This workspace is available to paid/verified role accounts. The demo stores data locally until backend/Firebase is connected.</p></div>' : ""}
            </div>
            <aside class="suite-panel">
                <h2>Access Logic</h2>
                <div class="suite-timeline">
                    <article><i class="bi bi-person-check"></i><div><strong>Role-based access</strong><span>Admin, schools, school counselors and students have separate workspaces.</span></div></article>
                    <article><i class="bi bi-link-45deg"></i><div><strong>School linkage</strong><span>Students linked to a school appear in that school and school counselor dashboard.</span></div></article>
                    <article><i class="bi bi-database-check"></i><div><strong>Firebase-ready data</strong><span>Forms save to Firebase when configured, with local fallback for testing.</span></div></article>
                </div>
            </aside>
        </section>
    `;
}

function statsBlock(stats) {
    return `<section class="suite-stats">${stats.map(stat => `
        <article class="suite-stat"><i class="bi ${escapeAttribute(stat[2])}"></i><strong>${escapeHTML(stat[1])}</strong><span>${escapeHTML(stat[0])}</span></article>
    `).join("")}</section>`;
}

function marketplaceForms(context) {
    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Career Fair Requests</h2><p>School posts fair requirements; Scholyn admin coordinates partners and execution.</p></div></div>
            <form id="careerFairForm" class="suite-form suite-form-wide" data-dashboard-form="career-fair">
                <div class="form-grid">
                    <label>Fair title<input name="title" placeholder="Career Fair for Classes XI-XII" required></label>
                    <label>Date/time<input name="dateTime" placeholder="20 July 2026, 10:00 AM" required></label>
                    <label>Location<input name="location" placeholder="School campus / online"></label>
                    <label>Target students<input name="targetStudents" placeholder="Class XI, XII"></label>
                    <label>Expected students<input name="expectedStudents" placeholder="200"></label>
                    <label>Categories<input name="categories" placeholder="Design, Management, Law"></label>
                    <label>Participation type<input name="participationType" placeholder="Free / paid / invitation-based"></label>
                    <label>University slots<input name="slots" placeholder="10-20"></label>
                </div>
                <button type="submit">Post Career Fair</button>
            </form>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Workshop Requests</h2><p>Schools request workshops; Scholyn coordinates counselors, experts and institutional speakers outside student-record access.</p></div></div>
            <form id="workshopRequestForm" class="suite-form suite-form-wide" data-dashboard-form="workshop-request">
                <div class="form-grid">
                    <label>Workshop title<input name="title" placeholder="Design Thinking Workshop" required></label>
                    <label>Class<input name="classRange" placeholder="IX-XII"></label>
                    <label>Topic<input name="topic" placeholder="Design careers / portfolio / entrance exams"></label>
                    <label>Date preference<input name="datePreference" placeholder="July 2026"></label>
                    <label>Mode<input name="mode" placeholder="Offline / online"></label>
                    <label>Expected students<input name="expectedStudents" placeholder="100"></label>
                </div>
                <label>Objective<textarea name="objective" rows="3" placeholder="Career awareness"></textarea></label>
                <button type="submit">Post Workshop Requirement</button>
            </form>
        </section>
    `;
}

function proposalReviewBlock(applications, proposals, store, context) {
    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Proposal Review</h2><p>Approve or reject university applications and workshop proposals.</p></div></div>
            <div class="dashboard-work-grid">
                <div class="suite-table">
                    ${applications.map(app => renderApplicationRow(app, store)).join("") || emptyRow("No fair applications yet.")}
                </div>
                <div class="suite-table">
                    ${proposals.map(proposal => renderProposalRow(proposal, store)).join("") || emptyRow("No workshop proposals yet.")}
                </div>
            </div>
        </section>
    `;
}

function analyticsAndBillingBlock(students, applications, proposals) {
    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Analytics & Billing</h2><p>Premium subscription overview.</p></div></div>
            <div class="suite-grid">
                ${infoCard("Student Interest", `${students.length} linked students across streams and career interests.`, "bi-pie-chart-fill")}
                ${infoCard("Proposal Activity", `${applications.length + proposals.length} fair/workshop proposals tracked.`, "bi-activity")}
                ${infoCard("Subscription", "School Premium Active. Renewal and payment workflow can connect to billing backend.", "bi-credit-card-fill")}
            </div>
        </section>
    `;
}

function counselorRecordsBlock(store, counselorId) {
    const notes = store.counselorNotes.filter(note => note.counselorId === counselorId);
    const roadmaps = store.roadmaps.filter(item => item.counselorId === counselorId);
    const recs = store.universityRecommendations.filter(item => item.counselorId === counselorId);
    const followups = store.followups.filter(item => item.counselorId === counselorId);

    return `
        <section class="suite-section">
            <div class="suite-section-head">
                <div>
                    <h2>Counseling Records</h2>
                    <p>Everything saved from sessions appears here with student context.</p>
                </div>
            </div>
            <div class="record-board">
                <div class="record-column">
                    <h3><i class="bi bi-chat-square-text"></i> Session Notes</h3>
                    ${notes.map(note => renderCounselorNoteCard(note, store)).join("") || emptyCard("No session notes yet.")}
                </div>
                <div class="record-column">
                    <h3><i class="bi bi-map"></i> Roadmaps</h3>
                    ${roadmaps.map(roadmap => renderRoadmapCard(roadmap, store)).join("") || emptyCard("No roadmaps yet.")}
                </div>
                <div class="record-column">
                    <h3><i class="bi bi-bank"></i> Recommendations</h3>
                    ${recs.map(rec => renderRecommendationCard(rec, store)).join("") || emptyCard("No recommendations yet.")}
                </div>
                <div class="record-column">
                    <h3><i class="bi bi-calendar-check"></i> Follow-ups</h3>
                    ${followups.map(item => renderFollowupCard(item, store)).join("") || emptyCard("No follow-ups yet.")}
                </div>
            </div>
        </section>
    `;
}

function universityActivityBlock(store) {
    const university = getUniversity(store, store.activeUniversityId);
    const openFairs = store.careerFairs.filter(fair => fair.status === "Open");
    const openRequests = store.workshopRequests.filter(request => request.status.includes("Open"));

    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Admissions Outreach</h2><p>Apply to fairs, send workshop proposals and publish broadcasts.</p></div></div>
            <div class="suite-grid">
                <form class="suite-form" data-dashboard-form="workshop-proposal">
                    <label>Respond to school request</label>${workshopRequestSelect(openRequests)}
                    <label>Workshop title</label><input name="title" placeholder="Introduction to Design Careers" required>
                    <label>Suitable classes</label><input name="suitableClasses" placeholder="IX-XII">
                    <label>Duration</label><input name="duration" placeholder="60-90 minutes">
                    <label>Mode</label><input name="mode" placeholder="Online / offline">
                    <label>Faculty / speaker</label><input name="speaker">
                    <label>Learning outcome</label><textarea name="outcome" rows="3"></textarea>
                    <button type="submit">Send Workshop Proposal</button>
                </form>
                <form class="suite-form" data-dashboard-form="broadcast">
                    <label>Broadcast title</label><input name="title" placeholder="Open House / Webinar" required>
                    <label>Date/time</label><input name="dateTime" placeholder="28 July 2026, 5 PM">
                    <label>Audience</label><input name="audience" placeholder="Class XI-XII">
                    <button type="submit">Publish Broadcast</button>
                </form>
                <div class="suite-table">
                    ${openFairs.map(fair => `<div class="suite-row"><strong>${escapeHTML(fair.title)}</strong><span>${escapeHTML(getSchool(store, fair.schoolId).name)}</span><span>${escapeHTML(fair.dateTime)}</span><button data-dashboard-action="apply-fair" data-id="${escapeAttribute(fair.id)}">Apply</button></div>`).join("") || emptyRow("No open fairs right now.")}
                </div>
            </div>
        </section>
    `;
}

function trackingBlock(applications, proposals, broadcasts, store) {
    return `
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Proposal Tracking</h2><p>Track accepted, rejected and pending outreach activity.</p></div></div>
            <div class="suite-grid">
                ${infoCard("Fair Applications", applications.map(app => `${getFair(store, app.fairId).title}: ${app.status}`).join(" | ") || "No applications yet.", "bi-megaphone-fill")}
                ${infoCard("Workshop Proposals", proposals.map(proposal => `${proposal.title}: ${proposal.status}`).join(" | ") || "No proposals yet.", "bi-calendar-event")}
                ${infoCard("Broadcast Space", broadcasts.map(item => `${item.title}: ${item.status}`).join(" | ") || "No broadcasts yet.", "bi-broadcast")}
            </div>
        </section>
    `;
}

function universityConnectMarketplace(store, openFairs, openRequests) {
    return `
        <section id="openFairs" class="suite-section">
            <div class="suite-section-head"><div><h2>Open School Career Fairs</h2><p>Universities can apply/register to participate.</p></div></div>
            <div class="suite-table">${openFairs.map(fair => `<div class="suite-row"><strong>${escapeHTML(fair.title)}</strong><span>${escapeHTML(getSchool(store, fair.schoolId).name)}</span><span>${escapeHTML(fair.categories)}</span><button data-dashboard-action="apply-fair" data-id="${escapeAttribute(fair.id)}">Apply</button></div>`).join("") || emptyRow("No open fairs right now.")}</div>
        </section>
        <section class="suite-section">
            <div class="suite-section-head"><div><h2>Open Workshop Requests</h2><p>Send proposals to schools.</p></div></div>
            <div class="suite-grid">
                <form class="suite-form" data-dashboard-form="workshop-proposal">
                    <label>School request</label>${workshopRequestSelect(openRequests)}
                    <label>Workshop title</label><input name="title" required>
                    <label>Suitable classes</label><input name="suitableClasses">
                    <label>Duration</label><input name="duration">
                    <label>Mode</label><input name="mode">
                    <label>Speaker</label><input name="speaker">
                    <label>Learning outcome</label><textarea name="outcome" rows="3"></textarea>
                    <button type="submit">Send Proposal</button>
                </form>
                <form class="suite-form" data-dashboard-form="workshop-idea">
                    <label>University workshop idea</label><input name="title" required>
                    <label>Suitable classes</label><input name="suitableClasses" placeholder="IX-XII">
                    <label>Duration</label><input name="duration" placeholder="60-90 minutes">
                    <label>Mode</label><input name="mode" placeholder="Online / offline">
                    <label>Speaker</label><input name="speaker">
                    <label>Learning outcome</label><textarea name="outcome" rows="3"></textarea>
                    <button type="submit">Publish Workshop Idea</button>
                </form>
                <form id="broadcastForm" class="suite-form" data-dashboard-form="broadcast">
                    <label>Broadcast/webinar title</label><input name="title" required>
                    <label>Date/time</label><input name="dateTime">
                    <label>Audience</label><input name="audience">
                    <button type="submit">Publish Broadcast</button>
                </form>
            </div>
        </section>
    `;
}

function bindOnboardingRequests(role) {
    document.querySelectorAll("[data-onboarding-form]").forEach(form => {
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const session = readDashboardSession();
            const accountRole = getOnboardingAccountRole(role, session);
            const details = normalizeOnboardingDetails(accountRole, Object.fromEntries(new FormData(form).entries()), session);
            const updatedSession = mergeOnboardingSession(session, accountRole, details, false);
            saveDashboardSession(updatedSession);
            upsertDashboardLocalUser(updatedSession);
            const store = getStore();
            applyPremiumProfileToStore(store, updatedSession, accountRole);
            saveStore(store);
            await saveOnboardingCloudRecord(accountRole, updatedSession, "Details Saved");
            showSuiteToast("Details Saved", "Onboarding details are saved. Complete the test payment step to unlock this dashboard.");
        });
    });

    document.querySelectorAll("[data-onboarding-activate]").forEach(button => {
        button.addEventListener("click", async event => {
            event.preventDefault();
            const session = readDashboardSession();
            const accountRole = getOnboardingAccountRole(role, session);

            if (!session?.uid) {
                showSuiteToast("Login Required", "Please login before activating a dashboard.");
                return;
            }

            const details = normalizeOnboardingDetails(accountRole, collectOnboardingDetails(), session);
            const updatedSession = mergeOnboardingSession(session, accountRole, details, true);
            saveDashboardSession(updatedSession);
            upsertDashboardLocalUser(updatedSession);

            const store = getStore();
            applyPremiumProfileToStore(store, updatedSession, accountRole);
            saveStore(store);

            await savePremiumProfileToCloud(accountRole, updatedSession);
            await saveOnboardingCloudRecord(accountRole, updatedSession, "Activated For Testing");

            showSuiteToast("Dashboard Activated", "Payment has been marked complete for testing. Your dashboard is unlocked now.");
            initializeRoleDashboard();
        });
    });

    document.querySelectorAll("[data-onboarding-request]").forEach(button => {
        button.addEventListener("click", async event => {
            event.preventDefault();
            const session = readDashboardSession();
            const backend = await waitForScholynFirebase();
            const payload = {
                id: createId("onboarding"),
                requestedRole: role,
                userRole: session?.role || "",
                uid: session?.uid || "",
                email: session?.email || "",
                displayName: session?.displayName || "",
                profile: session?.profile || {},
                status: "Requested",
                createdAt: new Date().toISOString()
            };

            try {
                if (backend?.saveRecord) {
                    await backend.saveRecord("onboardingRequests", payload);
                }

                showSuiteToast("Request Sent", "Your onboarding request has been saved. Scholyn admin can review payment and activate this dashboard.");
            }
            catch (error) {
                console.warn("Could not save onboarding request", error);
                showSuiteToast("Request Not Saved", "Please check Firebase rules or try again after configuration.");
            }
        });
    });
}

function collectOnboardingDetails() {
    const form = document.querySelector("[data-onboarding-form]");
    return form ? Object.fromEntries(new FormData(form).entries()) : {};
}

function normalizeOnboardingDetails(accountRole, values, session) {
    const profile = session?.profile || {};
    const details = { ...values };

    Object.keys(details).forEach(key => {
        details[key] = typeof details[key] === "string" ? details[key].trim() : details[key];
    });

    if (accountRole === "school") {
        details.schoolName = details.schoolName || profile.schoolName || session?.displayName || "School";
        details.email = details.email || session?.email || profile.email || "";
        details.city = details.city || profile.city || profile.location || "";
        details.board = details.board || profile.board || "CBSE";
    }

    if (accountRole === "university") {
        details.universityName = details.universityName || profile.universityName || session?.displayName || "University";
        details.email = details.email || session?.email || profile.email || "";
        details.city = details.city || profile.city || profile.location || "";
    }

    if (accountRole === "counselor") {
        details.fullName = details.fullName || profile.fullName || profile.fullname || session?.displayName || "Career Counselor";
        details.email = details.email || session?.email || profile.email || "";
        details.counselorType = String(details.counselorType || profile.counselorType || profile.organizationType || "individual").toLowerCase().includes("school") ? "school" : "individual";
        details.specializations = arrayToField(details.specializations || profile.specializations);
        details.languages = arrayToField(details.languages || profile.languages);
    }

    return details;
}

function mergeOnboardingSession(session, accountRole, details, activate) {
    const now = new Date().toISOString();
    const profile = {
        ...(session?.profile || {}),
        ...details,
        role: session?.role || accountRole,
        displayName: getOnboardingDisplayName(accountRole, details, session),
        updatedAt: now
    };

    if (activate) {
        Object.assign(profile, {
            subscriptionStatus: "premium-active",
            onboardingStatus: "onboarded",
            paymentStatus: "paid",
            isOnboarded: true,
            paymentAmount: getPaymentAmount(accountRole, profile),
            activatedAt: now,
            publicProfile: accountRole === "counselor" ? true : profile.publicProfile
        });
    }
    else {
        profile.subscriptionStatus = profile.subscriptionStatus || "onboarding-required";
        profile.onboardingStatus = profile.onboardingStatus || "details-saved";
    }

    return {
        ...(session || {}),
        role: session?.role || accountRole,
        email: session?.email || profile.email || "",
        displayName: profile.displayName,
        profile,
        needsProfile: false,
        subscriptionStatus: profile.subscriptionStatus,
        onboardingStatus: profile.onboardingStatus,
        paymentStatus: profile.paymentStatus || session?.paymentStatus || "",
        isOnboarded: profile.isOnboarded === true,
        updatedAt: now
    };
}

function getOnboardingDisplayName(accountRole, details, session) {
    if (accountRole === "school") return details.schoolName || session?.displayName || "School";
    if (accountRole === "university") return details.universityName || session?.displayName || "University";
    return details.fullName || details.fullname || session?.displayName || "Career Counselor";
}

function saveDashboardSession(session) {
    if (!session) return;
    localStorage.setItem("scholynPrototypeSession", JSON.stringify(session));
}

function upsertDashboardLocalUser(session) {
    if (!session?.uid) return;

    const users = readDashboardLocalList(SCHOLYN_LOCAL_USERS_KEY);
    const index = users.findIndex(user =>
        user.uid === session.uid ||
        (session.email && String(user.email || "").toLowerCase() === String(session.email).toLowerCase())
    );
    const user = {
        ...(index >= 0 ? users[index] : {}),
        ...session,
        profile: {
            ...(index >= 0 ? users[index].profile || {} : {}),
            ...(session.profile || {})
        },
        updatedAt: new Date().toISOString()
    };

    if (index >= 0) {
        users[index] = user;
    }
    else {
        users.unshift(user);
    }

    localStorage.setItem(SCHOLYN_LOCAL_USERS_KEY, JSON.stringify(users));
}

function readDashboardLocalList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    }
    catch (error) {
        return [];
    }
}

function applyPremiumProfileToStore(store, session, accountRole) {
    if (!store || !session?.uid) return store;

    const profile = session.profile || {};
    const onboarded = profile.isOnboarded === true || session.isOnboarded === true;

    if (accountRole === "school") {
        const existing = store.schools.find(item => item.id === session.uid);
        const school = {
            ...(existing || {}),
            id: session.uid,
            name: profile.schoolName || session.displayName || "School",
            board: profile.board || existing?.board || "CBSE",
            city: profile.city || profile.location || existing?.city || "",
            website: profile.website || existing?.website || "",
            contactPerson: profile.contactPerson || existing?.contactPerson || "",
            expectedStudents: profile.expectedStudents || existing?.expectedStudents || "",
            feeStructure: profile.feeStructure || existing?.feeStructure || "",
            subscription: onboarded ? "Premium Active" : "Premium Pending",
            isOnboarded: onboarded,
            counselorIds: normalizeArray(existing?.counselorIds || [])
        };
        upsertById(store.schools, school);
        store.activeSchoolId = session.uid;
    }

    if (accountRole === "counselor") {
        const school = getOrCreateSchoolByName(store, profile.schoolName || profile.organization || "");
        const existing = store.counselors.find(item => item.id === session.uid);
        const counselor = {
            ...(existing || {}),
            id: session.uid,
            name: profile.fullName || profile.fullname || session.displayName || "Career Counselor",
            email: session.email || profile.email || "",
            type: profile.counselorType === "school" ? "School Counselor" : "Independent Counselor",
            schoolId: school?.id || existing?.schoolId || "",
            organization: profile.organization || profile.schoolName || existing?.organization || "",
            experience: profile.experience || existing?.experience || "",
            specializations: normalizeArray(profile.specializations || existing?.specializations || []),
            languages: normalizeArray(profile.languages || existing?.languages || []),
            sessionFee: profile.sessionFee || existing?.sessionFee || "",
            bio: profile.bio || existing?.bio || "Verified Scholyn counselor profile.",
            canManagePrivateStudents: true,
            subscription: onboarded ? "Premium Active" : "Premium Pending",
            isOnboarded: onboarded,
            publicProfile: onboarded
        };
        upsertById(store.counselors, counselor);
        if (school && !school.counselorIds.includes(counselor.id)) school.counselorIds.push(counselor.id);
        store.activeCounselorId = session.uid;
    }

    if (accountRole === "university") {
        const existing = store.universities.find(item => item.id === session.uid);
        const university = {
            ...(existing || {}),
            id: session.uid,
            name: profile.universityName || session.displayName || "University",
            city: profile.city || profile.location || existing?.city || "",
            website: profile.website || existing?.website || "",
            overview: profile.bio || profile.overview || existing?.overview || "University admissions and outreach profile.",
            programAreas: profile.programAreas || existing?.programAreas || "",
            admissionRoute: profile.admissionRoute || existing?.admissionRoute || "",
            feeRange: profile.feeRange || existing?.feeRange || "",
            subscription: onboarded ? "Premium Active" : "Premium Pending",
            isOnboarded: onboarded
        };
        upsertById(store.universities, university);
        store.activeUniversityId = session.uid;
    }

    return store;
}

async function savePremiumProfileToCloud(accountRole, session) {
    const backend = await waitForScholynFirebase();
    if (!backend || !backend.completeProfile) return;

    try {
        await backend.completeProfile({
            role: session.role || accountRole,
            profile: session.profile || {}
        });
    }
    catch (error) {
        console.warn("Could not update premium profile in Firebase", error);
    }
}

async function saveOnboardingCloudRecord(accountRole, session, status) {
    const backend = await waitForScholynFirebase();
    if (!backend || !backend.saveRecord) return;

    try {
        await backend.saveRecord("onboardingRequests", {
            id: createId("onboarding"),
            requestedRole: accountRole,
            userRole: session?.role || "",
            uid: session?.uid || "",
            email: session?.email || "",
            displayName: session?.displayName || "",
            profile: session?.profile || {},
            status,
            createdAt: new Date().toISOString()
        });
    }
    catch (error) {
        console.warn("Could not save onboarding record", error);
    }
}

function bindDashboardForms(role) {
    document.querySelectorAll("[data-dashboard-form]").forEach(form => {
        form.addEventListener("submit", event => {
            event.preventDefault();
            const store = getStore();
            const values = Object.fromEntries(new FormData(form).entries());
            const type = form.dataset.dashboardForm;
            handleDashboardForm(type, values, store, form);
            saveStore(store);
            showSuiteToast("Saved", "Dashboard data updated successfully.");
            initializeRoleDashboard();
        });
    });
}

function handleDashboardForm(type, values, store, form) {
    const school = getSchool(store, store.activeSchoolId);
    const counselor = getCounselor(store, store.activeCounselorId);
    const university = getUniversity(store, store.activeUniversityId);
    const student = getActiveStudent(store);

    if (type === "link-school") {
        let linkedSchool = store.schools.find(item => item.name.toLowerCase() === values.schoolName.trim().toLowerCase());
        if (!linkedSchool) {
            linkedSchool = {
                id: createId("school"),
                name: values.schoolName.trim(),
                board: "CBSE",
                city: "",
                website: "",
                contactPerson: "",
                subscription: "Premium Pending",
                counselorIds: []
            };
            store.schools.push(linkedSchool);
        }
        student.schoolId = linkedSchool.id;
        const schoolCounselor = store.counselors.find(item => item.schoolId === linkedSchool.id);
        student.counselorId = schoolCounselor ? schoolCounselor.id : "";
    }

    if (type === "student-note") {
        student.personalNotes.push(values.note);
    }

    if (type === "student-counseling-booking") {
        const amount = values.sessionType === "Complete Career Counseling" ? 500 : 100;
        store.counselingBookings.push({
            id: createId("booking"),
            studentId: student.id,
            studentName: student.name,
            schoolId: student.schoolId,
            schoolCode: student.schoolCode,
            sessionType: values.sessionType,
            amount,
            paymentStatus: "Paid",
            status: "Paid - Awaiting Admin Assignment",
            message: values.message,
            createdAt: new Date().toISOString()
        });
        store.payments.push({
            id: createId("payment"),
            studentId: student.id,
            studentName: student.name,
            amount,
            purpose: values.sessionType,
            status: "Paid",
            createdAt: new Date().toISOString()
        });
    }

    if (type === "student-profile") {
        Object.assign(student, {
            name: values.name || student.name,
            email: values.email || "",
            classLevel: values.classLevel || "",
            stream: values.stream || "",
            interests: values.stream ? [values.stream] : student.interests
        });
        syncDashboardSessionProfile({
            displayName: student.name,
            fullName: student.name,
            email: student.email,
            studentClass: student.classLevel,
            classLevel: student.classLevel,
            stream: student.stream,
            interests: student.interests,
            subscriptionStatus: "free"
        });
    }

    if (type === "school-profile") {
        Object.assign(school, values);
        syncDashboardSessionProfile({
            displayName: school.name,
            schoolName: school.name,
            board: school.board,
            city: school.city,
            website: school.website,
            contactPerson: school.contactPerson,
            subscriptionStatus: "premium-active",
            onboardingStatus: "onboarded",
            paymentStatus: "paid",
            isOnboarded: true
        });
    }

    if (type === "counselor-profile") {
        Object.assign(counselor, {
            name: values.name || counselor.name,
            type: values.type || counselor.type || "Career Counselor",
            organization: values.organization || "",
            experience: values.experience || "",
            specializations: normalizeArray(values.specializations),
            languages: normalizeArray(values.languages),
            sessionFee: values.sessionFee || "",
            bio: values.bio || "",
            publicProfile: Boolean(form.querySelector("[name='publicProfile']")?.checked),
            isOnboarded: true,
            subscription: "Premium Active"
        });
        syncDashboardSessionProfile({
            displayName: counselor.name,
            fullName: counselor.name,
            counselorType: counselor.type,
            organization: counselor.organization,
            experience: counselor.experience,
            specializations: counselor.specializations,
            languages: counselor.languages,
            sessionFee: counselor.sessionFee,
            bio: counselor.bio,
            publicProfile: counselor.publicProfile,
            subscriptionStatus: "premium-active",
            onboardingStatus: "onboarded",
            paymentStatus: "paid",
            isOnboarded: true
        });
    }

    if (type === "add-counselor") {
        const newCounselor = {
            id: createId("counselor"),
            name: values.name,
            email: values.email,
            mobile: values.mobile || "",
            type: "School Counselor",
            schoolId: school.id,
            schoolCode: school.schoolCode || "",
            schoolName: school.name,
            canManagePrivateStudents: false,
            publicProfile: false,
            subscription: "School Linked"
        };
        store.counselors.push(newCounselor);
        school.counselorIds.push(newCounselor.id);
    }

    if (type === "add-school-student" || type === "add-private-student") {
        store.students.push({
            id: createId("student"),
            name: values.name,
            email: values.email || "",
            classLevel: values.classLevel || "",
            stream: values.stream || "",
            schoolId: type === "add-school-student" ? school.id : "",
            counselorId: counselor.id,
            interests: values.stream ? [values.stream] : [],
            savedCareers: [],
            savedUniversities: [],
            savedExams: [],
            personalNotes: [],
            psychometricStatus: "Not purchased",
            createdAt: new Date().toISOString().slice(0, 10)
        });
    }

    if (type === "career-fair") {
        store.careerFairs.push({
            id: createId("fair"),
            schoolId: school.id,
            title: values.title,
            dateTime: values.dateTime,
            location: values.location,
            targetStudents: values.targetStudents,
            expectedStudents: values.expectedStudents,
            categories: values.categories,
            participationType: values.participationType,
            slots: values.slots,
            status: "Open"
        });
    }

    if (type === "workshop-request") {
        store.workshopRequests.push({
            id: createId("workshop"),
            schoolId: school.id,
            title: values.title,
            classRange: values.classRange,
            topic: values.topic,
            datePreference: values.datePreference,
            mode: values.mode,
            expectedStudents: values.expectedStudents,
            objective: values.objective,
            status: "Open for proposals"
        });
    }

    if (type === "counselor-note") {
        store.counselorNotes.push({
            id: createId("note"),
            studentId: values.studentId,
            counselorId: counselor.id,
            sessionType: values.sessionType || "Counseling Session",
            sharedWithStudent: Boolean(form.querySelector("[name='sharedWithStudent']")?.checked),
            text: values.text,
            nextAction: values.nextAction || "",
            createdAt: new Date().toISOString().slice(0, 10)
        });
    }

    if (type === "roadmap") {
        store.roadmaps.push({
            id: createId("roadmap"),
            studentId: values.studentId,
            counselorId: counselor.id,
            title: values.title,
            steps: parseDashboardSteps(values.steps),
            status: "In progress"
        });
    }

    if (type === "university-recommendation") {
        store.universityRecommendations.push({
            id: createId("rec"),
            studentId: values.studentId,
            counselorId: counselor.id,
            university: values.university,
            program: values.program,
            reason: values.reason
        });
    }

    if (type === "followup") {
        store.followups.push({
            id: createId("followup"),
            studentId: values.studentId,
            counselorId: counselor.id,
            task: values.task,
            dueDate: values.dueDate || "",
            status: "Pending"
        });
    }

    if (type === "university-profile") {
        Object.assign(university, values);
        syncDashboardSessionProfile({
            displayName: university.name,
            universityName: university.name,
            city: university.city,
            website: university.website,
            overview: university.overview,
            subscriptionStatus: "premium-active",
            onboardingStatus: "onboarded",
            paymentStatus: "paid",
            isOnboarded: true
        });
    }

    if (type === "program") {
        store.programs.push({
            id: createId("program"),
            universityId: university.id,
            name: values.name,
            level: values.level,
            eligibility: values.eligibility,
            fees: values.fees,
            duration: values.duration
        });
    }

    if (type === "workshop-proposal" || type === "workshop-idea") {
        const request = values.requestId ? store.workshopRequests.find(item => item.id === values.requestId) : null;
        store.workshopProposals.push({
            id: createId("proposal"),
            universityId: university.id,
            schoolId: request ? request.schoolId : "",
            requestId: request ? request.id : "",
            title: values.title,
            suitableClasses: values.suitableClasses,
            duration: values.duration,
            mode: values.mode,
            speaker: values.speaker,
            outcome: values.outcome,
            status: request ? "Pending" : "Published idea"
        });
    }

    if (type === "broadcast") {
        store.broadcasts.push({
            id: createId("broadcast"),
            universityId: university.id,
            title: values.title,
            dateTime: values.dateTime,
            audience: values.audience,
            status: "Published"
        });
    }
}

function syncDashboardSessionProfile(profileUpdates) {
    const session = readDashboardSession();
    if (!session?.uid) return;

    const updatedSession = {
        ...session,
        displayName: profileUpdates.displayName || session.displayName,
        subscriptionStatus: profileUpdates.subscriptionStatus || session.subscriptionStatus,
        onboardingStatus: profileUpdates.onboardingStatus || session.onboardingStatus,
        paymentStatus: profileUpdates.paymentStatus || session.paymentStatus,
        isOnboarded: profileUpdates.isOnboarded === true || session.isOnboarded === true,
        profile: {
            ...(session.profile || {}),
            ...profileUpdates,
            updatedAt: new Date().toISOString()
        }
    };

    saveDashboardSession(updatedSession);
    upsertDashboardLocalUser(updatedSession);

    waitForScholynFirebase()
        .then(backend => {
            if (backend?.completeProfile) {
                return backend.completeProfile({
                    role: updatedSession.role,
                    profile: updatedSession.profile
                });
            }
            return null;
        })
        .catch(error => {
            console.warn("Could not sync dashboard profile", error);
        });
}

function parseDashboardSteps(value) {
    return String(value || "")
        .split(/[,\n]+/)
        .map(step => step.trim())
        .filter(Boolean);
}

function bindDashboardButtons(role) {
    document.querySelectorAll("[data-dashboard-action]").forEach(button => {
        button.addEventListener("click", event => {
            event.preventDefault();
            const store = getStore();
            const action = button.dataset.dashboardAction;
            const id = button.dataset.id;

            if (action === "approve-school") {
                const school = getSchool(store, id);
                if (school) {
                    school.approvalStatus = "Approved";
                    school.schoolCode = school.schoolCode || generateSchoolCode(store);
                    school.subscription = Number(school.careerFairCount || 0) >= 1
                        ? "Free next year earned through Scholyn Career Fair"
                        : "Career Fair condition active";
                    school.approvedAt = new Date().toISOString();
                }
            }

            if (action === "reject-school") {
                const school = getSchool(store, id);
                if (school) {
                    school.approvalStatus = "Rejected";
                    school.subscription = "Not Active";
                }
            }

            if (action === "apply-fair") {
                const university = getUniversity(store, store.activeUniversityId);
                const exists = store.fairApplications.some(app => app.fairId === id && app.universityId === university.id);
                if (!exists) {
                    store.fairApplications.push({
                        id: createId("fairapp"),
                        fairId: id,
                        universityId: university.id,
                        message: `${university.name} wants to participate.`,
                        status: "Pending"
                    });
                }
            }

            if (action === "approve-application" || action === "reject-application") {
                const app = store.fairApplications.find(item => item.id === id);
                if (app) app.status = action === "approve-application" ? "Approved" : "Rejected";
            }

            if (action === "approve-proposal" || action === "reject-proposal") {
                const proposal = store.workshopProposals.find(item => item.id === id);
                if (proposal) proposal.status = action === "approve-proposal" ? "Accepted" : "Rejected";
            }

            if (action === "mark-fair-full") {
                const fair = store.careerFairs.find(item => item.id === id);
                if (fair) fair.status = "Closed";
            }

            if (action === "mark-career-fair-completed") {
                const fair = store.careerFairs.find(item => item.id === id);
                const school = fair ? getSchool(store, fair.schoolId) : null;
                if (fair) fair.status = "Completed";
                if (school) {
                    school.careerFairCount = Number(school.careerFairCount || 0) + 1;
                    school.subscription = "Free next year earned through Scholyn Career Fair";
                    school.freeNextYearEligible = true;
                }
            }

            if (action === "request-workshop-idea") {
                const proposal = store.workshopProposals.find(item => item.id === id);
                const school = getSchool(store, store.activeSchoolId);
                if (proposal && school) {
                    store.workshopRequests.push({
                        id: createId("workshop"),
                        schoolId: school.id,
                        universityId: proposal.universityId || "",
                        sourceProposalId: proposal.id,
                        title: `Request: ${proposal.title}`,
                        classRange: proposal.suitableClasses || "",
                        topic: proposal.outcome || proposal.title,
                        datePreference: "To be discussed",
                        mode: proposal.mode || "Flexible",
                        expectedStudents: "",
                        objective: `School requested this published university workshop from ${getUniversity(store, proposal.universityId).name}.`,
                        status: "Requested from university"
                    });
                }
            }

            if (action === "message-university") {
                const university = getUniversity(store, id);
                store.broadcasts.push({
                    id: createId("message"),
                    universityId: university.id,
                    title: `School message requested for ${university.name}`,
                    dateTime: new Date().toISOString().slice(0, 10),
                    audience: "School follow-up",
                    status: "Message requested"
                });
            }

            saveStore(store);
            showSuiteToast("Updated", "Status changed successfully.");
            initializeRoleDashboard();
        });
    });
}

function initializeSuiteSearch() {
    document.querySelectorAll("[data-suite-search]").forEach(input => {
        const wrapper = input.closest(".suite-search");
        let button = wrapper ? wrapper.querySelector("[data-suite-search-submit]") : null;

        if (wrapper && !button) {
            button = document.createElement("button");
            button.type = "button";
            button.className = "suite-search-submit";
            button.dataset.suiteSearchSubmit = "true";
            button.setAttribute("aria-label", "Search dashboard");
            button.innerHTML = '<i class="bi bi-arrow-return-left"></i>';
            wrapper.appendChild(button);
        }

        if (input.dataset.suiteSearchBound === "true") {
            runSuiteSearch(input, false);
            return;
        }

        input.dataset.suiteSearchBound = "true";

        input.addEventListener("input", () => runSuiteSearch(input, false));
        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                runSuiteSearch(input, true);
            }
        });

        if (button) {
            button.addEventListener("click", event => {
                event.preventDefault();
                input.focus();
                runSuiteSearch(input, true);
            });
        }

        runSuiteSearch(input, false);
    });
}

function runSuiteSearch(input, shouldScroll) {
    const query = input.value.trim().toLowerCase();
    const targets = getSuiteSearchTargets();
    let visibleCount = 0;

    targets.forEach(item => {
        const text = (item.dataset.searchItem || item.textContent || "").toLowerCase();
        const isVisible = !query || text.includes(query);
        item.hidden = !isVisible;

        if (isVisible) visibleCount += 1;
    });

    const empty = ensureSuiteSearchEmpty();
    empty.classList.toggle("show", Boolean(query) && visibleCount === 0);

    if (shouldScroll && query) {
        const target = targets.find(item => !item.hidden) || empty;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

function getSuiteSearchTargets() {
    return Array.from(document.querySelectorAll(".suite-card, .suite-row, [data-search-item]"))
        .filter((item, index, all) =>
            all.indexOf(item) === index &&
            !item.closest(".suite-hero") &&
            !item.closest(".suite-sidebar")
        );
}

function ensureSuiteSearchEmpty() {
    let empty = document.getElementById("suiteSearchEmpty");

    if (!empty) {
        empty = document.createElement("div");
        empty.id = "suiteSearchEmpty";
        empty.className = "suite-search-empty";
        empty.textContent = "No matching dashboard records found. Try a student name, program, fair, workshop, exam or task keyword.";

        const firstSection = document.querySelector(".suite-content .suite-section");
        const content = document.querySelector(".suite-content");

        if (firstSection && content) {
            content.insertBefore(empty, firstSection);
        }
        else if (content) {
            content.appendChild(empty);
        }
    }

    return empty;
}

function initializeSuiteTabs() {
    document.querySelectorAll("[data-tab-filter]").forEach(button => {
        button.addEventListener("click", () => {
            const group = button.closest("[data-tab-group]");
            const filter = button.dataset.tabFilter;

            if (!group) return;

            group.querySelectorAll("[data-tab-filter]").forEach(tab => {
                tab.classList.toggle("active", tab === button);
            });

            const target = document.querySelector(group.dataset.tabTarget);

            if (!target) return;

            target.querySelectorAll("[data-category]").forEach(item => {
                item.hidden = filter !== "all" && item.dataset.category !== filter;
            });
        });
    });
}

function initializeSuiteActions() {
    document.querySelectorAll("[data-suite-action]").forEach(action => {
        action.addEventListener("click", event => {
            event.preventDefault();
            showSuiteToast(
                action.dataset.suiteAction,
                action.dataset.suiteMessage || "This premium action is ready for backend connection."
            );
        });
    });
}

function showSuiteToast(title, message) {
    let toast = document.querySelector(".suite-modal-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.className = "suite-modal-toast";
        document.body.appendChild(toast);
    }

    toast.innerHTML = `<strong>${escapeHTML(title)}</strong><span>${escapeHTML(message)}</span>`;
    toast.classList.add("show");

    window.clearTimeout(showSuiteToast.timer);
    showSuiteToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3200);
}

function getActiveStudent(store) {
    return getStudent(store, store.activeStudentId) || store.students[0];
}

function getStudent(store, id) {
    return store.students.find(student => student.id === id) || { name: "Student" };
}

function getSchool(store, id) {
    return store.schools.find(school => school.id === id) || null;
}

function getSchoolByCode(store, code) {
    const normalized = String(code || "").trim().toUpperCase();
    if (!normalized) return null;
    return store.schools.find(school => String(school.schoolCode || "").trim().toUpperCase() === normalized) || null;
}

function getCounselor(store, id) {
    return store.counselors.find(counselor => counselor.id === id) || store.counselors[0];
}

function getUniversity(store, id) {
    return store.universities.find(university => university.id === id) || store.universities[0];
}

function getFair(store, id) {
    return store.careerFairs.find(fair => fair.id === id) || { title: "Career Fair" };
}

function getSchoolStudents(store, schoolId) {
    return store.students.filter(student => student.schoolId === schoolId);
}

function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
}

function generateSchoolCode(store) {
    let code = "";
    do {
        code = `SCH-${Math.floor(1000 + Math.random() * 9000)}`;
    } while ((store.schools || []).some(school => String(school.schoolCode || "").toUpperCase() === code));
    return code;
}

function slugifyDashboardId(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || createId("item");
}

function queueDashboardCloudSync() {
    window.setTimeout(syncDashboardFromCloud, 0);
}

async function syncDashboardFromCloud() {
    if (dashboardCloudSyncStarted) return;

    const backend = await waitForScholynFirebase();
    if (!backend || !backend.isEnabled || !backend.isEnabled()) return;

    dashboardCloudSyncStarted = true;

    try {
        const cloudStore = await backend.getDashboardStore();

        if (cloudStore && Array.isArray(cloudStore.schools) && Array.isArray(cloudStore.students)) {
            const normalized = applySessionToStore(
                normalizeStore(cloudStore, getDefaultStore()),
                readDashboardSession()
            );
            localStorage.setItem(SCHOLYN_STORE_KEY, JSON.stringify(normalized));
            initializeRoleDashboard();
            return;
        }

        await backend.saveDashboardStore(getStore());
    }
    catch (error) {
        console.warn("Dashboard cloud sync failed", error);
    }
}

function saveStoreToCloud(store) {
    const backend = window.ScholynFirebase;
    if (!backend || !backend.isEnabled || !backend.isEnabled()) return;

    const session = readDashboardSession();
    if (session?.role === "student") return;

    backend.saveDashboardStore(store).catch(error => {
        console.warn("Could not save dashboard store to Firebase", error);
    });
}

async function waitForScholynFirebase() {
    if (window.ScholynFirebase) return window.ScholynFirebase;

    return new Promise(resolve => {
        const timeout = window.setTimeout(() => resolve(window.ScholynFirebase), 1200);
        window.addEventListener("scholyn-firebase-ready", () => {
            window.clearTimeout(timeout);
            resolve(window.ScholynFirebase);
        }, { once: true });
    });
}

function studentSelect(students) {
    if (!students.length) {
        return `<select name="studentId" required disabled><option value="">Add a student first</option></select>`;
    }

    return `<select name="studentId" required>${students.map(student => `<option value="${escapeAttribute(student.id)}">${escapeHTML(student.name)} - ${escapeHTML(student.classLevel || "Student")}</option>`).join("")}</select>`;
}

function workshopRequestSelect(requests) {
    return `<select name="requestId">${requests.map(request => `<option value="${escapeAttribute(request.id)}">${escapeHTML(request.title)}</option>`).join("")}</select>`;
}

function renderStudentRow(student) {
    return `<div class="suite-row" data-search-item="${escapeAttribute([student.name, student.email, student.classLevel, student.stream].join(" "))}"><strong>${escapeHTML(student.name)}</strong><span>${escapeHTML(student.classLevel || "-")}</span><span>${escapeHTML(student.stream || "-")}</span><span class="suite-pill blue">${escapeHTML(student.psychometricStatus || "Not purchased")}</span></div>`;
}

function renderPendingSchoolRow(school) {
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([school.name, school.principalName, school.email, school.mobile, school.address].join(" "))}">
            <strong>${escapeHTML(school.name || "School")}</strong>
            <span>${escapeHTML(school.principalName || "Principal not added")}</span>
            <span>${escapeHTML(school.mobile || school.email || "Contact not added")}</span>
            <span>
                <button data-dashboard-action="approve-school" data-id="${escapeAttribute(school.id)}">Approve & Generate Code</button>
                <button data-dashboard-action="reject-school" data-id="${escapeAttribute(school.id)}">Reject</button>
            </span>
        </div>
    `;
}

function renderAdminSchoolRow(school) {
    const freeNextYear = Number(school.careerFairCount || 0) >= 1;
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([school.name, school.schoolCode, school.subscription, school.approvalStatus].join(" "))}">
            <strong>${escapeHTML(school.name || "School")}</strong>
            <span>${escapeHTML(school.schoolCode || "Code pending")}</span>
            <span>${escapeHTML(freeNextYear ? "Free next year earned" : (school.subscription || "Annual fee if no career fair"))}</span>
            <span class="suite-pill ${freeNextYear ? "" : "gold"}">${escapeHTML(school.approvalStatus || "Approved")}</span>
        </div>
    `;
}

function renderAdminUserRow(user, roleLabel) {
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([user.name, user.email, user.mobile, user.schoolCode, roleLabel].join(" "))}">
            <strong>${escapeHTML(user.name || roleLabel)}</strong>
            <span>${escapeHTML(user.schoolCode || "No code")}</span>
            <span>${escapeHTML(user.email || user.mobile || "Contact not added")}</span>
            <span class="suite-pill blue">${escapeHTML(roleLabel)}</span>
        </div>
    `;
}

function renderAdminFairRow(fair, store) {
    const school = getSchool(store, fair.schoolId);
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([fair.title, fair.status, school?.name].join(" "))}">
            <strong>${escapeHTML(fair.title || "Career Fair")}</strong>
            <span>${escapeHTML(school?.name || "School")}</span>
            <span>${escapeHTML(fair.status || "Open")}</span>
            <span><button data-dashboard-action="mark-career-fair-completed" data-id="${escapeAttribute(fair.id)}">Mark Completed</button></span>
        </div>
    `;
}

function renderAdminWorkshopRow(request, store) {
    const school = getSchool(store, request.schoolId);
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([request.title, request.topic, request.status, school?.name].join(" "))}">
            <strong>${escapeHTML(request.title || "Workshop")}</strong>
            <span>${escapeHTML(school?.name || "School")}</span>
            <span>${escapeHTML(request.status || "Open")}</span>
            <span class="suite-pill blue">${escapeHTML(request.mode || "Mode")}</span>
        </div>
    `;
}

function renderStudentBookingRow(booking) {
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([booking.sessionType, booking.status, booking.message].join(" "))}">
            <strong>${escapeHTML(booking.sessionType || "Counseling")}</strong>
            <span>Rs ${escapeHTML(String(booking.amount || 0))}</span>
            <span>${escapeHTML(booking.paymentStatus || "Pending")}</span>
            <span class="suite-pill gold">${escapeHTML(booking.status || "Requested")}</span>
        </div>
    `;
}

function renderStudentBookingCard(booking) {
    return `
        <article class="suite-card" data-search-item="${escapeAttribute([booking.sessionType, booking.status, booking.message].join(" "))}">
            <div class="suite-card-icon"><i class="bi bi-calendar2-check"></i></div>
            <h3>${escapeHTML(booking.sessionType || "Counseling Request")}</h3>
            <p>${escapeHTML(booking.message || "Session request")}</p>
            <span class="suite-pill gold">${escapeHTML(booking.status || "Requested")}</span>
        </article>
    `;
}

function renderCounselorRow(counselor) {
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([counselor.name, counselor.email, counselor.type, counselor.organization].join(" "))}">
            <strong>${escapeHTML(counselor.name || "Counselor")}</strong>
            <span>${escapeHTML(counselor.email || "No email")}</span>
            <span>${escapeHTML(counselor.type || "School Counselor")}</span>
            <span class="suite-pill ${counselor.publicProfile ? "" : "blue"}">${escapeHTML(counselor.publicProfile ? "Public" : "Workspace")}</span>
        </div>
    `;
}

function renderProgramRow(program) {
    return `
        <div class="suite-row" data-search-item="${escapeAttribute([program.name, program.level, program.eligibility, program.fees, program.duration].join(" "))}">
            <strong>${escapeHTML(program.name || "Program")}</strong>
            <span>${escapeHTML(program.level || "Level")}</span>
            <span>${escapeHTML(program.duration || "Duration not set")}</span>
            <span class="suite-pill blue">${escapeHTML(program.fees || "Fees not set")}</span>
        </div>
    `;
}

function renderCounselorStudentRow(student, store) {
    const noteCount = store.counselorNotes.filter(note => note.studentId === student.id).length;
    const roadmapCount = store.roadmaps.filter(roadmap => roadmap.studentId === student.id).length;

    return `
        <div class="suite-row suite-row-rich" data-search-item="${escapeAttribute([student.name, student.email, student.classLevel, student.stream, student.interests].join(" "))}">
            <strong>${escapeHTML(student.name)}</strong>
            <span>${escapeHTML(student.email || "No email")}</span>
            <span>${escapeHTML(student.classLevel || "Class not set")} | ${escapeHTML(student.stream || "Interest not set")}</span>
            <span class="suite-pill blue">${noteCount} notes</span>
            <span class="suite-pill">${roadmapCount} roadmaps</span>
        </div>
    `;
}

function renderCounselorNoteCard(note, store) {
    const student = getStudent(store, note.studentId);

    return `
        <article class="suite-card workspace-record-card" data-search-item="${escapeAttribute([student.name, note.sessionType, note.text, note.nextAction].join(" "))}">
            <div class="suite-card-icon"><i class="bi bi-chat-square-text"></i></div>
            <h3>${escapeHTML(student.name)}</h3>
            <p>${escapeHTML(note.text)}</p>
            <div class="workspace-chip-row">
                <span>${escapeHTML(note.sessionType || "Counseling Session")}</span>
                <span>${escapeHTML(note.createdAt || "Today")}</span>
                <span>${escapeHTML(note.sharedWithStudent ? "Shared" : "Private")}</span>
            </div>
            ${note.nextAction ? `<p><strong>Next:</strong> ${escapeHTML(note.nextAction)}</p>` : ""}
        </article>
    `;
}

function renderRecommendationCard(rec, store) {
    const student = getStudent(store, rec.studentId);

    return `
        <article class="suite-card workspace-record-card" data-search-item="${escapeAttribute([student.name, rec.university, rec.program, rec.reason].join(" "))}">
            <div class="suite-card-icon"><i class="bi bi-bank"></i></div>
            <h3>${escapeHTML(rec.university)}</h3>
            <p>${escapeHTML(student.name)} - ${escapeHTML(rec.program)}</p>
            <p>${escapeHTML(rec.reason)}</p>
        </article>
    `;
}

function renderFollowupCard(item, store) {
    const student = getStudent(store, item.studentId);

    return `
        <article class="suite-card workspace-record-card" data-search-item="${escapeAttribute([student.name, item.task, item.status, item.dueDate].join(" "))}">
            <div class="suite-card-icon"><i class="bi bi-calendar-check"></i></div>
            <h3>${escapeHTML(student.name)}</h3>
            <p>${escapeHTML(item.task)}</p>
            <div class="workspace-chip-row">
                <span>${escapeHTML(item.dueDate || "No due date")}</span>
                <span>${escapeHTML(item.status || "Pending")}</span>
            </div>
        </article>
    `;
}

function renderSavedCareerCard(career) {
    const href = career.url || (career.domainId && career.id
        ? `../careers/details.html?domain=${encodeURIComponent(career.domainId)}&career=${encodeURIComponent(career.id)}`
        : "../careers/index.html");

    return `
        <article class="suite-card" data-search-item="${escapeAttribute([career.name, career.domainName].join(" "))}">
            <div class="suite-card-icon"><i class="bi bi-bookmark-check-fill"></i></div>
            <h3>${escapeHTML(career.name)}</h3>
            <p>${escapeHTML(career.domainName || "Saved career profile")}</p>
            <a href="${escapeAttribute(href)}">Open Career <i class="bi bi-arrow-right"></i></a>
        </article>
    `;
}

function renderApplicationRow(app, store) {
    const fair = getFair(store, app.fairId);
    const university = getUniversity(store, app.universityId);
    return `<div class="suite-row"><strong>${escapeHTML(university.name)}</strong><span>${escapeHTML(fair.title)}</span><span class="suite-pill ${app.status === "Approved" ? "" : "gold"}">${escapeHTML(app.status)}</span><span><button data-dashboard-action="approve-application" data-id="${escapeAttribute(app.id)}">Approve</button> <button data-dashboard-action="reject-application" data-id="${escapeAttribute(app.id)}">Reject</button></span></div>`;
}

function renderProposalRow(proposal, store) {
    const university = getUniversity(store, proposal.universityId);
    return `<div class="suite-row"><strong>${escapeHTML(proposal.title)}</strong><span>${escapeHTML(university.name)}</span><span class="suite-pill ${proposal.status === "Accepted" ? "" : "gold"}">${escapeHTML(proposal.status)}</span><span><button data-dashboard-action="approve-proposal" data-id="${escapeAttribute(proposal.id)}">Accept</button> <button data-dashboard-action="reject-proposal" data-id="${escapeAttribute(proposal.id)}">Reject</button></span></div>`;
}

function renderRoadmapCard(roadmap) {
    return `<article class="suite-card"><div class="suite-card-icon"><i class="bi bi-map-fill"></i></div><h3>${escapeHTML(roadmap.title)}</h3><p>${roadmap.steps.map(escapeHTML).join(" -> ")}</p><span class="suite-pill blue">${escapeHTML(roadmap.status)}</span></article>`;
}

function renderSimpleList(items, icon, empty) {
    if (!items.length) return emptyCard(empty);
    return items.map(item => infoCard("Note", item, icon)).join("");
}

function infoCard(title, text, icon) {
    return `<article class="suite-card"><div class="suite-card-icon"><i class="bi ${escapeAttribute(icon)}"></i></div><h3>${escapeHTML(title)}</h3><p>${escapeHTML(text)}</p></article>`;
}

function emptyCard(message) {
    return `<article class="suite-card"><div class="suite-card-icon"><i class="bi bi-inbox"></i></div><h3>No data yet</h3><p>${escapeHTML(message)}</p></article>`;
}

function emptyRow(message) {
    return `<div class="suite-row"><strong>${escapeHTML(message)}</strong><span>-</span><span>-</span><span>-</span></div>`;
}

function escapeHTML(value) {
    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
    return escapeHTML(value).replace(/`/g, "&#096;");
}
