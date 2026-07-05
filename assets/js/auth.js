"use strict";

const SCHOLYN_ROLE_ROUTES = {
    admin: "../dashboard/dashboard.html",
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html"
};

const SCHOLYN_REGISTRATION_LOG_KEY = "scholynRegistrationLog.v1";

window.addEventListener("DOMContentLoaded", () => {
    setupPasswordToggles();
    setupClassStreamToggle();
    setupAuthForms();
    setupGoogleButtons();
});

function setupAuthForms() {
    const forms = ["loginForm", "schoolRegisterForm", "studentRegisterForm", "counselorRegisterForm", "counsellorRegisterForm"];
    forms.forEach(id => {
        const form = document.getElementById(id);
        if (!form) return;
        form.addEventListener("submit", event => handleSubmit(event, form));
    });
}

async function handleSubmit(event, form) {
    event.preventDefault();
    setBusy(form, true);
    try {
        const backend = await getBackend();
        let session;
        if (form.id === "loginForm") {
            session = await backend.signIn({ email: field("email"), password: field("password") });
        }
        else {
            requireMatchingPasswords();
            const role = getRoleForForm(form.id);
            const profile = buildProfile(role);
            session = await backend.registerUser({ role, email: getPrimaryEmail(role), password: field("password"), profile });
            saveRegistrationLog(role, profile, session);
            sendRegistrationCopy(role, profile, session);
        }
        saveSession(session);
        window.location.href = getRedirectUrl(session);
    }
    catch (error) {
        showMessage(form, error.message || "Could not complete this action.");
    }
    finally {
        setBusy(form, false);
    }
}

function getRoleForForm(formId) {
    const map = { schoolRegisterForm: "school", studentRegisterForm: "student", counselorRegisterForm: "counselor", counsellorRegisterForm: "counselor" };
    const role = map[formId];
    if (!role) throw new Error("This account type is not available.");
    return role;
}

function buildProfile(role) {
    if (role === "school") {
        const schoolCode = createSchoolCode();
        return {
            role,
            displayName: field("schoolName"),
            schoolName: field("schoolName"),
            principalName: field("principalName"),
            careerCounselorName: field("careerCounselorName") || field("counselorName"),
            email: field("email") || field("schoolEmail"),
            mobile: field("mobile"),
            website: field("website"),
            address: field("address"),
            city: field("city"),
            state: field("state"),
            board: field("board"),
            numberOfStudents: field("numberOfStudents") || field("studentCount"),
            schoolCode,
            approvalStatus: "pending_approval",
            subscriptionStatus: "free_after_career_fair"
        };
    }
    const schoolCode = field("schoolCode").toUpperCase();
    const associatedSchoolName = field("associatedSchoolName") || field("schoolName");
    if (!schoolCode) throw new Error("School Code is required.");
    if (!associatedSchoolName) throw new Error("Associated School Name is required.");
    if (role === "counselor") {
        return { role, displayName: field("fullname") || field("name"), name: field("fullname") || field("name"), designation: field("designation"), email: field("email"), mobile: field("mobile"), schoolCode, associatedSchoolName, status: "active" };
    }
    return { role, displayName: field("fullname") || field("name"), name: field("fullname") || field("name"), email: field("email"), mobile: field("mobile"), parentMobile: field("parentMobile"), classLevel: field("studentClass") || field("classLevel"), stream: getStudentStream(), schoolCode, associatedSchoolName, status: "active" };
}

function getStudentStream() {
    const classLevel = field("studentClass") || field("classLevel");
    const needsStream = ["11", "12", "Class 11", "Class 12"].includes(classLevel);
    return needsStream ? field("stream") : "Not Applicable";
}

function getPrimaryEmail(role) { return role === "school" ? (field("email") || field("schoolEmail")) : field("email"); }
function getRedirectUrl(session = {}) { const next = new URLSearchParams(location.search).get("next"); if (next) { try { const url = new URL(next, location.href); if (url.origin === location.origin) return url.href; } catch (error) {} } return SCHOLYN_ROLE_ROUTES[normalizeRole(session.role)] || SCHOLYN_ROLE_ROUTES.student; }
function normalizeRole(role) { const value = String(role || "").toLowerCase(); return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value; }

async function getBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;
    const backend = await new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase), 1000);
        window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase); }, { once: true });
    });
    return backend || createLocalBackend();
}

