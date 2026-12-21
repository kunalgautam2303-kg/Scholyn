"use strict";

const SCHOLYN_ROLE_ROUTES = { admin: "../dashboard/dashboard.html", school: "../school/dashboard.html", counselor: "../counselor/dashboard.html", student: "../student/dashboard.html" };
const SCHOLYN_REGISTRATION_LOG_KEY = "scholynRegistrationLog.v1";

window.addEventListener("DOMContentLoaded", () => { captureAttribution(); setupPasswordToggles(); setupClassStreamToggle(); setupSchoolCodeValidation(); setupAuthForms(); setupGoogleButtons(); });

function setupSchoolCodeValidation() {
  const codeInput = document.getElementById("schoolCode");
  const schoolNameInput = document.getElementById("associatedSchoolName");
  const status = document.getElementById("schoolCodeStatus");
  if (!codeInput || !schoolNameInput) return;

  let timer = null;
  let requestSerial = 0;
  const clearState = () => {
    codeInput.dataset.validatedCode = "";
    schoolNameInput.value = "";
    if (status) {
      status.textContent = "";
      status.style.color = "#64748b";
    }
  };

  const validate = async () => {
    const code = String(codeInput.value || "").trim().toUpperCase();
    codeInput.value = code;
    clearState();
    if (!code) return;
    if (!/^SCH-[A-Z0-9]{8}$/.test(code)) {
      if (status) {
        status.textContent = "Enter the complete school code, for example SCH-AB12CD34.";
        status.style.color = "#b91c1c";
      }
      return;
    }

    const serial = ++requestSerial;
    if (status) {
      status.textContent = "Checking school subscription…";
      status.style.color = "#475569";
    }

    try {
      const backend = await getBackend();
      if (typeof backend.validateSchoolCode !== "function") throw new Error("Secure School Code validation is unavailable.");
      const school = await backend.validateSchoolCode(code);
      if (serial !== requestSerial) return;
      schoolNameInput.value = school.schoolName || "";
      codeInput.dataset.validatedCode = code;
      if (status) {
        status.textContent = `Verified: ${school.schoolName}. Your account will still require email verification and school approval.`;
        status.style.color = "#166534";
      }
    }
    catch (error) {
      if (serial !== requestSerial) return;
      clearState();
      if (status) {
        status.textContent = error.message || "This School Code is not available for enrolment.";
        status.style.color = "#b91c1c";
      }
    }
  };

  codeInput.addEventListener("input", () => {
    clearTimeout(timer);
    clearState();
    timer = setTimeout(validate, 450);
  });
  codeInput.addEventListener("blur", () => {
    clearTimeout(timer);
    validate();
  });
}

async function validateStudentSchoolCodeForSubmit(backend) {
  const codeInput = document.getElementById("schoolCode");
  const schoolNameInput = document.getElementById("associatedSchoolName");
  if (!codeInput || !schoolNameInput) return;
  const code = String(codeInput.value || "").trim().toUpperCase();
  if (!/^SCH-[A-Z0-9]{8}$/.test(code)) throw new Error("Enter the complete Scholyn School Code provided by your school.");
  if (typeof backend.validateSchoolCode !== "function") throw new Error("Secure School Code validation is unavailable.");
  const school = await backend.validateSchoolCode(code);
  codeInput.value = code;
  codeInput.dataset.validatedCode = code;
  schoolNameInput.value = school.schoolName || "";
  const status = document.getElementById("schoolCodeStatus");
  if (status) {
    status.textContent = `Verified: ${school.schoolName}. Your account will still require email verification and school approval.`;
    status.style.color = "#166534";
  }
}

