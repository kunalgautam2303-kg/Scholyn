"use strict";

<<<<<<< Updated upstream
(() => {
    const FIREBASE_VERSION = "10.12.5";
    const scriptUrl = document.currentScript ? document.currentScript.src : new URL("../assets/js/auth.js", window.location.href).href;
    const isGuard = document.currentScript?.dataset.dashboardGuard === "true" || document.body.classList.contains("suite-body");
    const moduleUrl = fileName => new URL(fileName, scriptUrl).href;
    const firebaseUrl = packageName => `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/${packageName}.js`;

    let auth;
    let db;
    let authApi;
    let firestoreApi;
    let collections;

    const redirects = {
        admin: "../dashboard/dashboard.html",
        school: "../school/dashboard.html",
        schoolCounselor: "../counselor/dashboard.html",
        counselor: "../counselor/dashboard.html",
        student: "../student/dashboard.html"
    };

    document.addEventListener("DOMContentLoaded", async () => {
        setupPasswordToggles();
        setupConditionalFields();
        setupPlaceholderLinks();
        if (isGuard) showGuard("Checking login...");

        try {
            await startFirebase();
            if (isGuard) guardDashboard();
            else bindAuthForms();
        }
        catch (error) {
            console.error(error);
            if (isGuard) showGuard("Firebase config is missing or invalid.");
            else showMessage("Firebase config is missing or invalid. Paste values in assets/js/firebase-config.js.", "error");
        }
    });

    async function startFirebase() {
        const [configModule, appModule, authModule, firestoreModule] = await Promise.all([
            import(moduleUrl("firebase-config.js")),
            import(firebaseUrl("firebase-app")),
            import(firebaseUrl("firebase-auth")),
            import(firebaseUrl("firebase-firestore"))
        ]);

        if (!configModule.firebaseConfig || String(configModule.firebaseConfig.projectId || "").includes("PASTE_VALUE_HERE")) {
            throw new Error("Missing Firebase config");
        }

        const app = appModule.initializeApp(configModule.firebaseConfig);
        auth = authModule.getAuth(app);
        db = firestoreModule.getFirestore(app);
        authApi = authModule;
        firestoreApi = firestoreModule;
        collections = configModule.firebaseCollections || {
            users: "users",
            schools: "schools",
            students: "students",
            counselors: "counselors",
            dashboardStores: "dashboardStores"
        };
    }

    function guardDashboard() {
        authApi.onAuthStateChanged(auth, async user => {
            if (!user) {
                const loginUrl = new URL("../auth/login.html", window.location.href);
                loginUrl.searchParams.set("next", window.location.href);
                window.location.href = loginUrl.href;
                return;
            }

            const profile = await getProfile(user.uid);
            if (!profile || !profile.role) {
                window.location.href = "../auth/role-selection.html";
                return;
            }

            const expected = expectedRoleForPath();
            const role = normalizeRole(profile.role);
            if (expected && role !== expected && role !== "admin") {
                window.location.href = redirects[role] || "../student/dashboard.html";
                return;
            }

            await restoreDashboardStore(user.uid);
            loadDashboardSuite();
            hideGuard();
            startDashboardStoreSync(user.uid, role);
        });
    }

    function expectedRoleForPath() {
        const path = location.pathname.toLowerCase();
        if (path.includes("/student/")) return "student";
        if (path.includes("/school/dashboard") || path.includes("/school-connect/")) return "school";
        if (path.includes("/counselor/")) return "schoolCounselor";
        if (path.includes("/dashboard/")) return "admin";
        return "";
    }

    async function restoreDashboardStore(uid) {
        const snap = await firestoreApi.getDoc(firestoreApi.doc(db, collections.dashboardStores, uid));
        if (snap.exists() && snap.data().store) {
            localStorage.setItem("usscConnectDashboardStore.v1", JSON.stringify(snap.data().store));
        }
    }

    function startDashboardStoreSync(uid, role) {
        let last = "";
        setInterval(async () => {
            const raw = localStorage.getItem("usscConnectDashboardStore.v1") || "";
            if (!raw || raw === last) return;
            last = raw;
            try {
                await firestoreApi.setDoc(firestoreApi.doc(db, collections.dashboardStores, uid), {
                    ownerUid: uid,
                    role,
                    updatedAt: firestoreApi.serverTimestamp(),
                    store: JSON.parse(raw)
                }, { merge: true });
            }
            catch (error) {
                console.error(error);
            }
        }, 2500);
    }

    function loadDashboardSuite() {
        const script = document.createElement("script");
        script.src = moduleUrl("dashboard-suite.js");
        document.body.appendChild(script);
    }

    function bindAuthForms() {
        const loginForm = document.getElementById("loginForm");
        const studentForm = document.getElementById("studentRegisterForm");
        const counselorForm = document.getElementById("counsellorRegisterForm");
        const schoolForm = document.getElementById("schoolRegisterForm");

        if (loginForm) loginForm.addEventListener("submit", login);
        if (studentForm) studentForm.addEventListener("submit", event => registerStudent(event));
        if (counselorForm) counselorForm.addEventListener("submit", event => registerCounselor(event));
        if (schoolForm) schoolForm.addEventListener("submit", event => registerSchool(event));
    }

    async function login(event) {
        event.preventDefault();
        const form = event.currentTarget;
        setBusy(form, true, "Logging in...");
        try {
            const result = await authApi.signInWithEmailAndPassword(auth, value("email"), value("password"));
            const profile = await getProfile(result.user.uid);
            if (!profile || !profile.role) window.location.href = "role-selection.html";
            else redirectByRole(profile.role);
        }
        catch (error) {
            console.error(error);
            showMessage("Invalid login details or Firebase permissions.", "error");
        }
        finally {
            setBusy(form, false);
        }
    }

    async function registerSchool(event) {
        event.preventDefault();
        const form = event.currentTarget;
        if (value("password") !== value("confirmPassword")) return showMessage("Password and confirm password do not match.", "error");
        setBusy(form, true, "Submitting school registration...");

        try {
            const email = value("schoolEmail") || value("email");
            const result = await authApi.createUserWithEmailAndPassword(auth, email, value("password"));
            const schoolCode = createSchoolCode();
            const profile = {
                uid: result.user.uid,
                role: "school",
                email,
                displayName: value("schoolName"),
                institutionName: value("schoolName"),
                principalName: value("principalName"),
                counselorName: value("counselorName"),
                mobile: value("mobile"),
                website: value("website"),
                address: value("address"),
                numberOfStudents: value("numberOfStudents"),
                schoolCode,
                status: "pending_approval",
                subscriptionStatus: "free_if_career_fair_completed",
                createdAt: firestoreApi.serverTimestamp(),
                updatedAt: firestoreApi.serverTimestamp()
            };
            await authApi.updateProfile(result.user, { displayName: profile.displayName });
            await saveProfile(profile);
            await seedDashboardStore(profile);
            redirectByRole("school");
        }
        catch (error) {
            console.error(error);
            showMessage("Could not submit school registration. Check Firebase rules.", "error");
        }
        finally {
            setBusy(form, false);
        }
    }

    async function registerCounselor(event) {
        event.preventDefault();
        const form = event.currentTarget;
        if (value("password") !== value("confirmPassword")) return showMessage("Password and confirm password do not match.", "error");
        setBusy(form, true, "Creating counselor account...");

        try {
            const school = await findSchoolByCode(value("schoolCode"));
            if (!school) throw new Error("Invalid school code");
            const result = await authApi.createUserWithEmailAndPassword(auth, value("email"), value("password"));
            const profile = {
                uid: result.user.uid,
                role: "schoolCounselor",
                email: value("email"),
                displayName: value("fullname"),
                name: value("fullname"),
                mobile: value("mobile"),
                schoolId: school.uid,
                schoolName: school.institutionName,
                schoolCode: school.schoolCode,
                status: "active",
                createdAt: firestoreApi.serverTimestamp(),
                updatedAt: firestoreApi.serverTimestamp()
            };
            await authApi.updateProfile(result.user, { displayName: profile.displayName });
            await saveProfile(profile);
            await seedDashboardStore(profile);
            redirectByRole("schoolCounselor");
        }
        catch (error) {
            console.error(error);
            showMessage("Invalid school code or Firebase permissions.", "error");
        }
        finally {
            setBusy(form, false);
        }
    }

    async function registerStudent(event) {
        event.preventDefault();
        const form = event.currentTarget;
        if (value("password") !== value("confirmPassword")) return showMessage("Password and confirm password do not match.", "error");
        setBusy(form, true, "Creating student account...");

        try {
            const school = await findSchoolByCode(value("schoolCode"));
            if (!school) throw new Error("Invalid school code");
            const result = await authApi.createUserWithEmailAndPassword(auth, value("email"), value("password"));
            const profile = {
                uid: result.user.uid,
                role: "student",
                email: value("email"),
                displayName: value("fullname"),
                name: value("fullname"),
                mobile: value("mobile"),
                classLevel: value("studentClass"),
                stream: value("stream"),
                schoolId: school.uid,
                schoolName: school.institutionName,
                schoolCode: school.schoolCode,
                status: "active",
                subscriptionStatus: "school_linked",
                createdAt: firestoreApi.serverTimestamp(),
                updatedAt: firestoreApi.serverTimestamp()
            };
            await authApi.updateProfile(result.user, { displayName: profile.displayName });
            await saveProfile(profile);
            await seedDashboardStore(profile);
            redirectByRole("student");
        }
        catch (error) {
            console.error(error);
            showMessage("Invalid school code or Firebase permissions.", "error");
        }
        finally {
            setBusy(form, false);
        }
    }

    async function findSchoolByCode(schoolCode) {
        const cleanCode = schoolCode.trim().toUpperCase();
        if (!cleanCode) return null;
        const q = firestoreApi.query(
            firestoreApi.collection(db, collections.schools),
            firestoreApi.where("schoolCode", "==", cleanCode),
            firestoreApi.limit(1)
        );
        const snap = await firestoreApi.getDocs(q);
        if (snap.empty) return null;
        return snap.docs[0].data();
    }

    async function saveProfile(profile) {
        await firestoreApi.setDoc(firestoreApi.doc(db, collections.users, profile.uid), profile, { merge: true });
        const role = normalizeRole(profile.role);
        const collection = role === "schoolCounselor" ? collections.counselors : role === "student" ? collections.students : role === "school" ? collections.schools : collections.users;
        await firestoreApi.setDoc(firestoreApi.doc(db, collection, profile.uid), profile, { merge: true });
    }

    async function seedDashboardStore(profile) {
        const id = profile.uid.slice(0, 8);
        const store = {
            activeStudentId: `student-${id}`,
            activeSchoolId: profile.schoolId || `school-${id}`,
            activeCounselorId: `counselor-${id}`,
            activeUniversityId: "",
            schools: [{ id: profile.schoolId || `school-${id}`, name: profile.institutionName || profile.schoolName || "Linked School", board: "", city: "", website: profile.website || "", contactPerson: profile.principalName || "", subscription: "Free when one Scholyn Career Fair is completed each academic year", counselorIds: [`counselor-${id}`] }],
            counselors: [{ id: `counselor-${id}`, name: profile.name || profile.counselorName || "School Counselor", email: profile.email, type: "School Counselor", schoolId: profile.schoolId || `school-${id}`, canManagePrivateStudents: false }],
            students: [{ id: `student-${id}`, name: profile.name || "Student", email: profile.email, classLevel: profile.classLevel || "", stream: profile.stream || "", schoolId: profile.schoolId || `school-${id}`, counselorId: `counselor-${id}`, interests: [], savedCareers: [], savedUniversities: [], personalNotes: [], psychometricStatus: "Not purchased" }],
            universities: [],
            programs: [], careerFairs: [], fairApplications: [], workshopRequests: [], workshopProposals: [], counselorNotes: [], roadmaps: [], universityRecommendations: [], followups: [], broadcasts: []
        };
        await firestoreApi.setDoc(firestoreApi.doc(db, collections.dashboardStores, profile.uid), { ownerUid: profile.uid, role: profile.role, updatedAt: firestoreApi.serverTimestamp(), store }, { merge: true });
    }

    async function getProfile(uid) {
        const snap = await firestoreApi.getDoc(firestoreApi.doc(db, collections.users, uid));
        return snap.exists() ? snap.data() : null;
    }

    function redirectByRole(role) {
        const next = new URLSearchParams(location.search).get("next");
        if (next) {
            const url = new URL(next, location.href);
            if (url.origin === location.origin) return location.href = url.href;
        }
        location.href = redirects[normalizeRole(role)] || "../student/dashboard.html";
    }

    function normalizeRole(role) {
        const value = String(role || "").trim().toLowerCase();
        if (value === "counsellor" || value === "counselor" || value === "schoolcounselor" || value === "school-counselor") return "schoolCounselor";
        return value;
    }

    function createSchoolCode() {
        return `SCH-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    function value(id) {
        return document.getElementById(id)?.value.trim() || "";
    }

    function setBusy(form, busy, text = "Please wait...") {
        const button = form.querySelector("button[type='submit']");
        if (!button) return;
        if (busy) {
            button.dataset.originalText = button.textContent.trim();
            button.disabled = true;
            button.textContent = text;
        }
        else {
            button.disabled = false;
            button.textContent = button.dataset.originalText || button.textContent;
        }
    }

    function showMessage(message, type = "info") {
        let box = document.querySelector(".auth-message");
        const form = document.querySelector("form");
        if (!box && form) {
            box = document.createElement("div");
            box.className = "auth-message";
            form.prepend(box);
        }
        if (!box) return;
        box.textContent = message;
        box.style.cssText = `margin-bottom:16px;padding:12px 14px;border-radius:12px;font-size:14px;background:${type === "error" ? "#fef2f2" : "#eff6ff"};color:${type === "error" ? "#991b1b" : "#1e40af"};`;
    }

    function showGuard(message) {
        let loader = document.getElementById("dashboardAuthLoader");
        if (!loader) {
            loader = document.createElement("div");
            loader.id = "dashboardAuthLoader";
            loader.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#f8fafc;color:#0f172a;font-family:Poppins,Arial,sans-serif;text-align:center;padding:24px;";
            document.body.appendChild(loader);
        }
        loader.innerHTML = `<div><strong style="display:block;font-size:18px;margin-bottom:8px;">Scholyn</strong><span>${escapeHTML(message)}</span></div>`;
        loader.style.display = "flex";
    }

    function hideGuard() {
        const loader = document.getElementById("dashboardAuthLoader");
        if (loader) loader.style.display = "none";
    }

    function setupPasswordToggles() {
        document.querySelectorAll(".password-toggle").forEach(button => button.addEventListener("click", () => {
            const input = button.closest(".input-box")?.querySelector("input");
            if (!input) return;
            input.type = input.type === "password" ? "text" : "password";
        }));
    }

    function setupConditionalFields() {
        const studentClass = document.getElementById("studentClass");
        const streamField = document.getElementById("streamField");
        if (studentClass && streamField) {
            const toggle = () => streamField.style.display = ["11", "12"].includes(studentClass.value) ? "block" : "none";
            studentClass.addEventListener("change", toggle);
            toggle();
        }
    }

    function setupPlaceholderLinks() {
        document.querySelectorAll('a[href="javascript:void(0)"]').forEach(link => {
            const text = link.textContent.toLowerCase();
            link.href = text.includes("privacy") || text.includes("terms") || text.includes("contact") ? "../index.html#footer" : "#";
        });
    }

    function escapeHTML(value) {
        return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
    }
})();
=======
document.addEventListener("DOMContentLoaded", () => {
    wirePasswordToggles();
    wireConditionalFields();
    wireRoleSelectionLinks();
    wireGoogleSignIn();
    setupProfileCompletionMode();

    document.querySelectorAll("form").forEach(form => {
        form.addEventListener("submit", async event => {
            const action = form.getAttribute("action");

            if (action && action !== "#") return;

            event.preventDefault();
            await handleAuthSubmit(form);
        });
    });
});

const authRoutes = {
    loginForm: "../index.html",
    adminRegisterForm: "../index.html",
    studentRegisterForm: "../index.html",
    schoolRegisterForm: "../index.html",
    counselorRegisterForm: "../index.html"
};

const AUTH_DASHBOARD_STORE_KEY = "scholynDashboardStore.v1";
const AUTH_DEMO_SCHOOL = {
    id: "school-dps-dwarka",
    name: "Delhi Public School Dwarka",
    schoolCode: "SCH-4728",
    approvalStatus: "Approved",
    subscription: "Free - Career Fair Eligible",
    counselorIds: ["counselor-ria"]
};

async function handleAuthSubmit(form) {
    setFormBusy(form, true);

    try {
        await handlePrototypeSubmit(form);
    }
    catch (error) {
        showFormMessage(form, formatAuthError(error));
    }
    finally {
        setFormBusy(form, false);
    }
}

function wireGoogleSignIn() {
    document.querySelectorAll(".google-btn").forEach(button => {
        button.addEventListener("click", async () => {
            const form = button.closest("form") || document.getElementById("loginForm");
            if (!form) return;

            setButtonBusy(button, true, "Opening Google...");

            try {
                const backend = await getScholynBackend();

                if (!backend?.signInWithGoogle) {
                    throw new Error("Google sign-in is not available on this setup.");
                }

                const session = await backend.signInWithGoogle();
                savePrototypeSession(form, session);
                window.location.href = getRouteForSession("loginForm", session);
            }
            catch (error) {
                showFormMessage(form, formatAuthError(error));
            }
            finally {
                setButtonBusy(button, false);
            }
        });
    });
}

async function handlePrototypeSubmit(form) {
    const backend = await getScholynBackend();

    if (form.id === "forgotPasswordForm") {
        const identifier = getFieldValue(form, ["resetIdentifier", "email"]);
        await backend.sendPasswordReset(identifier);
        showFormMessage(form, "Password reset link sent. Please check your email or mobile.");
        setTimeout(() => {
            window.location.href = "login.html";
        }, 900);
        return;
    }

    let session;

    if (form.id === "loginForm") {
        session = await backend.signIn({
            email: getFieldValue(form, ["email"]),
            password: getFieldValue(form, ["password"])
        });
    }
    else {
        validatePasswordConfirmation(form);
        const role = getRoleFromForm(form.id);
        if (!role) {
            throw new Error("This account type is not available. Scholyn login supports Admin, School, School Counselor and Student only.");
        }
        const profile = await prepareProfileForRole(role, collectProfile(form), backend);
        if (await shouldCompleteExistingProfile(form, backend)) {
            session = await backend.completeProfile({
                role,
                profile
            });
        }
        else {
            session = await backend.registerUser({
                role,
                email: getPrimaryEmail(form),
                password: getFieldValue(form, ["password"]),
                profile
            });
        }
    }

    const target = getRouteForSession(form.id, session);
    syncRegistrationToLocalStore(session);
    sendSafeRegistrationCopy(session);
    savePrototypeSession(form, session);
    window.location.href = target;
}

function savePrototypeSession(form, session = {}) {
    try {
        const isLogin = form.id === "loginForm";
        const profile = isLogin ? (session.profile || {}) : collectProfile(form);
        const role = session.role || (!isLogin ? getRoleFromForm(form.id) : "");
        const payload = {
            formId: form.id,
            createdAt: new Date().toISOString(),
            uid: session.uid || "",
            role,
            provider: session.provider || "local",
            displayName: session.displayName || getDisplayName(profile),
            email: session.email || getPrimaryEmail(form),
            schoolName: profile.schoolName || session.profile?.schoolName || "",
            universityName: profile.universityName || session.profile?.universityName || "",
            subscriptionStatus: session.subscriptionStatus || session.profile?.subscriptionStatus || getDefaultSubscriptionStatus(role),
            needsProfile: Boolean(session.needsProfile || !role),
            profile: {
                ...(session.profile || {}),
                ...profile
            }
        };

        localStorage.setItem("scholynPrototypeSession", JSON.stringify(payload));
    }
    catch (error) {
        console.warn("Could not save Scholyn session", error);
    }
}

function getRoleFromForm(formId) {
    const roles = {
        adminRegisterForm: "admin",
        studentRegisterForm: "student",
        schoolRegisterForm: "school",
        counselorRegisterForm: "counselor",
        loginForm: ""
    };

    return roles[formId] || "";
}

function getRouteForSession(formId, session = {}) {
    const requestedRedirect = getRequestedRedirect();

    if (session.needsProfile || !session.role) {
        const url = new URL("role-selection.html", window.location.href);
        url.searchParams.set("completeProfile", "1");
        if (requestedRedirect) url.searchParams.set("redirect", requestedRedirect);
        return url.href;
    }

    return authRoutes[formId] || "../index.html";
}

async function shouldCompleteExistingProfile(form, backend) {
    if (!isRegisterForm(form)) return false;
    if (!backend?.completeProfile) return false;
    if (new URLSearchParams(window.location.search).get("completeProfile") !== "1") return false;

    const session = backend.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();
    return Boolean(session?.uid);
}

function isRegisterForm(form) {
    return [
        "adminRegisterForm",
        "studentRegisterForm",
        "schoolRegisterForm",
        "counselorRegisterForm"
    ].includes(form.id);
}

function getRequestedRedirect() {
    const redirect = new URLSearchParams(window.location.search).get("redirect");
    if (!redirect) return "";

    try {
        const url = new URL(redirect, window.location.href);
        if (url.origin !== window.location.origin) return "";
        return url.href;
    }
    catch (error) {
        return "";
    }
}

function collectProfile(form) {
    const profile = {};

    form.querySelectorAll("input, select, textarea").forEach(field => {
        if (!field.id || field.type === "password" || field.type === "checkbox") return;
        profile[field.id] = field.value.trim();
    });

    profile.role = getRoleFromForm(form.id);
    profile.displayName = getDisplayName(profile);
    return profile;
}

async function prepareProfileForRole(role, profile, backend) {
    if (role === "admin") {
        return {
            ...profile,
            accountStatus: "active",
            subscriptionStatus: "active"
        };
    }

    if (role === "school") {
        return {
            ...profile,
            fullname: profile.principalName || profile.fullname || profile.schoolName,
            displayName: profile.schoolName || profile.displayName,
            accountStatus: "pending-approval",
            approvalStatus: "Pending Approval",
            subscriptionStatus: "pending-approval",
            pricingModel: "Free next year if at least one Scholyn Career Fair is conducted in the academic year; otherwise Rs 5,000 annual platform fee.",
            schoolCode: "",
            careerFairCount: 0
        };
    }

    if (role === "counselor" || role === "student") {
        const school = await getApprovedSchoolByCode(profile.schoolCode, backend);
        if (!school) {
            throw new Error("School code not found or not approved yet. Please ask your school for the approved Scholyn school code.");
        }

        return {
            ...profile,
            schoolCode: normalizeSchoolCode(profile.schoolCode),
            schoolId: school.id,
            schoolName: school.name,
            accountStatus: "active",
            subscriptionStatus: role === "student" ? "free" : "school-linked",
            counselorType: role === "counselor" ? "school" : undefined,
            organizationType: role === "counselor" ? "school" : undefined,
            classLevel: profile.studentClass || profile.classLevel || "",
            studentClass: profile.studentClass || profile.classLevel || "",
            stream: profile.stream || ""
        };
    }

    return profile;
}

function getDefaultSubscriptionStatus(role) {
    if (role === "admin") return "active";
    if (role === "student") return "free";
    if (role === "school") return "pending-approval";
    if (role === "counselor") return "school-linked";
    return "pending-profile";
}

function getPrimaryEmail(form) {
    return getFieldValue(form, ["email", "officialEmail", "schoolEmail"]);
}

function getDisplayName(profile) {
    return profile.fullname || profile.principalName || profile.schoolName || profile.email || profile.officialEmail || profile.schoolEmail || "Scholyn User";
}

async function getApprovedSchoolByCode(code, backend) {
    const normalizedCode = normalizeSchoolCode(code);
    if (!normalizedCode) return null;

    const store = getAuthDashboardStore();
    const localSchool = (store.schools || []).find(school =>
        normalizeSchoolCode(school.schoolCode) === normalizedCode &&
        String(school.approvalStatus || "Approved").toLowerCase().includes("approved")
    ) || null;

    if (localSchool) return localSchool;

    try {
        if (backend?.getDashboardStore) {
            const cloudStore = await backend.getDashboardStore();
            const cloudSchool = (cloudStore?.schools || []).find(school =>
                normalizeSchoolCode(school.schoolCode) === normalizedCode &&
                String(school.approvalStatus || "Approved").toLowerCase().includes("approved")
            ) || null;

            if (cloudSchool) {
                localStorage.setItem(AUTH_DASHBOARD_STORE_KEY, JSON.stringify({
                    ...getAuthDashboardStore(),
                    ...cloudStore
                }));
                return cloudSchool;
            }
        }
    }
    catch (error) {
        console.warn("Could not validate school code from Firebase", error);
    }

    return null;
}

function normalizeSchoolCode(code) {
    return String(code || "").trim().toUpperCase();
}

function getAuthDashboardStore() {
    const defaults = getAuthDefaultStore();

    try {
        const stored = JSON.parse(localStorage.getItem(AUTH_DASHBOARD_STORE_KEY) || "null");
        if (stored && Array.isArray(stored.schools)) {
            const hasDemoSchool = stored.schools.some(school => normalizeSchoolCode(school.schoolCode) === AUTH_DEMO_SCHOOL.schoolCode);
            if (!hasDemoSchool) stored.schools.unshift({ ...AUTH_DEMO_SCHOOL });
            return { ...defaults, ...stored };
        }
    }
    catch (error) {
        console.warn("Could not read dashboard store for school code validation", error);
    }

    localStorage.setItem(AUTH_DASHBOARD_STORE_KEY, JSON.stringify(defaults));
    return defaults;
}

function getApprovedSchoolByCodeLocal(code) {
    const normalizedCode = normalizeSchoolCode(code);
    const store = getAuthDashboardStore();
    return (store.schools || []).find(school =>
        normalizeSchoolCode(school.schoolCode) === normalizedCode &&
        String(school.approvalStatus || "Approved").toLowerCase().includes("approved")
    ) || null;
}

function getAuthDefaultStore() {
    return {
        activeSchoolId: AUTH_DEMO_SCHOOL.id,
        activeCounselorId: "counselor-ria",
        activeStudentId: "student-aanya",
        schools: [{ ...AUTH_DEMO_SCHOOL }],
        counselors: [
            {
                id: "counselor-ria",
                name: "Ria Mehra",
                email: "ria.mehra@dpsdwarka.edu",
                mobile: "",
                schoolId: AUTH_DEMO_SCHOOL.id,
                schoolCode: AUTH_DEMO_SCHOOL.schoolCode,
                type: "School Counselor",
                canManagePrivateStudents: true
            }
        ],
        students: [],
        careerFairs: [],
        workshopRequests: [],
        counselorNotes: [],
        roadmaps: [],
        followups: [],
        counselingBookings: [],
        supportTickets: [],
        notifications: [],
        payments: []
    };
}

function syncRegistrationToLocalStore(session = {}) {
    if (!session?.role || !session.uid) return;

    const store = getAuthDashboardStore();
    const profile = session.profile || {};
    const now = new Date().toISOString();

    if (session.role === "school") {
        upsertAuthRecord(store.schools, {
            id: session.uid,
            name: profile.schoolName || session.displayName || "School",
            principalName: profile.principalName || profile.fullname || "",
            careerCounselorName: profile.careerCounselorName || "",
            email: session.email || profile.email || "",
            mobile: profile.mobile || "",
            website: profile.website || "",
            address: profile.address || "",
            studentCount: profile.studentCount || "",
            schoolCode: profile.schoolCode || "",
            approvalStatus: profile.approvalStatus || "Pending Approval",
            subscription: "Pending Approval",
            careerFairCount: Number(profile.careerFairCount || 0),
            counselorIds: [],
            registeredAt: profile.createdAt || now
        });
    }

    if (session.role === "counselor") {
        const school = getApprovedSchoolByCodeLocal(profile.schoolCode);
        const counselor = {
            id: session.uid,
            name: profile.fullname || session.displayName || "School Counselor",
            email: session.email || profile.email || "",
            mobile: profile.mobile || "",
            schoolId: profile.schoolId || school?.id || "",
            schoolCode: normalizeSchoolCode(profile.schoolCode),
            schoolName: profile.schoolName || school?.name || "",
            type: "School Counselor",
            accountStatus: "Active",
            canManagePrivateStudents: false,
            registeredAt: now
        };
        upsertAuthRecord(store.counselors, counselor);
        const linkedSchool = store.schools.find(item => item.id === counselor.schoolId);
        if (linkedSchool) {
            linkedSchool.counselorIds = Array.isArray(linkedSchool.counselorIds) ? linkedSchool.counselorIds : [];
            if (!linkedSchool.counselorIds.includes(counselor.id)) linkedSchool.counselorIds.push(counselor.id);
        }
    }

    if (session.role === "student") {
        const school = getApprovedSchoolByCodeLocal(profile.schoolCode);
        const schoolCounselor = (store.counselors || []).find(item => item.schoolId === (profile.schoolId || school?.id));
        upsertAuthRecord(store.students, {
            id: session.uid,
            name: profile.fullname || session.displayName || "Student",
            email: session.email || profile.email || "",
            mobile: profile.mobile || "",
            classLevel: profile.studentClass || profile.classLevel || "",
            stream: profile.stream || "",
            schoolId: profile.schoolId || school?.id || "",
            schoolCode: normalizeSchoolCode(profile.schoolCode),
            schoolName: profile.schoolName || school?.name || "",
            counselorId: schoolCounselor?.id || "",
            accountStatus: "Active",
            savedCareers: [],
            savedUniversities: [],
            savedExams: [],
            personalNotes: [],
            registeredAt: now
        });
    }

    localStorage.setItem(AUTH_DASHBOARD_STORE_KEY, JSON.stringify(store));
}

function upsertAuthRecord(list, record) {
    const index = list.findIndex(item => item.id === record.id);
    if (index >= 0) list[index] = { ...list[index], ...record };
    else list.unshift(record);
}

function sendSafeRegistrationCopy(session = {}) {
    const endpoint = window.SCHOLYN_SHEETS_WEBHOOK_URL || "";
    if (!endpoint || !session?.role) return;

    const profile = session.profile || {};
    const payload = {
        type: "registration",
        date: new Date().toISOString(),
        role: session.role,
        name: session.displayName || profile.fullname || profile.schoolName || "",
        mobile: profile.mobile || "",
        email: session.email || profile.email || "",
        school: profile.schoolName || "",
        schoolCode: profile.schoolCode || "",
        status: profile.approvalStatus || profile.accountStatus || "Active"
    };

    fetch(endpoint, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    }).catch(error => {
        console.warn("Could not send Google Sheet copy", error);
    });
}

function validatePasswordConfirmation(form) {
    const password = getFieldValue(form, ["password"]);
    const confirmPassword = getFieldValue(form, ["confirmPassword"]);

    if (confirmPassword && password !== confirmPassword) {
        throw new Error("Password and confirm password do not match.");
    }
}

function getFieldValue(form, ids) {
    for (const id of ids) {
        const field = form.querySelector(`#${id}`);
        if (field && field.value.trim()) return field.value.trim();
    }

    return "";
}

function showFormMessage(form, message) {
    let note = form.querySelector(".form-message");

    if (!note) {
        note = document.createElement("p");
        note.className = "form-message";
        form.appendChild(note);
    }

    note.textContent = message;
}

function formatAuthError(error) {
    const message = String(error?.message || error || "");
    const code = String(error?.code || "");
    const combined = `${code} ${message}`.toLowerCase();

    if (combined.includes("api-key-not-valid")) {
        return "Firebase rejected this API key. Copy the latest Web app config from Firebase Console > Project settings > General, then check that the API key restriction allows localhost and your GitHub Pages domain.";
    }

    if (combined.includes("unauthorized-domain")) {
        return "Firebase login is blocked for this domain. Add localhost, 127.0.0.1 and your GitHub Pages domain in Firebase Authentication > Settings > Authorized domains.";
    }

    if (combined.includes("permission-denied") || combined.includes("missing or insufficient permissions")) {
        return "Firebase login worked, but Firestore rules blocked profile saving. Publish the Firestore rules from this project in Firebase Console > Firestore Database > Rules.";
    }

    if (combined.includes("auth/invalid-credential") || combined.includes("auth/user-not-found") || combined.includes("auth/wrong-password")) {
        return "No account found with these login details. Please create a new account first.";
    }

    if (combined.includes("auth/email-already-in-use")) {
        return "This email already has a Scholyn account. Try logging in. If the first signup was interrupted, use the same password and this page will finish setup.";
    }

    if (combined.includes("auth/weak-password")) {
        return "Please use a stronger password with at least 6 characters.";
    }

    return message || "Something went wrong. Please try again.";
}

function setFormBusy(form, isBusy) {
    const button = form.querySelector("button[type='submit']");
    if (!button) return;

    if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent.trim();
    }

    button.disabled = isBusy;
    button.textContent = isBusy ? "Please wait..." : button.dataset.originalText;
}

