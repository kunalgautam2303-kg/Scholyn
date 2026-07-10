/* ==========================================================
   Scholyn Firebase Service with local fallback
========================================================== */

const FIREBASE_SDK_VERSION = "12.15.0";
const LOCAL_AUTH_USERS_KEY = "scholynAuthUsers.v1";
const LOCAL_SESSION_KEY = "scholynPrototypeSession";
const LOCAL_DASHBOARD_STORE_KEY = "scholynDashboardStore.v1";
const LOCAL_COUNSELOR_MESSAGE_KEY = "scholynCounselorMessages.v1";
const LOCAL_COUNSELOR_BOOKING_KEY = "scholynCounselorBookings.v1";

const firebaseConfig = window.SCHOLYN_FIREBASE_CONFIG || {};
const firebaseCollections = {
    users: "users",
    adminProfiles: "adminProfiles",
    studentProfiles: "studentProfiles",
    schoolProfiles: "schoolProfiles",
    counselorProfiles: "counselorProfiles",
    universityProfiles: "universityProfiles",
    dashboardStores: "dashboardStores",
    counselorRequests: "counselorRequests",
    careerSessions: "careerSessions",
    ...(window.SCHOLYN_FIREBASE_COLLECTIONS || {})
};

const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
purgeLegacyLocalPasswords();
window.ScholynFirebase = localDevelopment ? createLocalFirebaseService() : null;

if (hasUsableFirebaseConfig(firebaseConfig)) {
    initializeFirebaseService();
}
else {
    announceFirebaseReady(false, localDevelopment ? "local-test" : "unavailable");
}

async function initializeFirebaseService() {
    try {
        const [appModule, authModule, firestoreModule] = await Promise.all([
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
        ]);

        const app = appModule.initializeApp(firebaseConfig);
        const auth = authModule.getAuth(app);
        const db = firestoreModule.getFirestore(app);

        window.ScholynFirebase = createCloudFirebaseService({
            auth,
            db,
            authModule,
            firestoreModule
        });

        authModule.onAuthStateChanged(auth, async user => {
            if (!user) return;

            try {
                const profile = await window.ScholynFirebase.getUserProfile(user.uid);
                if (profile) {
                    saveLocalSession({
                        uid: user.uid,
                        role: profile.role || "",
                        email: user.email || profile.email || "",
                        displayName: profile.displayName || user.displayName || user.email || "Scholyn User",
                        profile,
                        provider: "firebase",
                        needsProfile: !profile.role
                    });
                }
            }
            catch (error) {
                console.warn("Could not refresh Firebase profile", error);
            }
        });

        announceFirebaseReady(true, "firebase");
    }
    catch (error) {
        console.warn("Firebase could not be initialized.", error);
        window.ScholynFirebase = localDevelopment ? createLocalFirebaseService() : null;
        announceFirebaseReady(false, localDevelopment ? "local-test" : "unavailable");
    }
}