function setupAuthForms() { ["loginForm", "schoolRegisterForm", "studentRegisterForm", "counselorRegisterForm", "counsellorRegisterForm"].forEach(id => { const form = document.getElementById(id); if (form) form.addEventListener("submit", event => handleSubmit(event, form)); }); }
async function handleSubmit(event, form) {
  event.preventDefault();
  const previousMessage = form.querySelector(".auth-message");
  if (previousMessage) previousMessage.hidden = true;
  setBusy(form, true);
  try {
    if (window.ScholynAuthPersistenceReady) await window.ScholynAuthPersistenceReady;
    const backend = await getBackend();
    let session;
    let profile = {};
    let role = "";
    let destination;
    if (form.id === "loginForm") {
      session = await backend.signIn({ email: field("email"), password: field("password") });
      role = normalizeRole(session.role);
      if (window.resolveSharedSignInDestination) {
        destination = await window.resolveSharedSignInDestination(backend, session);
      }
      await saveFirebaseAuthLog(backend, "login", role, session, session.profile || {});
    } else {
      requireMatchingPasswords();
      role = getRoleForForm(form.id);
      if (role === "student") await validateStudentSchoolCodeForSubmit(backend);
      profile = buildProfile(role);
      session = await backend.registerUser({ role, email: getPrimaryEmail(role), password: field("password"), profile });
      profile = session?.profile || profile;
      saveRegistrationLog(role, profile, session);
      sendRegistrationCopy(role, profile, session);
      await saveFirebaseAuthLog(backend, "registration", role, session, profile);
    }
    if (session?.role) saveSession(session);
    const redirect = destination ?? getRedirectUrl(session);
    if (redirect) window.location.href = redirect;
  } catch (error) {
    showMessage(form, error.message || "Could not complete this action.");
  } finally {
    setBusy(form, false);
  }
}
function getRoleForForm(formId) { const map = { schoolRegisterForm: "school", studentRegisterForm: "student", counselorRegisterForm: "counselor", counsellorRegisterForm: "counselor" }; const role = map[formId]; if (!role) throw new Error("This account type is not available."); return role; }