function setButtonBusy(button, isBusy, busyText = "Please wait...") {
    if (!button) return;

    if (!button.dataset.originalText) {
        button.dataset.originalText = button.textContent.trim();
    }

    button.disabled = isBusy;
    button.textContent = isBusy ? busyText : button.dataset.originalText;
}

function wireRoleSelectionLinks() {
    if (!document.querySelector(".role-grid")) return;

    const params = new URLSearchParams(window.location.search);
    const isCompletion = params.get("completeProfile") === "1";
    const redirect = params.get("redirect") || "";

    if (isCompletion) {
        const heading = document.querySelector(".auth-heading h2");
        const copy = document.querySelector(".auth-heading p");
        const brandCopy = document.querySelector(".brand p");

        if (heading) heading.textContent = "Complete Your Profile";
        if (copy) copy.textContent = "Choose how you want to use Scholyn. This unlocks the correct dashboard and premium access rules.";
        if (brandCopy) brandCopy.textContent = "Finish account setup";
    }

    document.querySelectorAll(".role-grid a[href]").forEach(link => {
        const url = new URL(link.getAttribute("href"), window.location.href);
        if (isCompletion) url.searchParams.set("completeProfile", "1");
        if (redirect) url.searchParams.set("redirect", redirect);
        link.setAttribute("href", url.pathname.split("/").pop() + url.search);
    });
}