function createCloudFirebaseService(context) {
    const { auth, db, authModule, firestoreModule } = context;
        const {
            addDoc,
            collection,
            doc,
            getDoc,
            serverTimestamp,
            setDoc
        } = firestoreModule;

    return {
        mode: "firebase",
        isEnabled: () => true,

        async registerUser({ role, email, password, profile }) {
            assertSelfServiceRole(role);
            if (!email || !password) {
                throw new Error("Email and password are required.");
            }

            const credential = await createOrRecoverEmailCredential({
                auth,
                authModule,
                email,
                password,
                role
            });
            const user = credential.user;
            const displayName = profile.displayName || profile.fullname || profile.schoolName || profile.universityName || email;

            await authModule.updateProfile(user, { displayName }).catch(() => {});

            const existingProfile = await getUserProfileSafely(this, user.uid, user.email || email);

            if (existingProfile?.role && existingProfile.role !== role) {
                throw new Error(`This email is already registered as ${existingProfile.role}. Please login with that account.`);
            }

            const payload = sanitizeForFirestore({
                ...(existingProfile || {}),
                ...profile,
                uid: user.uid,
                email: user.email || email,
                role,
                displayName,
                subscriptionStatus: getDefaultSubscriptionStatus(role),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            const cloudProfileSaved = await saveUserProfileDocumentsSafely({
                db,
                firestoreModule,
                payload,
                role,
                userId: user.uid
            });

            const session = {
                uid: user.uid,
                role,
                email: user.email || email,
                displayName,
                profile: withoutFirestoreSentinels(payload),
                provider: "firebase",
                needsProfile: false,
                cloudProfileSaved
            };
            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        async completeProfile({ role, profile }) {
            assertSelfServiceRole(role);
            const user = auth.currentUser || await waitForAuthUser(authModule, auth);

            if (!user) {
                throw new Error("Please login before completing your profile.");
            }

            const email = user.email || profile.email || profile.officialEmail || profile.schoolEmail || "";
            const displayName = profile.displayName || profile.fullname || profile.schoolName || profile.universityName || email || "Scholyn User";
            await authModule.updateProfile(user, { displayName }).catch(() => {});

            const existingProfile = await getUserProfileSafely(this, user.uid, email) || {};
            assertSelfServiceRole(role, existingProfile.role);
            const payload = sanitizeForFirestore({
                ...existingProfile,
                ...profile,
                uid: user.uid,
                email,
                role,
                displayName,
                subscriptionStatus: profile.subscriptionStatus || existingProfile.subscriptionStatus || getDefaultSubscriptionStatus(role),
                onboardingStatus: profile.onboardingStatus || existingProfile.onboardingStatus || "",
                paymentStatus: profile.paymentStatus || existingProfile.paymentStatus || "",
                isOnboarded: profile.isOnboarded === true || existingProfile.isOnboarded === true,
                updatedAt: serverTimestamp()
            });

            const cloudProfileSaved = await saveUserProfileDocumentsSafely({
                db,
                firestoreModule,
                payload,
                role,
                userId: user.uid
            });

            const session = {
                uid: user.uid,
                role,
                email,
                displayName,
                profile: withoutFirestoreSentinels(payload),
                provider: "firebase",
                needsProfile: false,
                cloudProfileSaved
            };

            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        async signIn({ email, password }) {
            if (!email || !email.includes("@")) {
                throw new Error("Firebase login needs an email address. Use email for live testing.");
            }

            const credential = await authModule.signInWithEmailAndPassword(auth, email, password);
            const profile = await getUserProfileSafely(this, credential.user.uid, credential.user.email || email) || {};
            const role = profile?.role || "";
            const session = {
                uid: credential.user.uid,
                role,
                email: credential.user.email || email,
                displayName: profile?.displayName || credential.user.displayName || email,
                profile: profile || {},
                provider: "firebase",
                needsProfile: !role
            };
            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        async signInWithGoogle() {
            const provider = new authModule.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });

            const credential = await authModule.signInWithPopup(auth, provider);
            const profile = await getUserProfileSafely(this, credential.user.uid, credential.user.email || "") || {};
            const role = profile?.role || "";
            const session = {
                uid: credential.user.uid,
                role,
                email: credential.user.email || "",
                displayName: profile?.displayName || credential.user.displayName || credential.user.email || "Scholyn User",
                profile: profile || {},
                provider: "firebase",
                needsProfile: !role
            };

            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        async getCurrentSession() {
            return new Promise(resolve => {
                const unsubscribe = authModule.onAuthStateChanged(auth, async user => {
                    unsubscribe();

                    if (!user) {
                        localStorage.removeItem(LOCAL_SESSION_KEY);
                        resolve(null);
                        return;
                    }

                    let profile = {};

                    profile = await getUserProfileSafely(this, user.uid, user.email || "") || {};

                    const role = profile.role || "";
                    const session = {
                        uid: user.uid,
                        role,
                        email: user.email || profile.email || "",
                        displayName: profile.displayName || user.displayName || user.email || "Scholyn User",
                        profile,
                        provider: "firebase",
                        needsProfile: !role
                    };

                    saveLocalSession(session);
                    if (session.role) upsertLocalUser(session);
                    resolve(session);
                });
            });
        },

        async signOut() {
            await authModule.signOut(auth);
            localStorage.removeItem(LOCAL_SESSION_KEY);
        },

        async sendPasswordReset(identifier) {
            if (!identifier || !identifier.includes("@")) {
                throw new Error("Enter the email address registered with Firebase.");
            }
            await authModule.sendPasswordResetEmail(auth, identifier);
            return true;
        },

        async getUserProfile(uid) {
            if (!uid) return null;
            try {
                const snapshot = await getDoc(doc(db, firebaseCollections.users, uid));
                return snapshot.exists() ? normalizeFirestoreData(snapshot.data()) : null;
            }
            catch (error) {
                const fallback = getLocalUserByUidOrEmail(uid);
                if (fallback) return normalizeLocalProfile(fallback);
                throw error;
            }
        },

        async saveCareer(career) {
            const session = await this.getCurrentSession();
            if (!session?.uid) {
                throw new Error("Please login to save careers.");
            }

            const profile = await this.getUserProfile(session.uid) || {};
            const savedCareers = mergeSavedCareer(profile.savedCareers, career);
            const payload = sanitizeForFirestore({
                savedCareers,
                updatedAt: serverTimestamp()
            });

            await setDoc(doc(db, firebaseCollections.users, session.uid), payload, { merge: true });

            if ((profile.role || session.role) === "student") {
                await setDoc(doc(db, firebaseCollections.studentProfiles, session.uid), payload, { merge: true });
            }

            const updatedSession = {
                ...session,
                profile: {
                    ...(session.profile || {}),
                    savedCareers
                }
            };
            saveLocalSession(updatedSession);
            return savedCareers;
        },

        async removeCareer(careerId) {
            const session = await this.getCurrentSession();
            if (!session?.uid) {
                throw new Error("Please login to update saved careers.");
            }

            const profile = await this.getUserProfile(session.uid) || {};
            const savedCareers = normalizeSavedCareers(profile.savedCareers)
                .filter(item => item.id !== careerId);
            const payload = sanitizeForFirestore({
                savedCareers,
                updatedAt: serverTimestamp()
            });

            await setDoc(doc(db, firebaseCollections.users, session.uid), payload, { merge: true });

            if ((profile.role || session.role) === "student") {
                await setDoc(doc(db, firebaseCollections.studentProfiles, session.uid), payload, { merge: true });
            }

            const updatedSession = {
                ...session,
                profile: {
                    ...(session.profile || {}),
                    savedCareers
                }
            };
            saveLocalSession(updatedSession);
            return savedCareers;
        },

        async saveDashboardStore(store) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to save dashboard data.");
            await setDoc(doc(db, firebaseCollections.dashboardStores, session.uid), {
                ...sanitizeForFirestore(store),
                ownerUid: session.uid,
                updatedAt: serverTimestamp()
            }, { merge: true });
        },

        async getDashboardStore() {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to load dashboard data.");
            const snapshot = await getDoc(doc(db, firebaseCollections.dashboardStores, session.uid));
            if (!snapshot.exists()) return null;
            const data = normalizeFirestoreData(snapshot.data());
            delete data.updatedAt;
            return data;
        },

        async saveCounselorRequest(payload) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before requesting guidance.");
            const request = sanitizeForFirestore({
                ...payload,
                ownerUid: session.uid,
                createdAt: serverTimestamp(),
                localCreatedAt: payload.createdAt || new Date().toISOString()
            });
            await addDoc(collection(db, firebaseCollections.counselorRequests), request);

            if (["appointment", "guidance"].includes(payload.actionType)) {
                await addDoc(collection(db, firebaseCollections.careerSessions), {
                    ...request,
                    sessionType: payload.actionType,
                    status: "Requested"
                });
            }
        },

        async saveRecord(collectionName, payload) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before saving account data.");
            await addDoc(collection(db, collectionName), sanitizeForFirestore({
                ...payload,
                ownerUid: session.uid,
                createdAt: serverTimestamp()
            }));
        }
    };
}

function createLocalFirebaseService() {
    return {
        mode: "local",
        isEnabled: () => false,

        async registerUser({ role, email, password, profile }) {
            assertSelfServiceRole(role);
            const users = readLocalList(LOCAL_AUTH_USERS_KEY);
            const existingIndex = users.findIndex(user => user.email?.toLowerCase() === String(email || "").toLowerCase());

            if (existingIndex >= 0) {
                throw new Error("This email is already registered. Please login instead.");
            }

            const uid = createLocalId("user");
            const displayName = profile.displayName || profile.fullname || profile.schoolName || profile.universityName || email || "Scholyn User";
            const user = {
                uid,
                role,
                email,
                displayName,
                subscriptionStatus: getDefaultSubscriptionStatus(role),
                profile: {
                    ...profile,
                    subscriptionStatus: getDefaultSubscriptionStatus(role)
                },
                provider: "local",
                updatedAt: new Date().toISOString()
            };

            users.unshift(user);

            localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
            saveLocalSession(user);
            return user;
        },

        async completeProfile({ role, profile }) {
            assertSelfServiceRole(role);
            const session = await this.getCurrentSession();
            assertSelfServiceRole(role, session?.role);
            const email = session?.email || profile.email || profile.officialEmail || profile.schoolEmail || "";
            const uid = session?.uid || createLocalId("user");
            const displayName = profile.displayName || profile.fullname || profile.schoolName || profile.universityName || email || "Scholyn User";
            const user = {
                ...(session || {}),
                uid,
                role,
                email,
                displayName,
                profile: {
                    ...(session?.profile || {}),
                    ...profile,
                    role,
                    displayName,
                    subscriptionStatus: profile.subscriptionStatus || session?.profile?.subscriptionStatus || session?.subscriptionStatus || getDefaultSubscriptionStatus(role),
                    onboardingStatus: profile.onboardingStatus || session?.profile?.onboardingStatus || session?.onboardingStatus || "",
                    paymentStatus: profile.paymentStatus || session?.profile?.paymentStatus || session?.paymentStatus || "",
                    isOnboarded: profile.isOnboarded === true || session?.profile?.isOnboarded === true || session?.isOnboarded === true
                },
                subscriptionStatus: profile.subscriptionStatus || session?.profile?.subscriptionStatus || session?.subscriptionStatus || getDefaultSubscriptionStatus(role),
                onboardingStatus: profile.onboardingStatus || session?.profile?.onboardingStatus || session?.onboardingStatus || "",
                paymentStatus: profile.paymentStatus || session?.profile?.paymentStatus || session?.paymentStatus || "",
                isOnboarded: profile.isOnboarded === true || session?.profile?.isOnboarded === true || session?.isOnboarded === true,
                provider: "local",
                needsProfile: false,
                updatedAt: new Date().toISOString()
            };

            const users = readLocalList(LOCAL_AUTH_USERS_KEY);
            const existingIndex = users.findIndex(item => item.uid === uid || item.email?.toLowerCase() === email.toLowerCase());

            if (existingIndex >= 0) {
                users[existingIndex] = user;
            }
            else {
                users.unshift(user);
            }

            localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
            saveLocalSession(user);
            return user;
        },

        async signIn({ email }) {
            const users = readLocalList(LOCAL_AUTH_USERS_KEY);
            const user = users.find(item => item.email?.toLowerCase() === String(email || "").toLowerCase());

            if (!user) {
                throw new Error("No account found for this email. Please create a new account first.");
            }

            saveLocalSession(user);
            return user;
        },

        async signInWithGoogle() {
            throw new Error("Google sign-in needs a valid Firebase web app config. Please fix Firebase first, then try again.");
        },

        async getCurrentSession() {
            try {
                return JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || "null");
            }
            catch (error) {
                return null;
            }
        },

        async signOut() {
            localStorage.removeItem(LOCAL_SESSION_KEY);
        },

        async sendPasswordReset() {
            return true;
        },

        async getUserProfile(uid) {
            return readLocalList(LOCAL_AUTH_USERS_KEY).find(user => user.uid === uid) || null;
        },

        async saveCareer(career) {
            const session = await this.getCurrentSession();
            if (!session?.uid) {
                throw new Error("Please login to save careers.");
            }

            const savedCareers = mergeSavedCareer(session.profile?.savedCareers, career);
            const updatedSession = {
                ...session,
                profile: {
                    ...(session.profile || {}),
                    savedCareers
                }
            };
            saveLocalSession(updatedSession);
            upsertLocalUser(updatedSession);
            return savedCareers;
        },

        async removeCareer(careerId) {
            const session = await this.getCurrentSession();
            if (!session?.uid) {
                throw new Error("Please login to update saved careers.");
            }

            const savedCareers = normalizeSavedCareers(session.profile?.savedCareers)
                .filter(item => item.id !== careerId);
            const updatedSession = {
                ...session,
                profile: {
                    ...(session.profile || {}),
                    savedCareers
                }
            };
            saveLocalSession(updatedSession);
            upsertLocalUser(updatedSession);
            return savedCareers;
        },

        async saveDashboardStore(store) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to save dashboard data.");
            localStorage.setItem(`${LOCAL_DASHBOARD_STORE_KEY}.${session.uid}`, JSON.stringify({ ...store, ownerUid: session.uid }));
        },

        async getDashboardStore() {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to load dashboard data.");
            try {
                return JSON.parse(localStorage.getItem(`${LOCAL_DASHBOARD_STORE_KEY}.${session.uid}`) || "null");
            }
            catch (error) {
                return null;
            }
        },

        async saveCounselorRequest(payload) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before requesting guidance.");
            const key = payload.actionType === "message" ? LOCAL_COUNSELOR_MESSAGE_KEY : LOCAL_COUNSELOR_BOOKING_KEY;
            const items = readLocalList(key);
            items.unshift({ ...payload, ownerUid: session.uid });
            localStorage.setItem(key, JSON.stringify(items));
        },

        async saveRecord(collectionName, payload) {
            const session = await this.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before saving account data.");
            const key = `scholynCollection.${collectionName}.v1`;
            const items = readLocalList(key);
            items.unshift({ ...payload, ownerUid: session.uid, id: payload.id || createLocalId(collectionName) });
            localStorage.setItem(key, JSON.stringify(items));
        }
    };
}

