"use strict";

const SCHOLYN_ROLE_ROUTES = {
    admin: "../dashboard/dashboard.html",
    school: "../school/dashboard.html",
    counselor: "../counselor/dashboard.html",
    student: "../student/dashboard.html"
};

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
            session = await backend.signIn({
                email: field("email"),
                password: field("password")
            });
        }
        else {
            requireMatchingPasswords();
            const role = getRoleForForm(form.id);
            const profile = await buildProfile(role);
            session = await backend.registerUser({
                role,
                email: getPrimaryEmail(role),
                password: field("password"),
                profile
            });
            await sendRegistrationCopy(role, profile, session);
        }

        saveSession(session);
        window.location.href = getRedirectUrl(session);
    }
    catch (error) {
        showMessage(form, error.message || "Could not complete this action. Check Firebase and try again.");
    }
    finally {
        setBusy(form, false);
    }
}

function getRoleForForm(formId) {
    const map = {
        schoolRegisterForm: "school",
        studentRegisterForm: "student",
        counselorRegisterForm: "counselor",
        counsellorRegisterForm: "counselor"
    };
    const role = map[formId];
    if (!role) throw new Error("This account type is not available.");
    return role;
}

async function buildProfile(role) {
    if (role === "school") {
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
            numberOfStudents: field("numberOfStudents") || field("studentCount"),
            schoolCode: createSchoolCode(),
            approvalStatus: "pending_approval",
            subscriptionStatus: "free_after_career_fair",
            freeCondition: "One Scholyn Career Fair completed in the academic year"
        };
    }

    const schoolCode = field("schoolCode").toUpperCase();
    if (!schoolCode) throw new Error("School Code is required.");

    if (role === "counselor") {
        return {
            role,
            displayName: field("fullname") || field("name"),
            name: field("fullname") || field("name"),
            email: field("email"),
            mobile: field("mobile"),
            schoolCode,
            accountType: "school_counselor",
            status: "active"
        };
    }

    return {
        role,
        displayName: field("fullname") || field("name"),
        name: field("fullname") || field("name"),
        email: field("email"),
        mobile: field("mobile"),
        classLevel: field("studentClass") || field("classLevel"),
        stream: field("stream"),
        schoolCode,
        status: "active"
    };
}

function getPrimaryEmail(role) {
    return role === "school" ? (field("email") || field("schoolEmail")) : field("email");
}

function getRedirectUrl(session = {}) {
    const next = new URLSearchParams(location.search).get("next");
    if (next) {
        try {
            const url = new URL(next, location.href);
            if (url.origin === location.origin) return url.href;
        }
        catch (error) {}
    }
    return SCHOLYN_ROLE_ROUTES[session.role] || SCHOLYN_ROLE_ROUTES.student;
}

async function getBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;
    return new Promise(resolve => {
        const timeout = setTimeout(() => resolve(window.ScholynFirebase), 1200);
        window.addEventListener("scholyn-firebase-ready", () => {
            clearTimeout(timeout);
            resolve(window.ScholynFirebase);
        }, { once: true });
    }).then(backend => {
        if (!backend) throw new Error("Authentication service is not ready.");
        return backend;
    });
}

function saveSession(session) {
    localStorage.setItem("scholynPrototypeSession", JSON.stringify({
        ...session,
        savedAt: new Date().toISOString()
    }));
}

async function sendRegistrationCopy(role, profile, session) {
    const webhook = window.SCHOLYN_REGISTRATION_WEBHOOK_URL || "";
    if (!webhook) return;

    const safeCopy = {
        date: new Date().toISOString(),
        role,
        uid: session?.uid || "",
        name: profile.name || profile.schoolName || profile.displayName || "",
        email: profile.email || "",
        mobile: profile.mobile || "",
        school: profile.schoolName || "",
        schoolCode: profile.schoolCode || "",
        status: profile.approvalStatus || profile.status || "active"
    };

    try {
        await fetch(webhook, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(safeCopy)
        });
    }
    catch (error) {
        console.warn("Could not send admin sheet copy", error);
    }
}

function setupGoogleButtons() {
    document.querySelectorAll(".google-btn").forEach(button => {
        button.addEventListener("click", async () => {
            const form = button.closest("form") || document.getElementById("loginForm");
            try {
                const backend = await getBackend();
                if (!backend.signInWithGoogle) throw new Error("Google login is not configured.");
                const session = await backend.signInWithGoogle();
                saveSession(session);
                window.location.href = getRedirectUrl(session);
            }
            catch (error) {
                showMessage(form, error.message || "Google login is not available yet.");
            }
        });
    });
}

function setupPasswordToggles() {
    document.querySelectorAll(".password-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = button.closest(".input-box")?.querySelector("input[type='password'], input[type='text']");
            if (!input) return;
            input.type = input.type === "password" ? "text" : "password";
        });
    });
}

function setupClassStreamToggle() {
    const classInput = document.getElementById("studentClass") || document.getElementById("classLevel");
    const streamField = document.getElementById("streamField");
    if (!classInput || !streamField) return;
    const toggle = () => {
        streamField.style.display = ["11", "12", "Class 11", "Class 12"].includes(classInput.value) ? "block" : "none";
    };
    classInput.addEventListener("change", toggle);
    toggle();
}

function requireMatchingPasswords() {
    const password = field("password");
    const confirm = field("confirmPassword");
    if (confirm && password !== confirm) throw new Error("Password and confirm password do not match.");
}

function field(id) {
    return document.getElementById(id)?.value.trim() || "";
}

function setBusy(form, busy) {
    const button = form?.querySelector("button[type='submit']");
    if (!button) return;
    if (busy) {
        button.dataset.defaultText = button.textContent.trim();
        button.disabled = true;
        button.textContent = "Please wait...";
    }
    else {
        button.disabled = false;
        button.textContent = button.dataset.defaultText || button.textContent;
    }
}

function showMessage(form, message) {
    if (!form) return alert(message);
    let box = form.querySelector(".auth-message");
    if (!box) {
        box = document.createElement("div");
        box.className = "auth-message";
        form.prepend(box);
    }
    box.textContent = message;
    box.style.cssText = "margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#fef2f2;color:#991b1b;font-size:14px;";
}

function createSchoolCode() {
    return `SCH-${Math.floor(1000 + Math.random() * 9000)}`;
}
