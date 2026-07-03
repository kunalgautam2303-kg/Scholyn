"use strict";

(() => {
    const FIREBASE_VERSION = "10.12.5";
    const scriptUrl = document.currentScript ? document.currentScript.src : new URL("../assets/js/auth.js", window.location.href).href;
    const moduleUrl = (fileName) => new URL(fileName, scriptUrl).href;
    const firebaseUrl = (packageName) => `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/${packageName}.js`;

    let auth;
    let db;
    let firebaseCollections;
    let authApi;
    let firestoreApi;

    const roleRedirects = {
        student: "../student/dashboard.html",
        school: "../school/dashboard.html",
        counselor: "../counselor/dashboard.html",
        counsellor: "../counselor/dashboard.html",
        university: "../university/dashboard.html",
        admin: "../dashboard/dashboard.html"
    };

    document.addEventListener("DOMContentLoaded", () => {
        initializePasswordToggles();
        initializeConditionalFields();
        initializePlaceholderLinks();
        initializeFirebaseAuth().catch((error) => {
            console.error(error);
            showAuthMessage("Firebase could not start. Check assets/js/firebase-config.js.", "error");
        });
    });

    async function initializeFirebaseAuth() {
        const [configModule, appModule, authModule, firestoreModule] = await Promise.all([
            import(moduleUrl("firebase-config.js")),
            import(firebaseUrl("firebase-app")),
            import(firebaseUrl("firebase-auth")),
            import(firebaseUrl("firebase-firestore"))
        ]);

        const { firebaseConfig } = configModule;
        firebaseCollections = configModule.firebaseCollections || {
            users: "users",
            students: "students",
            schools: "schools",
            counselors: "counselors",
            universities: "universities",
            dashboardStores: "dashboardStores"
        };

        if (!firebaseConfig || String(firebaseConfig.projectId || "").includes("PASTE_VALUE_HERE")) {
            throw new Error("Firebase config is incomplete.");
        }

        const app = appModule.initializeApp(firebaseConfig);
        auth = authModule.getAuth(app);
        db = firestoreModule.getFirestore(app);
        authApi = authModule;
        firestoreApi = firestoreModule;

        bindAuthForms();
    }

    function bindAuthForms() {
        const loginForm = document.getElementById("loginForm");
        const studentForm = document.getElementById("studentRegisterForm");
        const counselorForm = document.getElementById("counsellorRegisterForm");
        const schoolForm = document.getElementById("schoolRegisterForm");
        const universityForm = document.getElementById("universityRegisterForm");
        const forgotPasswordForm = document.getElementById("forgotPasswordForm");

        if (loginForm) loginForm.addEventListener("submit", handleLogin);
        if (studentForm) studentForm.addEventListener("submit", (event) => handleRegistration(event, "student"));
        if (counselorForm) counselorForm.addEventListener("submit", (event) => handleRegistration(event, "counselor"));
        if (schoolForm) schoolForm.addEventListener("submit", (event) => handleRegistration(event, "school"));
        if (universityForm) universityForm.addEventListener("submit", (event) => handleRegistration(event, "university"));
        if (forgotPasswordForm) forgotPasswordForm.addEventListener("submit", handleForgotPassword);
    }

    async function handleLogin(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const email = readValue("email");
        const password = readValue("password");

        if (!email || !password) {
            showAuthMessage("Enter your email and password.", "error");
            return;
        }

        setFormBusy(form, true, "Logging in...");

        try {
            const credential = await authApi.signInWithEmailAndPassword(auth, email, password);
            const profile = await getUserProfile(credential.user.uid);

            if (!profile || !profile.role) {
                window.location.href = "role-selection.html";
                return;
            }

            redirectByRole(profile.role);
        }
        catch (error) {
            console.error(error);
            showAuthMessage(getFriendlyAuthError(error), "error");
        }
        finally {
            setFormBusy(form, false);
        }
    }

    async function handleRegistration(event, role) {
        event.preventDefault();
        const form = event.currentTarget;
        const email = getRegistrationEmail(role);
        const password = readValue("password");
        const confirmPassword = readValue("confirmPassword");

        if (!email || !password) {
            showAuthMessage("Email and password are required.", "error");
            return;
        }

        if (password !== confirmPassword) {
            showAuthMessage("Password and confirm password do not match.", "error");
            return;
        }

        setFormBusy(form, true, "Creating account...");

        try {
            const credential = await authApi.createUserWithEmailAndPassword(auth, email, password);
            const profile = buildProfile(role, credential.user.uid, email);

            await authApi.updateProfile(credential.user, {
                displayName: profile.displayName || profile.name || profile.institutionName || "USSC Connect User"
            });

            await saveUserProfile(profile);
            await seedDashboardStore(profile);
            redirectByRole(role);
        }
        catch (error) {
            console.error(error);
            showAuthMessage(getFriendlyAuthError(error), "error");
        }
        finally {
            setFormBusy(form, false);
        }
    }

    async function handleForgotPassword(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const email = readValue("email");

        if (!email) {
            showAuthMessage("Enter your registered email address.", "error");
            return;
        }

        setFormBusy(form, true, "Sending reset link...");

        try {
            await authApi.sendPasswordResetEmail(auth, email);
            showAuthMessage("Password reset link sent. Check your inbox.", "success");
        }
        catch (error) {
            console.error(error);
            showAuthMessage(getFriendlyAuthError(error), "error");
        }
        finally {
            setFormBusy(form, false);
        }
    }

    function buildProfile(role, uid, email) {
        const nowPayload = {
            uid,
            email,
            role,
            subscriptionStatus: role === "student" ? "free" : "pending_activation",
            createdAt: firestoreApi.serverTimestamp(),
            updatedAt: firestoreApi.serverTimestamp()
        };

        if (role === "student") {
            return {
                ...nowPayload,
                displayName: readValue("fullname"),
                name: readValue("fullname"),
                mobile: readValue("mobile"),
                classLevel: readValue("studentClass"),
                stream: readValue("stream"),
                schoolName: readValue("schoolName"),
                city: readValue("city"),
                state: readValue("state"),
                careerInterest: readValue("careerInterest")
            };
        }

        if (role === "school") {
            return {
                ...nowPayload,
                displayName: readValue("schoolName"),
                institutionName: readValue("schoolName"),
                mobile: readValue("mobile"),
                contactPerson: readValue("contactPerson"),
                designation: readValue("designation"),
                city: readValue("city"),
                state: readValue("state"),
                board: readValue("board")
            };
        }

        if (role === "university") {
            return {
                ...nowPayload,
                displayName: readValue("universityName"),
                institutionName: readValue("universityName"),
                mobile: readValue("mobile"),
                contactPerson: readValue("contactPerson"),
                designation: readValue("designation"),
                city: readValue("city"),
                state: readValue("state"),
                universityType: readValue("universityType")
            };
        }

        return {
            ...nowPayload,
            displayName: readValue("fullname"),
            name: readValue("fullname"),
            mobile: readValue("mobile"),
            designation: readValue("designation"),
            experience: readValue("experience"),
            organizationType: readValue("organizationType"),
            schoolName: readValue("schoolName"),
            universityName: readValue("universityName"),
            city: readValue("city"),
            state: readValue("state"),
            linkedin: readValue("linkedin"),
            website: readValue("website"),
            about: readValue("about")
        };
    }

    async function saveUserProfile(profile) {
        const userRef = firestoreApi.doc(db, firebaseCollections.users, profile.uid);
        await firestoreApi.setDoc(userRef, profile, { merge: true });

        const roleCollection = getRoleCollection(profile.role);
        if (roleCollection) {
            await firestoreApi.setDoc(firestoreApi.doc(db, roleCollection, profile.uid), profile, { merge: true });
        }
    }

    async function seedDashboardStore(profile) {
        const storeRef = firestoreApi.doc(db, firebaseCollections.dashboardStores, profile.uid);
        const storeSnap = await firestoreApi.getDoc(storeRef);
        if (storeSnap.exists()) return;

        await firestoreApi.setDoc(storeRef, {
            ownerUid: profile.uid,
            role: profile.role,
            updatedAt: firestoreApi.serverTimestamp(),
            store: buildInitialDashboardStore(profile)
        });
    }

    function buildInitialDashboardStore(profile) {
        const suffix = profile.uid.slice(0, 8);
        const schoolId = `school-${suffix}`;
        const counselorId = `counselor-${suffix}`;
        const studentId = `student-${suffix}`;
        const universityId = `university-${suffix}`;

        const schoolName = profile.role === "school" ? profile.institutionName : (profile.schoolName || "Linked School Pending");
        const universityName = profile.role === "university" ? profile.institutionName : (profile.universityName || "University Profile Pending");
        const counselorName = profile.role === "counselor" ? profile.name : "School Counselor Pending";
        const studentName = profile.role === "student" ? profile.name : "Student Profile Pending";

        return {
            activeStudentId: studentId,
            activeSchoolId: schoolId,
            activeCounselorId: counselorId,
            activeUniversityId: universityId,
            schools: [{
                id: schoolId,
                name: schoolName,
                board: profile.board || "",
                city: profile.city || "",
                website: "",
                contactPerson: profile.contactPerson || "",
                subscription: profile.role === "school" ? "Pending Activation" : "Linked Pending",
                counselorIds: [counselorId]
            }],
            counselors: [{
                id: counselorId,
                name: counselorName,
                email: profile.email,
                type: profile.role === "counselor" ? "Independent Counselor" : "School Counselor",
                schoolId: profile.role === "counselor" ? "" : schoolId,
                canManagePrivateStudents: true
            }],
            students: [{
                id: studentId,
                name: studentName,
                email: profile.email,
                classLevel: profile.classLevel || "",
                stream: profile.stream || profile.careerInterest || "",
                schoolId: profile.role === "student" ? schoolId : "",
                counselorId,
                interests: profile.careerInterest ? [profile.careerInterest] : [],
                savedCareers: [],
                savedUniversities: [],
                personalNotes: [],
                psychometricStatus: "Not purchased"
            }],
            universities: [{
                id: universityId,
                name: universityName,
                city: profile.city || "",
                website: "",
                overview: "Complete the university profile after activation.",
                subscription: profile.role === "university" ? "Pending Activation" : "Not linked"
            }],
            programs: [],
            careerFairs: [],
            fairApplications: [],
            workshopRequests: [],
            workshopProposals: [],
            counselorNotes: [],
            roadmaps: [],
            universityRecommendations: [],
            followups: [],
            broadcasts: []
        };
    }

    async function getUserProfile(uid) {
        const snap = await firestoreApi.getDoc(firestoreApi.doc(db, firebaseCollections.users, uid));
        return snap.exists() ? snap.data() : null;
    }

    function redirectByRole(role) {
        const normalizedRole = normalizeRole(role);
        const next = getSafeNextUrl();

        if (next) {
            window.location.href = next;
            return;
        }

        window.location.href = roleRedirects[normalizedRole] || "../student/dashboard.html";
    }

    function getSafeNextUrl() {
        const params = new URLSearchParams(window.location.search);
        const next = params.get("next");
        if (!next) return "";

        try {
            const url = new URL(next, window.location.href);
            if (url.origin !== window.location.origin) return "";
            return url.href;
        }
        catch (error) {
            return "";
        }
    }

    function getRoleCollection(role) {
        const normalizedRole = normalizeRole(role);
        if (normalizedRole === "student") return firebaseCollections.students;
        if (normalizedRole === "school") return firebaseCollections.schools;
        if (normalizedRole === "counselor") return firebaseCollections.counselors;
        if (normalizedRole === "university") return firebaseCollections.universities;
        return "";
    }

    function normalizeRole(role) {
        return String(role || "").trim().toLowerCase() === "counsellor" ? "counselor" : String(role || "").trim().toLowerCase();
    }

    function getRegistrationEmail(role) {
        if (role === "school") return readValue("schoolEmail");
        if (role === "university") return readValue("officialEmail");
        return readValue("email");
    }

    function readValue(id) {
        const element = document.getElementById(id);
        return element ? element.value.trim() : "";
    }

    function setFormBusy(form, isBusy, busyText = "Please wait...") {
        const button = form.querySelector("button[type='submit']");
        if (!button) return;

        if (isBusy) {
            button.dataset.originalText = button.textContent.trim();
            button.disabled = true;
            button.textContent = busyText;
        }
        else {
            button.disabled = false;
            button.textContent = button.dataset.originalText || button.textContent;
        }
    }

    function showAuthMessage(message, type = "info") {
        let box = document.querySelector(".auth-message");
        const form = document.querySelector("form");

        if (!box) {
            box = document.createElement("div");
            box.className = "auth-message";
            box.setAttribute("role", "status");
            if (form) form.prepend(box);
        }

        box.textContent = message;
        box.dataset.type = type;
        box.style.cssText = "margin-bottom:16px;padding:12px 14px;border-radius:12px;font-size:14px;background:#eff6ff;color:#1e40af;";

        if (type === "error") {
            box.style.background = "#fef2f2";
            box.style.color = "#991b1b";
        }
        if (type === "success") {
            box.style.background = "#ecfdf5";
            box.style.color = "#065f46";
        }
    }

    function getFriendlyAuthError(error) {
        const code = String(error && error.code ? error.code : "");
        if (code.includes("auth/invalid-credential") || code.includes("auth/wrong-password")) return "Invalid email or password.";
        if (code.includes("auth/user-not-found")) return "No account found with this email.";
        if (code.includes("auth/email-already-in-use")) return "An account already exists with this email.";
        if (code.includes("auth/weak-password")) return "Password should be at least 6 characters.";
        if (code.includes("auth/invalid-email")) return "Enter a valid email address.";
        if (String(error.message || "").includes("Firebase config is incomplete")) return "Firebase config is incomplete. Paste your Firebase values in assets/js/firebase-config.js.";
        return "Something went wrong. Please try again.";
    }

    function initializePasswordToggles() {
        document.querySelectorAll(".password-toggle").forEach(button => {
            button.addEventListener("click", () => {
                const input = button.closest(".input-box")?.querySelector("input");
                const icon = button.querySelector("i");
                if (!input) return;

                input.type = input.type === "password" ? "text" : "password";
                if (icon) icon.className = input.type === "password" ? "bi bi-eye" : "bi bi-eye-slash";
            });
        });
    }

    function initializeConditionalFields() {
        const organizationType = document.getElementById("organizationType");
        const schoolField = document.getElementById("schoolField");
        const universityField = document.getElementById("universityField");
        const studentClass = document.getElementById("studentClass");
        const streamField = document.getElementById("streamField");

        if (organizationType) {
            const toggleOrganizationFields = () => {
                const value = organizationType.value;
                if (schoolField) schoolField.style.display = value === "school" ? "block" : "none";
                if (universityField) universityField.style.display = value === "university" ? "block" : "none";
            };
            organizationType.addEventListener("change", toggleOrganizationFields);
            toggleOrganizationFields();
        }

        if (studentClass && streamField) {
            const toggleStreamField = () => {
                streamField.style.display = ["11", "12"].includes(studentClass.value) ? "block" : "none";
            };
            studentClass.addEventListener("change", toggleStreamField);
            toggleStreamField();
        }
    }

    function initializePlaceholderLinks() {
        document.querySelectorAll('a[href="javascript:void(0)"]').forEach(link => {
            const label = link.textContent.trim().toLowerCase();
            if (label.includes("privacy")) link.href = "../index.html#footer";
            else if (label.includes("terms")) link.href = "../index.html#footer";
            else if (label.includes("contact")) link.href = "../index.html#footer";
            else link.href = "#";
        });
    }
})();
