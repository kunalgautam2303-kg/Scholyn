/* ==========================================================
   Scholyn
   Counselor Directory
========================================================== */

"use strict";

const COUNSELOR_MESSAGE_KEY = "scholynCounselorMessages.v1";
const COUNSELOR_BOOKING_KEY = "scholynCounselorBookings.v1";
const EXPERTS_DASHBOARD_STORE_KEY = "scholynDashboardStore.v1";
const EXPERTS_LOCAL_USERS_KEY = "scholynAuthUsers.v1";

let counselorDirectory = [];
let activeFilter = "All";

document.addEventListener("DOMContentLoaded", initializeCounselorDirectory);

async function initializeCounselorDirectory() {
    try {
        renderExpertsSessionActions();
        const data = await loadCounselors();
        counselorDirectory = mergeCounselorSources(Array.isArray(data.counselors) ? data.counselors : []);
        renderCounselorFilters();
        renderCounselors(counselorDirectory);
        bindCounselorSearch();
        bindExpertModal();
    } catch (error) {
        console.error(error);
        renderCounselorError();
    }
}

async function renderExpertsSessionActions() {
    const target = document.getElementById("expertsSessionActions");
    if (!target) return;

    const backend = await waitForScholynFirebase();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readSession();

    if (!session) {
        target.innerHTML = `
            <a class="experts-login" href="../auth/login.html">
                <i class="bi bi-box-arrow-in-right"></i>
                Login
            </a>
        `;
        return;
    }

    target.innerHTML = `
        <span class="experts-session-chip">
            <i class="bi bi-person-circle"></i>
            ${escapeHTML(session.displayName || session.email || "Account")}
        </span>
        <button class="experts-logout" type="button">
            <i class="bi bi-box-arrow-right"></i>
            Logout
        </button>
    `;

    target.querySelector(".experts-logout")?.addEventListener("click", async () => {
        try {
            if (backend?.signOut) {
                await backend.signOut();
            }
        }
        catch (error) {
            console.warn("Could not sign out", error);
        }

        localStorage.removeItem("scholynPrototypeSession");
        window.location.href = "../index.html";
    });
}

async function loadCounselors() {
    const response = await fetch("../data/counselors.json", { cache: "no-store" });

    if (!response.ok) {
        throw new Error(`Unable to load counselors: ${response.status}`);
    }

    return response.json();
}

function mergeCounselorSources(staticCounselors) {
    const merged = [...staticCounselors];
    const seen = new Set(merged.map(item => item.id));

    getOnboardedCounselorsFromStore().forEach(counselor => {
        if (!counselor.id || seen.has(counselor.id)) return;
        seen.add(counselor.id);
        merged.unshift(counselor);
    });

    getOnboardedCounselorsFromUsers().forEach(counselor => {
        if (!counselor.id || seen.has(counselor.id)) return;
        seen.add(counselor.id);
        merged.unshift(counselor);
    });

    const sessionCounselor = getOnboardedCounselorFromSession();
    if (sessionCounselor && !seen.has(sessionCounselor.id)) {
        merged.unshift(sessionCounselor);
    }

    return merged;
}

function getOnboardedCounselorsFromStore() {
    const store = readLocalObject(EXPERTS_DASHBOARD_STORE_KEY);
    if (!store || !Array.isArray(store.counselors)) return [];

    return store.counselors
        .filter(counselor => counselor.publicProfile === true || counselor.isOnboarded === true)
        .map(counselor => normalizePublicCounselor({
            id: counselor.id,
            name: counselor.name,
            email: counselor.email,
            title: counselor.type,
            organization: counselor.organization || getSchoolNameFromStore(store, counselor.schoolId),
            specializations: counselor.specializations,
            languages: counselor.languages,
            experience: counselor.experience,
            fee: counselor.sessionFee,
            bio: counselor.bio
        }));
}