async function saveUserProfileDocumentsSafely({ db, firestoreModule, payload, role, userId }) {
    const { doc, setDoc } = firestoreModule;

    try {
        await setDoc(doc(db, firebaseCollections.users, userId), payload, { merge: true });
        await setDoc(doc(db, getRoleCollection(role), userId), payload, { merge: true });
        return true;
    }
    catch (error) {
        console.warn("Firebase Auth succeeded, but Firestore profile save failed.", error);
        return false;
    }
}

async function getUserProfileSafely(service, uid, email = "") {
    try {
        const profile = await service.getUserProfile(uid);
        if (profile) return profile;
    }
    catch (error) {
        console.warn("Could not load cloud profile. Using local profile fallback when available.", error);
    }

    const fallback = getLocalUserByUidOrEmail(uid, email);
    return fallback ? normalizeLocalProfile(fallback) : null;
}

async function createOrRecoverEmailCredential({ auth, authModule, email, password, role }) {
    try {
        return await authModule.createUserWithEmailAndPassword(auth, email, password);
    }
    catch (error) {
        const combined = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();

        if (!combined.includes("email-already-in-use")) {
            throw error;
        }

        try {
            return await authModule.signInWithEmailAndPassword(auth, email, password);
        }
        catch (signInError) {
            throw new Error(`This email already has a Scholyn account. Please login first, or use forgot password if you do not remember it.`);
        }
    }
}