async function setupProfileCompletionMode() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("completeProfile") !== "1") return;

    const form = document.querySelector("form");
    if (!form || !isRegisterForm(form)) return;

    const backend = await getScholynBackend();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readStoredSession();

    if (!session?.uid) {
        window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        return;
    }

    const heading = document.querySelector(".auth-heading h2");
    const copy = document.querySelector(".auth-heading p");
    const button = form.querySelector("button[type='submit']");
    const emailField = form.querySelector("#email, #officialEmail, #schoolEmail");

    if (heading) heading.textContent = `Complete ${getReadableRole(getRoleFromForm(form.id))} Profile`;
    if (copy) copy.textContent = "Your login is ready. Add your role details so Scholyn can open the correct dashboard.";
    if (button) button.textContent = "Complete Profile";

    if (emailField && session.email && !emailField.value) {
        emailField.value = session.email;
        emailField.readOnly = true;
    }

    form.querySelectorAll("#password, #confirmPassword").forEach(field => {
        field.required = false;
        const group = field.closest(".form-group");
        if (group) group.style.display = "none";
    });
}

function getReadableRole(role) {
    const labels = {
        admin: "Admin",
        student: "Student",
        school: "School",
        counselor: "School Counselor"
    };
    return labels[role] || "Account";
}

function readStoredSession() {
    try {
        return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null");
    }
    catch (error) {
        return null;
    }
}