function getOnboardedCounselorsFromUsers() {
    return readLocalList(EXPERTS_LOCAL_USERS_KEY)
        .filter(user => user.role === "counselor")
        .filter(user => isOnboardedProfile(user.profile || user))
        .map(user => normalizePublicCounselor({
            id: user.uid,
            name: user.profile?.fullName || user.profile?.fullname || user.displayName,
            email: user.email || user.profile?.email,
            title: user.profile?.counselorType === "school" ? "School Career Counselor" : "Independent Career Counselor",
            organization: user.profile?.organization || user.profile?.schoolName,
            specializations: user.profile?.specializations,
            languages: user.profile?.languages,
            experience: user.profile?.experience,
            fee: user.profile?.sessionFee,
            bio: user.profile?.bio
        }));
}

function getOnboardedCounselorFromSession() {
    const session = readSession();
    if (session?.role !== "counselor" || !isOnboardedProfile(session.profile || session)) return null;

    return normalizePublicCounselor({
        id: session.uid,
        name: session.profile?.fullName || session.profile?.fullname || session.displayName,
        email: session.email || session.profile?.email,
        title: session.profile?.counselorType === "school" ? "School Career Counselor" : "Independent Career Counselor",
        organization: session.profile?.organization || session.profile?.schoolName,
        specializations: session.profile?.specializations,
        languages: session.profile?.languages,
        experience: session.profile?.experience,
        fee: session.profile?.sessionFee,
        bio: session.profile?.bio
    });
}

function normalizePublicCounselor(source) {
    const specializations = normalizeArray(source.specializations);
    const languages = normalizeArray(source.languages);

    return {
        id: source.id || slugifyExpertId(source.email || source.name),
        name: source.name || "Scholyn Counselor",
        title: source.title || "Career Counselor",
        organization: source.organization || "Scholyn Counselor Network",
        bio: source.bio || "Verified Scholyn counselor profile for career guidance, student planning and family counseling sessions.",
        rating: "New",
        sessions: source.experience || "New",
        nextSlot: "Request slot",
        fee: source.fee || "Scholyn session",
        mode: "In-app / Online",
        classes: ["IX", "X", "XI", "XII"],
        specializations: specializations.length ? specializations : ["Career Assessment", "Stream Selection", "College Planning"],
        exams: specializations.filter(item => /jee|neet|cuet|clat|nift|uceed/i.test(item)),
        languages: languages.length ? languages : ["English", "Hindi"]
    };
}

function isOnboardedProfile(profile) {
    const status = String(profile?.subscriptionStatus || "").toLowerCase();
    const onboarding = String(profile?.onboardingStatus || "").toLowerCase();
    const payment = String(profile?.paymentStatus || "").toLowerCase();
    return (status === "premium-active" || status === "active") && (
        onboarding === "onboarded" ||
        payment === "paid" ||
        profile?.isOnboarded === true ||
        profile?.publicProfile === true
    );
}

function getSchoolNameFromStore(store, schoolId) {
    return store.schools?.find(school => school.id === schoolId)?.name || "";
}

function normalizeArray(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    if (typeof value === "string" && value.trim()) {
        return value.split(",").map(item => item.trim()).filter(Boolean);
    }
    return [];
}

function readLocalObject(key) {
    try {
        return JSON.parse(localStorage.getItem(key) || "null");
    }
    catch (error) {
        return null;
    }
}

function readLocalList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    }
    catch (error) {
        return [];
    }
}

function slugifyExpertId(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `counselor-${Date.now()}`;
}

function renderCounselorFilters() {
    const target = document.getElementById("counselorFilters");
    if (!target) return;

    const domains = Array.from(new Set(counselorDirectory.flatMap(counselor => counselor.specializations || []))).slice(0, 7);
    const filters = ["All", ...domains];

    target.innerHTML = filters.map(filter => `
        <button type="button" class="${filter === activeFilter ? "active" : ""}" data-filter="${escapeAttribute(filter)}">
            ${escapeHTML(filter)}
        </button>
    `).join("");

    target.querySelectorAll("button").forEach(button => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter || "All";
            renderCounselorFilters();
            runCounselorFilter();
        });
    });
}