function createLocalBackend() {
    const key = "scholynAuthUsers.v1";
    return {
        async registerUser({ role, email, profile }) {
            const users = JSON.parse(localStorage.getItem(key) || "[]");
            const session = { uid: `local-${Date.now()}`, role, email, displayName: profile.displayName || email, profile, provider: "local" };
            users.unshift(session);
            localStorage.setItem(key, JSON.stringify(users));
            return session;
        },
        async signIn({ email }) {
            const users = JSON.parse(localStorage.getItem(key) || "[]");
            const session = users.find(user => String(user.email || "").toLowerCase() === String(email || "").toLowerCase());
            if (!session) throw new Error("No local account found. Create an account first or add Firebase config.");
            return session;
        },
        async signInWithGoogle() { throw new Error("Google sign-in needs Firebase config."); }
    };
}

function saveRegistrationLog(role, profile, session) {
    const entry = { date: new Date().toISOString(), uid: session?.uid || "", role, name: profile.name || profile.schoolName || profile.displayName || "", email: profile.email || "", mobile: profile.mobile || "", schoolName: profile.schoolName || profile.associatedSchoolName || "", schoolCode: profile.schoolCode || "", classLevel: profile.classLevel || "", stream: profile.stream || "", status: profile.approvalStatus || profile.status || "active" };
    const records = JSON.parse(localStorage.getItem(SCHOLYN_REGISTRATION_LOG_KEY) || "[]");
    records.unshift(entry);
    localStorage.setItem(SCHOLYN_REGISTRATION_LOG_KEY, JSON.stringify(records));
}

function saveSession(session) { localStorage.setItem("scholynPrototypeSession", JSON.stringify({ ...session, savedAt: new Date().toISOString() })); }
function sendRegistrationCopy(role, profile, session) { const webhook = window.SCHOLYN_REGISTRATION_WEBHOOK_URL || ""; if (!webhook) return; fetch(webhook, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: new Date().toISOString(), role, uid: session?.uid || "", name: profile.name || profile.schoolName || profile.displayName || "", email: profile.email || "", mobile: profile.mobile || "", school: profile.schoolName || profile.associatedSchoolName || "", schoolCode: profile.schoolCode || "", classLevel: profile.classLevel || "", stream: profile.stream || "", status: profile.approvalStatus || profile.status || "active" }) }).catch(() => {}); }
function setupGoogleButtons() { document.querySelectorAll(".google-btn").forEach(button => button.addEventListener("click", async () => { const form = button.closest("form") || document.getElementById("loginForm"); try { const backend = await getBackend(); const session = await backend.signInWithGoogle(); saveSession(session); window.location.href = getRedirectUrl(session); } catch (error) { showMessage(form, error.message || "Google login is not available yet."); } })); }
function setupPasswordToggles() { document.querySelectorAll(".password-toggle").forEach(button => button.addEventListener("click", () => { const input = button.closest(".input-box")?.querySelector("input[type='password'], input[type='text']"); if (input) input.type = input.type === "password" ? "text" : "password"; })); }
function setupClassStreamToggle() { const classInput = document.getElementById("studentClass") || document.getElementById("classLevel"); const streamField = document.getElementById("streamField"); if (!classInput || !streamField) return; const toggle = () => { const show = ["11", "12", "Class 11", "Class 12"].includes(classInput.value); streamField.style.display = show ? "flex" : "none"; if (!show && document.getElementById("stream")) document.getElementById("stream").value = ""; }; classInput.addEventListener("change", toggle); toggle(); }
function requireMatchingPasswords() { const password = field("password"); const confirm = field("confirmPassword"); if (confirm && password !== confirm) throw new Error("Password and confirm password do not match."); }
function field(id) { return document.getElementById(id)?.value.trim() || ""; }
function setBusy(form, busy) { const button = form?.querySelector("button[type='submit']"); if (!button) return; if (busy) { button.dataset.defaultText = button.textContent.trim(); button.disabled = true; button.textContent = "Please wait..."; } else { button.disabled = false; button.textContent = button.dataset.defaultText || button.textContent; } }
function showMessage(form, message) { if (!form) return alert(message); let box = form.querySelector(".auth-message"); if (!box) { box = document.createElement("div"); box.className = "auth-message"; form.prepend(box); } box.textContent = message; box.style.cssText = "margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#fef2f2;color:#991b1b;font-size:14px;"; }
function createSchoolCode() { return `SCH-${Math.floor(1000 + Math.random() * 9000)}`; }