async function getScholynBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;

    return new Promise(resolve => {
        const timeout = window.setTimeout(() => {
            resolve(window.ScholynFirebase);
        }, 1200);

        window.addEventListener("scholyn-firebase-ready", () => {
            window.clearTimeout(timeout);
            resolve(window.ScholynFirebase);
        }, { once: true });
    });
}

function wirePasswordToggles() {
    document.querySelectorAll(".password-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = button.parentElement?.querySelector("input");
            const icon = button.querySelector("i");

            if (!input) return;

            const shouldShow = input.type === "password";
            input.type = shouldShow ? "text" : "password";

            if (icon) {
                icon.className = shouldShow ? "bi bi-eye-slash" : "bi bi-eye";
            }
        });
    });
}

function wireConditionalFields() {
    const studentClass = document.getElementById("studentClass");
    const streamField = document.getElementById("streamField");
    const organizationType = document.getElementById("organizationType");
    const schoolField = document.getElementById("schoolField");
    const universityField = document.getElementById("universityField");

    if (studentClass && streamField) {
        const updateStream = () => {
            const needsStream = ["11", "12"].includes(studentClass.value);
            streamField.style.display = needsStream ? "" : "none";
        };

        studentClass.addEventListener("change", updateStream);
        updateStream();
    }

    if (organizationType && schoolField && universityField) {
        const updateOrganization = () => {
            const value = organizationType.value;
            schoolField.style.display = value === "school" ? "" : "none";
            universityField.style.display = value === "university" ? "" : "none";
        };

        organizationType.addEventListener("change", updateOrganization);
        updateOrganization();
    }
}
>>>>>>> Stashed changes