function renderCounselors(counselors) {
    const grid = document.getElementById("counselorGrid");
    if (!grid) return;

    setText("counselorCount", counselorDirectory.length);

    if (!counselors.length) {
        grid.innerHTML = `
            <div class="experts-empty">
                <i class="bi bi-search"></i>
                <h3>No counselors found.</h3>
                <p>Try another specialization, exam or class level.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = counselors.map(counselor => `
        <article class="expert-card"
                 data-search-text="${escapeAttribute(getCounselorSearchText(counselor))}">
            <div class="expert-card-head">
                <div class="expert-avatar">${escapeHTML(getInitials(counselor.name))}</div>
                <div>
                    <h3>${escapeHTML(counselor.name)}</h3>
                    <small>${escapeHTML(counselor.title)} - ${escapeHTML(counselor.organization)}</small>
                </div>
            </div>
            <p>${escapeHTML(counselor.bio)}</p>
            <div class="expert-meta">
                <div><strong>${escapeHTML(counselor.rating)}</strong><span>Rating</span></div>
                <div><strong>${escapeHTML(counselor.sessions)}</strong><span>Sessions</span></div>
                <div><strong>${escapeHTML(counselor.nextSlot)}</strong><span>Next slot</span></div>
            </div>
            <div class="expert-tags">
                ${(counselor.specializations || []).slice(0, 5).map(item => `<span>${escapeHTML(item)}</span>`).join("")}
                ${(counselor.languages || []).slice(0, 2).map(item => `<span>${escapeHTML(item)}</span>`).join("")}
            </div>
            <div class="expert-actions">
                <button type="button" data-action="message" data-counselor-id="${escapeAttribute(counselor.id)}">
                    <i class="bi bi-chat-dots"></i> Message in App
                </button>
                <button type="button" data-action="appointment" data-counselor-id="${escapeAttribute(counselor.id)}">
                    <i class="bi bi-calendar-check"></i> Book Appointment
                </button>
                <button type="button" data-action="guidance" data-counselor-id="${escapeAttribute(counselor.id)}">
                    <i class="bi bi-compass"></i> Book Career Guidance Session
                </button>
            </div>
        </article>
    `).join("");

    grid.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => openExpertModal(button.dataset.counselorId, button.dataset.action));
    });
}

function bindCounselorSearch() {
    const input = document.getElementById("counselorSearch");
    if (!input) return;

    input.addEventListener("input", runCounselorFilter);
}

function runCounselorFilter() {
    const query = (document.getElementById("counselorSearch")?.value || "").trim().toLowerCase();
    const filtered = counselorDirectory.filter(counselor => {
        const matchesFilter = activeFilter === "All" || (counselor.specializations || []).includes(activeFilter);
        const matchesQuery = !query || getCounselorSearchText(counselor).includes(query);
        return matchesFilter && matchesQuery;
    });

    renderCounselors(filtered);
}

function bindExpertModal() {
    const modal = document.getElementById("expertModal");
    const close = document.getElementById("expertModalClose");
    const form = document.getElementById("expertActionForm");

    if (close && modal) {
        close.addEventListener("click", () => {
            modal.hidden = true;
        });
    }

    if (modal) {
        modal.addEventListener("click", event => {
            if (event.target === modal) modal.hidden = true;
        });
    }

    if (form) {
        form.addEventListener("submit", event => {
            event.preventDefault();
            submitExpertRequest();
        });
    }
}

function openExpertModal(counselorId, actionType) {
    const counselor = counselorDirectory.find(item => item.id === counselorId);
    const modal = document.getElementById("expertModal");
    if (!counselor || !modal) return;

    const labels = {
        message: {
            eyebrow: "In-app message",
            title: `Message ${counselor.name}`,
            text: "Write your question. The request will be saved for counselor follow-up."
        },
        appointment: {
            eyebrow: "Quick appointment",
            title: `Book an appointment with ${counselor.name}`,
            text: "Request a short appointment for availability, fitment and next-step discussion."
        },
        guidance: {
            eyebrow: "Career guidance session",
            title: `Book a career guidance session with ${counselor.name}`,
            text: "Request a full guidance session for stream choice, career planning, exams, colleges or roadmap support."
        }
    };

    const copy = labels[actionType] || labels.message;
    setText("modalEyebrow", copy.eyebrow);
    setText("modalTitle", copy.title);
    setText("modalText", copy.text);
    setValue("modalCounselorId", counselorId);
    setValue("modalActionType", actionType);
    setValue("preferredSlot", counselor.nextSlot || "");
    setValue("studentMessage", "");

    modal.hidden = false;
    document.getElementById("studentName")?.focus();
}

async function submitExpertRequest() {
    const counselorId = getValue("modalCounselorId");
    const actionType = getValue("modalActionType");
    const counselor = counselorDirectory.find(item => item.id === counselorId);
    if (!counselor) return;

    const payload = {
        id: `request-${Date.now()}`,
        counselorId,
        counselorName: counselor.name,
        actionType,
        studentName: getValue("studentName"),
        studentContact: getValue("studentContact"),
        preferredSlot: getValue("preferredSlot"),
        message: getValue("studentMessage"),
        createdAt: new Date().toISOString(),
        status: "Requested"
    };

    const key = actionType === "message" ? COUNSELOR_MESSAGE_KEY : COUNSELOR_BOOKING_KEY;
    const items = readStorageList(key);
    items.unshift(payload);
    localStorage.setItem(key, JSON.stringify(items));

    await saveExpertRequestToCloud(payload);

    document.getElementById("expertModal").hidden = true;
    document.getElementById("expertActionForm")?.reset();
    showExpertToast(`${getActionLabel(actionType)} request saved for ${counselor.name}.`);
}

async function saveExpertRequestToCloud(payload) {
    const backend = await waitForScholynFirebase();
    if (!backend || !backend.isEnabled || !backend.isEnabled() || !backend.saveCounselorRequest) return;

    try {
        await backend.saveCounselorRequest(payload);
    }
    catch (error) {
        console.warn("Could not save counselor request to Firebase", error);
    }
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

function getActionLabel(actionType) {
    if (actionType === "appointment") return "Appointment";
    if (actionType === "guidance") return "Career guidance session";
    return "Message";
}

function readStorageList(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(value) ? value : [];
    } catch (error) {
        return [];
    }
}

function readSession() {
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

function showExpertToast(message) {
    const toast = document.getElementById("expertToast");
    if (!toast) return;

    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(showExpertToast.timer);
    showExpertToast.timer = window.setTimeout(() => {
        toast.hidden = true;
    }, 3200);
}

function renderCounselorError() {
    const grid = document.getElementById("counselorGrid");
    if (!grid) return;

    grid.innerHTML = `
        <div class="experts-empty">
            <i class="bi bi-exclamation-circle"></i>
            <h3>Unable to load counselors.</h3>
        </div>
    `;
}

function getCounselorSearchText(counselor) {
    return [
        counselor.name,
        counselor.title,
        counselor.organization,
        counselor.bio,
        counselor.mode,
        counselor.fee,
        counselor.classes,
        counselor.specializations,
        counselor.exams,
        counselor.languages
    ].flat().filter(Boolean).join(" ").toLowerCase();
}

function getInitials(name) {
    return String(name || "SC")
        .split(/\s+/)
        .map(part => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
}

function setText(id, value) {
    const target = document.getElementById(id);
    if (target) target.textContent = value || "";
}

function setValue(id, value) {
    const target = document.getElementById(id);
    if (target) target.value = value || "";
}

function getValue(id) {
    const target = document.getElementById(id);
    return target ? target.value.trim() : "";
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