function getLocalUserByUidOrEmail(uid, email = "") {
    const normalizedEmail = String(email || "").toLowerCase();

    return readLocalList(LOCAL_AUTH_USERS_KEY).find(user =>
        (uid && user.uid === uid) ||
        (normalizedEmail && String(user.email || "").toLowerCase() === normalizedEmail)
    ) || null;
}

function normalizeLocalProfile(user) {
    const profile = user.profile || {};

    return {
        ...profile,
        uid: user.uid || profile.uid || "",
        email: user.email || profile.email || "",
        role: user.role || profile.role || "",
        displayName: user.displayName || profile.displayName || profile.fullname || profile.schoolName || profile.universityName || user.email || "Scholyn User",
        subscriptionStatus: user.subscriptionStatus || profile.subscriptionStatus || getDefaultSubscriptionStatus(user.role || profile.role || "")
    };
}

function waitForAuthUser(authModule, auth) {
    return new Promise(resolve => {
        const unsubscribe = authModule.onAuthStateChanged(auth, user => {
            unsubscribe();
            resolve(user || null);
        });
    });
}

function getDefaultSubscriptionStatus(role) {
    if (role === "admin") return "active";
    if (role === "student") return "free";
    if (role === "school") return "pending-approval";
    if (role === "counselor") return "school-linked";
    if (role === "university") return "disabled";
    return "pending-profile";
}

