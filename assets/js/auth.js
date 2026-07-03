"use strict";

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
