"use strict";

(() => {
    const FIREBASE_VERSION = "10.12.5";
    const scriptUrl = document.currentScript ? document.currentScript.src : new URL("../assets/js/auth.js", window.location.href).href;
    const isGuard = document.currentScript?.dataset.dashboardGuard === "true" || document.body.classList.contains("suite-body");
    const moduleUrl = (fileName) => new URL(fileName, scriptUrl).href;
    const firebaseUrl = (packageName) => `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/${packageName}.js`;

    let auth;
    let db;
    let authApi;
    let firestoreApi;
    let collections;

    const redirects = {
        student: "../student/dashboard.html",
        school: "../school/dashboard.html",
        counselor: "../counselor/dashboard.html",
        counsellor: "../counselor/dashboard.html",
        university: "../university/dashboard.html",
        admin: "../dashboard/dashboard.html"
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
        collections = configModule.firebaseCollections || { users: "users", dashboardStores: "dashboardStores" };
    }

    function guardDashboard() {
        authApi.onAuthStateChanged(auth, async (user) => {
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
        if (path.includes("/counselor/")) return "counselor";
        if (path.includes("/university/dashboard") || path.includes("/university-connect/")) return "university";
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
        const universityForm = document.getElementById("universityRegisterForm");

        if (loginForm) loginForm.addEventListener("submit", login);
        if (studentForm) studentForm.addEventListener("submit", (event) => register(event, "student"));
        if (counselorForm) counselorForm.addEventListener("submit", (event) => register(event, "counselor"));
        if (schoolForm) schoolForm.addEventListener("submit", (event) => register(event, "school"));
        if (universityForm) universityForm.addEventListener("submit", (event) => register(event, "university"));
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

    async function register(event, role) {
        event.preventDefault();
        const form = event.currentTarget;
        const email = role === "school" ? value("schoolEmail") : role === "university" ? value("officialEmail") : value("email");
        const password = value("password");
        if (password !== value("confirmPassword")) {
            showMessage("Password and confirm password do not match.", "error");
            return;
        }

        setBusy(form, true, "Creating account...");
        try {
            const result = await authApi.createUserWithEmailAndPassword(auth, email, password);
            const profile = buildProfile(result.user.uid, email, role);
            await authApi.updateProfile(result.user, { displayName: profile.displayName });
            await saveProfile(profile);
            await seedDashboardStore(profile);
            redirectByRole(role);
        }
        catch (error) {
            console.error(error);
            showMessage("Could not create account. Check email, password and Firestore rules.", "error");
        }
        finally {
            setBusy(form, false);
        }
    }

    function buildProfile(uid, email, role) {
        const base = { uid, email, role, subscriptionStatus: role === "student" ? "free" : "pending_activation", createdAt: firestoreApi.serverTimestamp(), updatedAt: firestoreApi.serverTimestamp() };
        if (role === "student") return { ...base, displayName: value("fullname"), name: value("fullname"), mobile: value("mobile"), classLevel: value("studentClass"), stream: value("stream"), schoolName: value("schoolName"), city: value("city"), state: value("state"), careerInterest: value("careerInterest") };
        if (role === "school") return { ...base, displayName: value("schoolName"), institutionName: value("schoolName"), mobile: value("mobile"), contactPerson: value("contactPerson"), designation: value("designation"), city: value("city"), state: value("state"), board: value("board") };
        if (role === "university") return { ...base, displayName: value("universityName"), institutionName: value("universityName"), mobile: value("mobile"), contactPerson: value("contactPerson"), designation: value("designation"), city: value("city"), state: value("state"), universityType: value("universityType") };
        return { ...base, displayName: value("fullname"), name: value("fullname"), mobile: value("mobile"), designation: value("designation"), experience: value("experience"), organizationType: value("organizationType"), schoolName: value("schoolName"), universityName: value("universityName"), city: value("city"), state: value("state"), linkedin: value("linkedin"), website: value("website"), about: value("about") };
    }

    async function saveProfile(profile) {
        await firestoreApi.setDoc(firestoreApi.doc(db, collections.users, profile.uid), profile, { merge: true });
        const collection = normalizeRole(profile.role) === "counselor" ? "counselors" : `${normalizeRole(profile.role)}s`;
        await firestoreApi.setDoc(firestoreApi.doc(db, collection, profile.uid), profile, { merge: true });
    }

    async function seedDashboardStore(profile) {
        const id = profile.uid.slice(0, 8);
        const store = {
            activeStudentId: `student-${id}`,
            activeSchoolId: `school-${id}`,
            activeCounselorId: `counselor-${id}`,
            activeUniversityId: `university-${id}`,
            schools: [{ id: `school-${id}`, name: profile.institutionName || profile.schoolName || "Linked School Pending", board: profile.board || "", city: profile.city || "", website: "", contactPerson: profile.contactPerson || "", subscription: "Pending Activation", counselorIds: [`counselor-${id}`] }],
            counselors: [{ id: `counselor-${id}`, name: profile.name || "Counselor Pending", email: profile.email, type: "Counselor", schoolId: profile.role === "counselor" ? "" : `school-${id}`, canManagePrivateStudents: true }],
            students: [{ id: `student-${id}`, name: profile.name || "Student Profile Pending", email: profile.email, classLevel: profile.classLevel || "", stream: profile.stream || profile.careerInterest || "", schoolId: profile.role === "student" ? `school-${id}` : "", counselorId: `counselor-${id}`, interests: profile.careerInterest ? [profile.careerInterest] : [], savedCareers: [], savedUniversities: [], personalNotes: [], psychometricStatus: "Not purchased" }],
            universities: [{ id: `university-${id}`, name: profile.institutionName || profile.universityName || "University Profile Pending", city: profile.city || "", website: "", overview: "Complete the profile after activation.", subscription: "Pending Activation" }],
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
            if (url.origin === location.origin) {
                location.href = url.href;
                return;
            }
        }
        location.href = redirects[normalizeRole(role)] || "../student/dashboard.html";
    }

    function normalizeRole(role) {
        const value = String(role || "").toLowerCase();
        return value === "counsellor" ? "counselor" : value;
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
        loader.innerHTML = `<div><strong style="display:block;font-size:18px;margin-bottom:8px;">USSC Connect</strong><span>${escapeHTML(message)}</span></div>`;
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
        const organizationType = document.getElementById("organizationType");
        const schoolField = document.getElementById("schoolField");
        const universityField = document.getElementById("universityField");
        if (organizationType) {
            const toggle = () => {
                if (schoolField) schoolField.style.display = organizationType.value === "school" ? "block" : "none";
                if (universityField) universityField.style.display = organizationType.value === "university" ? "block" : "none";
            };
            organizationType.addEventListener("change", toggle);
            toggle();
        }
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