function normalizeSavedCareers(items) {
    if (!Array.isArray(items)) return [];

    return items
        .map(item => {
            if (!item) return null;
            if (typeof item === "string") {
                return {
                    id: slugifyForId(item),
                    name: item,
                    domainId: "",
                    domainName: "",
                    url: ""
                };
            }

            return {
                id: item.id || slugifyForId(item.name),
                name: item.name || item.title || "Saved Career",
                domainId: item.domainId || "",
                domainName: item.domainName || "",
                url: item.url || "",
                savedAt: item.savedAt || new Date().toISOString()
            };
        })
        .filter(Boolean);
}

function mergeSavedCareer(items, career) {
    const savedCareers = normalizeSavedCareers(items)
        .filter(item => item.id !== career.id);

    savedCareers.unshift({
        id: career.id || slugifyForId(career.name),
        name: career.name || "Saved Career",
        domainId: career.domainId || "",
        domainName: career.domainName || "",
        url: career.url || "",
        savedAt: career.savedAt || new Date().toISOString()
    });

    return savedCareers.slice(0, 100);
}

function upsertLocalUser(session) {
    const { password, passwordHash, salt, ...safeSession } = session || {};
    const users = readLocalList(LOCAL_AUTH_USERS_KEY);
    const existingIndex = users.findIndex(user =>
        user.uid === session.uid ||
        (user.email && session.email && user.email.toLowerCase() === session.email.toLowerCase())
    );

    if (existingIndex >= 0) {
        const { password: oldPassword, passwordHash: oldHash, salt: oldSalt, ...safeExisting } = users[existingIndex] || {};
        users[existingIndex] = {
            ...safeExisting,
            ...safeSession
        };
    }
    else {
        users.unshift(safeSession);
    }

    localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
}