function buildProfile(role) {
    if (role === "school") {
      return {
        role,
        displayName: field("schoolName"),
        schoolName: field("schoolName"),
        contactPerson: field("contactPerson"),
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
        schoolCode: "",
        approvalStatus: "pending_approval",
        accountStatus: "pending_approval",
        subscriptionStatus: "inactive"
      };
    }

    if (role === "counselor") {
      const staffInviteCode = field("staffInviteCode").toUpperCase();
      if (!/^STF-[A-Z0-9]{12}$/.test(staffInviteCode)) {
        throw new Error("Enter the named counselor invitation code sent by your school.");
      }
      return {
        role,
        displayName: field("fullname") || field("name"),
        name: field("fullname") || field("name"),
        designation: field("designation"),
        email: field("email"),
        mobile: field("mobile"),
        staffInviteCode,
        schoolCode: "",
        associatedSchoolName: "",
        schoolLinkStatus: "pending_school_approval",
        status: "active",
        accountStatus: "active",
        subscriptionStatus: "school-pending"
      };
    }

    const schoolCode = field("schoolCode").toUpperCase();
    const associatedSchoolName = field("associatedSchoolName");
    if (!/^SCH-[A-Z0-9]{8}$/.test(schoolCode)) throw new Error("Enter the Scholyn School Code provided by your school.");
    if (!associatedSchoolName) throw new Error("Validate the School Code so Scholyn can confirm your school name.");
    if (document.getElementById("schoolCode")?.dataset.validatedCode !== schoolCode) {
      throw new Error("Please wait for Scholyn to validate this School Code before creating the student account.");
    }
    return {
      role,
      displayName: field("fullname") || field("name"),
      name: field("fullname") || field("name"),
      email: field("email"),
      mobile: field("mobile"),
      mobileVerified: false,
      classLevel: field("studentClass") || field("classLevel"),
      stream: getStudentStream(),
      subjects: field("subjects"),
      schoolCode,
      associatedSchoolName,
      schoolLinkStatus: "pending_school_approval",
      status: "pending_email_verification",
      accountStatus: "pending_email_verification",
      subscriptionStatus: "school-pending"
    };
}
function getStudentStream() { const classLevel = field("studentClass") || field("classLevel"); const needsStream = ["11", "12", "Class 11", "Class 12"].includes(classLevel); return needsStream ? field("stream") : "Not Applicable"; }
function getPrimaryEmail(role) { return role === "school" ? (field("email") || field("schoolEmail")) : field("email"); }
function getRedirectUrl(session = {}) { const next = new URLSearchParams(location.search).get("next"); if (next && isAccountActive(session)) { try { const url = new URL(next, location.href); if (url.origin === location.origin) return url.href; } catch (error) {} } return SCHOLYN_ROLE_ROUTES[normalizeRole(session.role)] || SCHOLYN_ROLE_ROUTES.student; }
function isAccountActive(session = {}) { const role = normalizeRole(session.role); const profile = session.profile || {}; if (role === "student") return (profile.emailVerified === true || profile.mobileVerified === true) && profile.accountStatus === "active" && profile.entitlementActive === true; if (role === "counselor") return profile.schoolLinkStatus === "verified" && profile.accountStatus === "active" && profile.entitlementActive === true; if (role === "school") return profile.accountStatus === "active" && profile.entitlementActive === true; return role === "admin"; }
function normalizeRole(role) { const value = String(role || "").toLowerCase(); return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value; }
async function getBackend() { if (window.ScholynFirebase) return window.ScholynFirebase; const backend = await new Promise(resolve => { const timeout = setTimeout(() => resolve(window.ScholynFirebase), 6000); window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase); }, { once: true }); }); if (backend) return backend; if (isLocalDevelopment()) return createLocalBackend(); throw new Error("Secure sign-in is temporarily unavailable. Please try again later."); }
function createLocalBackend() {
  const key = "scholynAuthUsers.v1";
  return {
    async registerUser({ role, email, profile }) {
      const users = JSON.parse(localStorage.getItem(key) || "[]");
      if (users.some(user => String(user.email || "").toLowerCase() === String(email || "").toLowerCase())) throw new Error("This email is already registered in this local test browser.");
      const session = { uid: `local-${Date.now()}`, role, email, displayName: profile.displayName || email, profile, provider: "local-test" };
      users.unshift(session);
      localStorage.setItem(key, JSON.stringify(users));
      localStorage.setItem("scholynPrototypeSession", JSON.stringify(session));
      return session;
    },
    async signIn({ email }) {
      const users = JSON.parse(localStorage.getItem(key) || "[]");
      const session = users.find(user => String(user.email || "").toLowerCase() === String(email || "").toLowerCase());
      if (!session) throw new Error("No local test account found. Create one first.");
      localStorage.setItem("scholynPrototypeSession", JSON.stringify(session));
      return session;
    },
    async linkSchool({ schoolCode, schoolName }) {
      const session = JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
      if (!session) throw new Error("Please sign in before linking a school.");
      const updated = { ...session, profile: { ...(session.profile || {}), schoolCode: String(schoolCode || "").toUpperCase(), associatedSchoolName: schoolName || session.profile?.associatedSchoolName || "", schoolUid: `local-school-${String(schoolCode || "").toLowerCase()}`, schoolLinkStatus: "verified" } };
      localStorage.setItem("scholynPrototypeSession", JSON.stringify(updated));
      const users = JSON.parse(localStorage.getItem(key) || "[]");
      const index = users.findIndex(user => user.uid === updated.uid);
      if (index >= 0) users[index] = updated;
      localStorage.setItem(key, JSON.stringify(users));
      return updated;
    },
    async signInWithGoogle() { throw new Error("Google sign-in needs Firebase config."); },
    async saveRecord(collectionName, payload) { const logKey = `scholynCollection.${collectionName}.v1`; const items = JSON.parse(localStorage.getItem(logKey) || "[]"); items.unshift({ ...payload, createdAt: new Date().toISOString() }); localStorage.setItem(logKey, JSON.stringify(items)); }
  };
}
function saveRegistrationLog(role, profile, session) { const entry = { date: new Date().toISOString(), uid: session?.uid || "", role, name: profile.name || profile.schoolName || profile.displayName || "", email: profile.email || "", mobile: profile.mobile || "", schoolName: profile.schoolName || profile.associatedSchoolName || "", schoolCode: profile.schoolCode || "", classLevel: profile.classLevel || "", stream: profile.stream || "", status: profile.accountStatus || profile.approvalStatus || profile.schoolLinkStatus || profile.status || "pending", attribution: readAttribution() }; const records = JSON.parse(localStorage.getItem(SCHOLYN_REGISTRATION_LOG_KEY) || "[]"); records.unshift(entry); localStorage.setItem(SCHOLYN_REGISTRATION_LOG_KEY, JSON.stringify(records)); }
function saveSession(session) { const { password, passwordHash, salt, ...safeSession } = session || {}; localStorage.setItem("scholynPrototypeSession", JSON.stringify({ ...safeSession, savedAt: new Date().toISOString() })); }
async function saveFirebaseAuthLog(backend, actionType, role, session, profile = {}) { try { if (!backend?.saveRecord) return; const record = { actionType, uid: session?.uid || "", role: role || session?.role || profile.role || "", name: profile.name || profile.fullname || profile.displayName || session?.displayName || "", email: session?.email || profile.email || "", mobile: profile.mobile || "", schoolName: profile.schoolName || profile.associatedSchoolName || "", schoolCode: profile.schoolCode || "", classLevel: profile.classLevel || "", stream: profile.stream || "", provider: session?.provider || backend.mode || "", page: location.pathname, attribution: readAttribution(), userAgent: navigator.userAgent, localCreatedAt: new Date().toISOString() }; await backend.saveRecord("loginRecords", record); } catch (error) { console.warn("Could not save Firebase login record", error); } }
function sendRegistrationCopy(role, profile, session) { const webhook = window.SCHOLYN_REGISTRATION_WEBHOOK_URL || ""; if (!webhook) return; fetch(webhook, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: new Date().toISOString(), role, uid: session?.uid || "", name: profile.name || profile.schoolName || profile.displayName || "", email: profile.email || "", mobile: profile.mobile || "", school: profile.schoolName || profile.associatedSchoolName || "", schoolCode: profile.schoolCode || "", classLevel: profile.classLevel || "", stream: profile.stream || "", status: profile.accountStatus || profile.approvalStatus || profile.schoolLinkStatus || profile.status || "pending" }) }).catch(() => {}); }
function setupGoogleButtons() { document.querySelectorAll(".google-btn").forEach(button => button.addEventListener("click", async () => { const form = button.closest("form") || document.getElementById("loginForm"); try { if (window.ScholynAuthPersistenceReady) await window.ScholynAuthPersistenceReady; const backend = await getBackend(); const session = await backend.signInWithGoogle(); saveSession(session); await saveFirebaseAuthLog(backend, "google_login", normalizeRole(session.role), session, session.profile || {}); window.location.href = getRedirectUrl(session); } catch (error) { showMessage(form, error.message || "Google login is not available yet."); } })); }
function setupPasswordToggles() { document.querySelectorAll(".password-toggle").forEach(button => button.addEventListener("click", () => { const input = button.closest(".input-box")?.querySelector("input[type='password'], input[type='text']"); if (input) input.type = input.type === "password" ? "text" : "password"; })); }
function setupClassStreamToggle() { const classInput = document.getElementById("studentClass") || document.getElementById("classLevel"); const streamField = document.getElementById("streamField"); if (!classInput || !streamField) return; const toggle = () => { const show = ["11", "12", "Class 11", "Class 12"].includes(classInput.value); streamField.style.display = show ? "flex" : "none"; if (!show && document.getElementById("stream")) document.getElementById("stream").value = ""; }; classInput.addEventListener("change", toggle); toggle(); }
function requireMatchingPasswords() { const password = field("password"); const confirm = field("confirmPassword"); if (confirm && password !== confirm) throw new Error("Password and confirm password do not match."); }
function field(id) { return document.getElementById(id)?.value.trim() || ""; }
function setBusy(form, busy) { const button = form?.querySelector("button[type='submit']"); if (!button) return; if (busy) { button.dataset.defaultText = button.textContent.trim(); button.disabled = true; button.textContent = "Please wait..."; } else { button.disabled = false; button.textContent = button.dataset.defaultText || button.textContent; } }
function showMessage(form, message) { if (!form) return alert(message); let box = form.querySelector(".auth-message"); if (!box) { box = document.createElement("div"); box.className = "auth-message"; form.prepend(box); } box.textContent = message; box.hidden = false; if (box.id === "sharedLoginMessage") return; box.style.cssText = "margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#fef2f2;color:#991b1b;font-size:14px;"; }
function isLocalDevelopment() { return ["localhost", "127.0.0.1", "::1"].includes(location.hostname); }
function captureAttribution() { const params = new URLSearchParams(location.search); const attribution = { source: params.get("utm_source") || "", medium: params.get("utm_medium") || "", campaign: params.get("utm_campaign") || "", content: params.get("utm_content") || "", referrer: document.referrer || "", capturedAt: new Date().toISOString() }; if (attribution.source || attribution.referrer) sessionStorage.setItem("scholynAttribution.v1", JSON.stringify(attribution)); }
function readAttribution() { try { return JSON.parse(sessionStorage.getItem("scholynAttribution.v1") || "null"); } catch (error) { return null; } }