function hasUsableFirebaseConfig(config) {
    const required = ["apiKey", "authDomain", "projectId", "appId"];
    return required.every(key => {
        const value = String(config[key] || "").trim();
        return value && !value.includes("YOUR_") && !value.includes("PASTE_");
    });
}

function getRoleCollection(role) {
    const map = {
        admin: firebaseCollections.adminProfiles,
        student: firebaseCollections.studentProfiles,
        school: firebaseCollections.schoolProfiles,
        counselor: firebaseCollections.counselorProfiles,
        university: firebaseCollections.universityProfiles
    };
    return map[role] || firebaseCollections.users;
}

function saveLocalSession(session) {
    const { password, passwordHash, salt, ...safeSession } = session || {};
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({
        ...withoutFirestoreSentinels(safeSession),
        createdAt: new Date().toISOString()
    }));
}

function assertSelfServiceRole(role, existingRole = "") {
    const normalized = String(role || "").toLowerCase();
    const current = String(existingRole || "").toLowerCase();
    if (!["student", "school", "counselor"].includes(normalized)) {
        throw new Error("This account role requires administrator provisioning.");
    }
    if (current && current !== normalized) {
        throw new Error("Account roles cannot be changed from the browser.");
    }
}

function purgeLegacyLocalPasswords() {
    try {
        const users = JSON.parse(localStorage.getItem(LOCAL_AUTH_USERS_KEY) || "[]");
        if (!Array.isArray(users)) return;
        const cleaned = users.map(({ password, passwordHash, salt, ...user }) => user);
        localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(cleaned));
        const session = JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || "null");
        if (session) {
            const { password, passwordHash, salt, ...safeSession } = session;
            localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(safeSession));
        }
    }
    catch (error) {
        console.warn("Could not clean legacy local test credentials.", error);
    }
}

function readLocalList(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(parsed) ? parsed : [];
    }
    catch (error) {
        return [];
    }
}

function sanitizeForFirestore(value) {
    if (Array.isArray(value)) return value.map(sanitizeForFirestore);
    if (!value || typeof value !== "object") return value === undefined ? "" : value;

    return Object.fromEntries(
        Object.entries(value)
            .filter(([, item]) => item !== undefined)
            .map(([key, item]) => [key, sanitizeForFirestore(item)])
    );
}

function normalizeFirestoreData(value) {
    if (Array.isArray(value)) return value.map(normalizeFirestoreData);
    if (!value || typeof value !== "object") return value;
    if (typeof value.toDate === "function") return value.toDate().toISOString();

    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, normalizeFirestoreData(item)])
    );
}

function withoutFirestoreSentinels(value) {
    if (Array.isArray(value)) return value.map(withoutFirestoreSentinels);
    if (!value || typeof value !== "object") return value;
    if (value._methodName || value.isEqual) return new Date().toISOString();

    return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, withoutFirestoreSentinels(item)])
    );
}

function createLocalId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function slugifyForId(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || createLocalId("item");
}

function announceFirebaseReady(enabled, mode) {
    window.dispatchEvent(new CustomEvent("scholyn-firebase-ready", {
        detail: { enabled, mode }
    }));
}
