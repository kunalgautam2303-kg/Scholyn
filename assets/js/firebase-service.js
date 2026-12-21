/* ==========================================================
   Scholyn Firebase Service
   Phase 1: authoritative account state, school membership,
   verified student activation, and deletion requests.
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
    schoolCodes: "schoolCodes",
    schoolMemberships: "schoolMemberships",
    staffInvitations: "staffInvitations",
    accountDeletionRequests: "accountDeletionRequests",
    dashboardStores: "dashboardStores",
    counselorRequests: "counselorRequests",
    careerSessions: "careerSessions",
    ...(window.SCHOLYN_FIREBASE_COLLECTIONS || {})
};

const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
purgeLegacyLocalPasswords();
window.ScholynFirebase = localDevelopment ? createLocalFirebaseService() : null;

if (hasUsableFirebaseConfig(firebaseConfig)) initializeFirebaseService();
else announceFirebaseReady(false, localDevelopment ? "local-test" : "unavailable");

async function initializeFirebaseService() {
    try {
        const [appModule, authModule, firestoreModule] = await Promise.all([
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
            import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
        ]);

        const app = appModule.getApps()[0] || appModule.initializeApp(firebaseConfig);
        const auth = authModule.getAuth(app);
        const db = firestoreModule.getFirestore(app);
        window.ScholynFirebase = createCloudFirebaseService({ auth, db, authModule, firestoreModule });

        authModule.onAuthStateChanged(auth, async user => {
            if (!user) return;
            try {
                const profile = await window.ScholynFirebase.getUserProfile(user.uid);
                if (profile) saveLocalSession(buildSessionFromProfile(user, profile, "firebase"));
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
        runTransaction,
        serverTimestamp,
        setDoc
    } = firestoreModule;

    const service = {
        mode: "firebase",
        isEnabled: () => true,

        async registerUser({ role, email, password, profile }) {
            assertSelfServiceRole(role);
            if (!email || !password) throw new Error("Email and password are required.");

            const credential = await createOrRecoverEmailCredential({ auth, authModule, email, password });
            const user = credential.user;
            const existingProfile = await getUserProfileSafely(service, user.uid, user.email || email);
            if (existingProfile?.role && existingProfile.role !== role) {
                throw new Error(`This email is already registered as ${existingProfile.role}. Please login with that account.`);
            }

            const displayName = profile.displayName || profile.fullname || profile.schoolName || email;
            await authModule.updateProfile(user, { displayName }).catch(() => {});

            let authoritative = {
                ...(existingProfile || {}),
                ...profile,
                uid: user.uid,
                email: user.email || email,
                role,
                displayName,
                subscriptionStatus: existingProfile?.subscriptionStatus || profile.subscriptionStatus || getDefaultSubscriptionStatus(role)
            };
            let enrollmentSchool = null;
            let counselorInvitation = null;

            if (role === "student") {
                if (!authoritative.schoolCode) throw new Error("A valid Scholyn School Code is required.");
                enrollmentSchool = await resolveEnrollableSchool(authoritative.schoolCode, authoritative.associatedSchoolName, { db, firestoreModule });
                authoritative = applyPendingSchool(authoritative, enrollmentSchool);
                authoritative.mobileVerified = existingProfile?.mobileVerified === true;
                authoritative.emailVerified = existingProfile?.emailVerified === true;
                authoritative.accountStatus = existingProfile?.accountStatus === "deletion_requested"
                    ? "deletion_requested"
                    : (authoritative.mobileVerified || authoritative.emailVerified) ? "active" : "pending_email_verification";
                authoritative.status = authoritative.accountStatus;
                authoritative.schoolLinkStatus = "pending_school_approval";
                authoritative.subscriptionStatus = "school-pending";
            }
            else if (role === "counselor") {
                counselorInvitation = await resolveCounselorInvitation(authoritative.staffInviteCode, user.email || email, user.uid, { db, firestoreModule });
                enrollmentSchool = await resolveEnrollableSchool(counselorInvitation.schoolCode, counselorInvitation.schoolName, { db, firestoreModule });
                authoritative = applyPendingSchool(authoritative, enrollmentSchool);
                authoritative.staffInviteCode = counselorInvitation.invitationId;
                authoritative.accountStatus = "active";
                authoritative.status = "active";
                authoritative.schoolLinkStatus = "pending_school_approval";
                authoritative.subscriptionStatus = "school-pending";
            }
            else if (role === "school") {
                authoritative.approvalStatus = existingProfile?.approvalStatus || "pending_approval";
                authoritative.accountStatus = existingProfile?.accountStatus || "pending_approval";
                authoritative.schoolCode = existingProfile?.schoolCode || "";
                authoritative.subscriptionStatus = existingProfile?.subscriptionStatus || "inactive";
            }

            let payload = sanitizeForFirestore({
                ...authoritative,
                createdAt: existingProfile?.createdAt || serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            await saveUserProfileDocuments({ db, firestoreModule, payload, role, userId: user.uid });

            if (role === "school" && !payload.schoolCode) {
                const schoolCode = await reserveUniqueSchoolCode({ db, firestoreModule, userId: user.uid, schoolName: payload.schoolName });
                const attachment = { schoolCode, updatedAt: serverTimestamp() };
                const batch = firestoreModule.writeBatch(db);
                batch.update(firestoreModule.doc(db, firebaseCollections.users, user.uid), attachment);
                batch.update(firestoreModule.doc(db, firebaseCollections.schoolProfiles, user.uid), attachment);
                await batch.commit();
                payload = { ...payload, ...attachment };
            }

            if ((role === "student" || role === "counselor") && enrollmentSchool) {
                await savePendingMembership({
                    db,
                    firestoreModule,
                    userId: user.uid,
                    role,
                    profile: payload
                });
            }

            if (role === "counselor" && counselorInvitation) {
                await acceptCounselorInvitation({
                    db,
                    firestoreModule,
                    invitation: counselorInvitation,
                    userId: user.uid
                });
            }

            let session = buildSessionFromProfile(user, withoutFirestoreSentinels(payload), "firebase");
            session = await enrichSessionWithSchoolAccess(service, session, { db, firestoreModule });
            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        async completeProfile({ role, profile }) {
            assertSelfServiceRole(role);
            const user = auth.currentUser || await waitForAuthUser(authModule, auth);
            if (!user) throw new Error("Please login before completing your profile.");

            const existing = await getUserProfileSafely(service, user.uid, user.email || "") || {};
            assertSelfServiceRole(role, existing.role);
            const email = user.email || existing.email || profile.email || "";
            const displayName = profile.displayName || existing.displayName || profile.fullname || profile.schoolName || email || "Scholyn User";
            await authModule.updateProfile(user, { displayName }).catch(() => {});

            let payload = sanitizeForFirestore({
                ...existing,
                ...profile,
                uid: user.uid,
                email,
                role,
                displayName,
                schoolCode: existing.schoolCode || profile.schoolCode || "",
                schoolUid: existing.schoolUid || "",
                associatedSchoolName: existing.associatedSchoolName || profile.associatedSchoolName || profile.schoolName || "",
                schoolLinkStatus: existing.schoolLinkStatus || profile.schoolLinkStatus || "not_linked",
                accountStatus: existing.accountStatus || defaultAccountStatus(role),
                mobileVerified: existing.mobileVerified === true,
                subscriptionStatus: existing.subscriptionStatus || profile.subscriptionStatus || getDefaultSubscriptionStatus(role),
                updatedAt: serverTimestamp()
            });

            await saveUserProfileDocuments({ db, firestoreModule, payload, role, userId: user.uid });
            let session = buildSessionFromProfile(user, withoutFirestoreSentinels(payload), "firebase");
            session = await enrichSessionWithSchoolAccess(service, session, { db, firestoreModule });
            saveLocalSession(session);
            upsertLocalUser(session);
            return session;
        },

        // Independent career guidance never creates or edits a school role, membership or entitlement.
        async registerCareerGuide({ email, password, name, classLevel, mobile }) {
            name = String(name || "").trim();
            const number = String(mobile || "").trim().replace(/^\+91 ?/, "");
            if (!name || name.length > 100 || !["9", "10", "11", "12"].includes(classLevel)
                || !/^[6-9][0-9]{9}$/.test(number) || typeof password !== "string"
                || password.length < 8 || password.length > 128) {
                throw Object.assign(new Error("Check the student name, class, mobile number and password."), { code: "guidance/invalid-profile" });
            }
            const credential = await createOrRecoverEmailCredential({ auth, authModule, email, password });
            const user = credential.user;
            const account = await service.getUserProfile(user.uid);
            if (account?.role && (account.role !== "student" || account.accountStatus === "deletion_requested")) {
                throw Object.assign(new Error("Use your existing Scholyn sign-in for this account."), { code: "guidance/not-student" });
            }
            await authModule.reload(user);
            if (!user.emailVerified) {
                try {
                    await authModule.sendEmailVerification(user);
                } catch {
                    throw Object.assign(new Error("Couldn't send the verification email. Try again shortly to resend it."), { code: "guidance/email-not-sent" });
                } finally {
                    await service.signOut();
                }
                return { emailVerified: false };
            }
            await authModule.getIdToken(user, true);
            const ref = doc(db, "careerGuideProfiles", user.uid);
            if (!(await firestoreModule.getDocFromServer(ref)).exists()) {
                await setDoc(ref, { name, classLevel, mobile: "+91" + number, createdAt: serverTimestamp() });
            }
            return { emailVerified: true };
        },

        async removeCareerGuideProfile({ email, password }) {
            // Reauthenticate with email/password. Only remove the separate guide document;
            // the same Firebase identity may also have a school account.
            const { user } = await authModule.signInWithEmailAndPassword(auth, email, password);
            try {
                await firestoreModule.deleteDoc(doc(db, "careerGuideProfiles", user.uid));
            } finally {
                await service.signOut();
            }
        },

        async getCareerGuideSession() {
            const user = auth.currentUser || await waitForAuthUser(authModule, auth);
            if (!user || !user.email) return null;
            const ref = doc(db, "careerGuideProfiles", user.uid);
            const [record, institutional] = await Promise.all([
                firestoreModule.getDocFromServer(ref),
                firestoreModule.getDocFromServer(doc(db, firebaseCollections.users, user.uid))
            ]);
            if (auth.currentUser?.uid !== user.uid) return null;
            const account = institutional.exists() ? institutional.data() : null;
            if (account?.role && (account.role !== "student" || account.accountStatus === "deletion_requested")) return null;
            // Verification is read from the refreshed Firebase identity, not the self-entered profile.
            await authModule.reload(user);
            if (auth.currentUser?.uid !== user.uid) return null;
            if (!user.emailVerified) return { emailPending: true };
            if (!record.exists()) return null;
            return { uid: user.uid, role: "career-guide", provider: "firebase" };
        },

        async signIn({ email, password }) {
            if (!email || !email.includes("@")) throw new Error("Enter the email address registered with Scholyn.");
            const credential = await authModule.signInWithEmailAndPassword(auth, email, password);
            const profile = await getUserProfileSafely(service, credential.user.uid, credential.user.email || email) || {};
            let session = buildSessionFromProfile(credential.user, profile, "firebase");
            session = await enrichSessionWithSchoolAccess(service, session, { db, firestoreModule });
            saveLocalSession(session);
            if (session.role) upsertLocalUser(session);
            return session;
        },

        async signInWithGoogle() {
            const provider = new authModule.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: "select_account" });
            const credential = await authModule.signInWithPopup(auth, provider);
            const profile = await getUserProfileSafely(service, credential.user.uid, credential.user.email || "") || {};
            let session = buildSessionFromProfile(credential.user, profile, "firebase");
            session = await enrichSessionWithSchoolAccess(service, session, { db, firestoreModule });
            saveLocalSession(session);
            if (session.role) upsertLocalUser(session);
            return session;
        },

        async hasCurrentAdminAccess(uid) {
            const user = auth.currentUser;
            if (!uid || user?.uid !== uid) return false;
            // A refreshed Firebase claim, not the browser's profile mirror or UI mode, confirms admin authority.
            const token = await user.getIdTokenResult(true);
            return auth.currentUser?.uid === uid && token?.claims?.admin === true;
        },

        async getCurrentSession() {
            const user = auth.currentUser || await waitForAuthUser(authModule, auth);
            if (!user) {
                localStorage.removeItem(LOCAL_SESSION_KEY);
                return null;
            }
            const profile = await getUserProfileSafely(service, user.uid, user.email || "") || {};
            let session = buildSessionFromProfile(user, profile, "firebase");
            session = await enrichSessionWithSchoolAccess(service, session, { db, firestoreModule });
            saveLocalSession(session);
            if (session.role) upsertLocalUser(session);
            return session;
        },

        async signOut() {
            await authModule.signOut(auth);
            localStorage.removeItem(LOCAL_SESSION_KEY);
        },

        async sendStudentVerificationEmail() {
            const user = auth.currentUser;
            if (!user) throw new Error("Sign in again to verify your email.");
            const profile = await service.getUserProfile(user.uid);
            if (!profile || profile.role !== "student" || !["pending_email_verification", "pending_mobile_verification"].includes(profile.accountStatus)) {
                throw new Error("Email verification is not waiting on this student account.");
            }
            await authModule.reload(user);
            if (!user.emailVerified) await authModule.sendEmailVerification(user);
            return user.emailVerified;
        },

        async finishStudentEmailVerification() {
            const user = auth.currentUser;
            if (!user) throw new Error("Sign in again to verify your email.");
            await authModule.reload(user);
            if (!user.emailVerified) throw new Error("Open the verification link in your email first.");
            const token = await user.getIdTokenResult(true);
            const userRef = doc(db, firebaseCollections.users, user.uid);
            const profileRef = doc(db, firebaseCollections.studentProfiles, user.uid);
            await runTransaction(db, async transaction => {
                const account = (await transaction.get(userRef)).data();
                const mirror = (await transaction.get(profileRef)).data();
                if (!account || !mirror || account.role !== "student" || account.email !== token.claims.email || token.claims.email_verified !== true) {
                    throw new Error("This mailbox does not match the student account.");
                }
                if (account.accountStatus === "active" && account.emailVerified === true) return;
                if (!["pending_email_verification", "pending_mobile_verification"].includes(account.accountStatus)) {
                    throw new Error("This account cannot be activated from its current status.");
                }
                const values = { emailVerified: true, accountStatus: "active", status: "active", updatedAt: serverTimestamp() };
                transaction.update(userRef, values);
                transaction.update(profileRef, values);
            });
        },

        async sendPasswordReset(identifier) {
            if (!identifier || !identifier.includes("@")) throw new Error("Enter the email address registered with Firebase.");
            await authModule.sendPasswordResetEmail(auth, identifier);
            return true;
        },

        async getUserProfile(uid) {
            if (!uid) return null;
            const snapshot = await getDoc(doc(db, firebaseCollections.users, uid));
            return snapshot.exists() ? normalizeFirestoreData(snapshot.data()) : null;
        },

        async validateSchoolCode(schoolCode) {
            return resolveEnrollableSchool(schoolCode, "", { db, firestoreModule });
        },

        async getSchoolAccessState() {
            const session = await service.getCurrentSession();
            if (!session?.uid || !session.role) throw new Error("Please login first.");
            return {
                entitlementActive: session.profile?.entitlementActive === true,
                entitlementReason: session.profile?.entitlementReason || "",
                membershipStatus: session.profile?.membershipStatus || "",
                subscriptionStatus: session.profile?.subscriptionStatus || "",
                subscriptionEndsAt: session.profile?.subscriptionEndsAt || "",
                schoolCode: session.profile?.schoolCode || "",
                schoolName: session.profile?.associatedSchoolName || session.profile?.schoolName || "",
                studentSeatLimit: Number(session.profile?.studentSeatLimit || 0),
                counselorSeatLimit: Number(session.profile?.counselorSeatLimit || 0),
                studentSeatsUsed: Number(session.profile?.studentSeatsUsed || 0),
                counselorSeatsUsed: Number(session.profile?.counselorSeatsUsed || 0)
            };
        },

        async createCounselorInvitation({ name, email }) {
            const session = await service.getCurrentSession();
            if (session?.role !== "school" || !session.uid) throw new Error("Only the school account can invite counselors.");
            if (session.profile?.entitlementActive !== true) throw new Error("Activate the school's subscription before inviting counselors.");
            const inviteEmail = String(email || "").trim().toLowerCase();
            const inviteName = String(name || "").trim();
            if (!inviteName) throw new Error("Counselor name is required.");
            if (!inviteEmail || !inviteEmail.includes("@")) throw new Error("Enter the counselor's email address.");

            const code = session.profile?.schoolCode || "";
            const schoolName = session.profile?.schoolName || session.profile?.associatedSchoolName || session.displayName || "School";
            const schoolRecord = await resolveEnrollableSchool(code, schoolName, { db, firestoreModule });
            if (Number(schoolRecord.counselorSeatsUsed || 0) >= Number(schoolRecord.counselorSeatLimit || 0)) {
                throw new Error("All counselor seats are currently in use. Revoke an existing counselor or increase the subscription seat limit.");
            }

            const invitationId = createStaffInvitationCode();
            await setDoc(doc(db, firebaseCollections.staffInvitations, invitationId), {
                invitationId,
                schoolUid: session.uid,
                schoolCode: schoolRecord.code,
                schoolName: schoolRecord.schoolName,
                name: inviteName.slice(0, 180),
                email: inviteEmail.slice(0, 320),
                role: "counselor",
                status: "invited",
                createdBy: session.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            return { invitationId, name: inviteName, email: inviteEmail, schoolName: schoolRecord.schoolName };
        },

        async revokeCounselorInvitation(invitationId) {
            const session = await service.getCurrentSession();
            if (session?.role !== "school" || !session.uid) throw new Error("Only the school account can revoke counselor invitations.");
            const ref = doc(db, firebaseCollections.staffInvitations, String(invitationId || "").trim().toUpperCase());
            const snapshot = await getDoc(ref);
            if (!snapshot.exists()) throw new Error("Counselor invitation not found.");
            const invitation = snapshot.data() || {};
            if (invitation.schoolUid !== session.uid) throw new Error("This invitation does not belong to your school.");
            if (invitation.status !== "invited") throw new Error("Only unused counselor invitations can be revoked here.");
            await firestoreModule.updateDoc(ref, {
                status: "revoked",
                revokedAt: serverTimestamp(),
                revokedBy: session.uid,
                updatedAt: serverTimestamp()
            });
            return true;
        },

        async listCounselorInvitations() {
            const session = await service.getCurrentSession();
            if (session?.role !== "school" || !session.uid) throw new Error("Only the school account can view counselor invitations.");
            const q = firestoreModule.query(
                collection(db, firebaseCollections.staffInvitations),
                firestoreModule.where("schoolUid", "==", session.uid)
            );
            const snapshot = await firestoreModule.getDocs(q);
            return snapshot.docs.map(item => normalizeFirestoreData({ id: item.id, ...item.data() }))
                .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        },

        async listSchoolMemberships() {
            const session = await service.getCurrentSession();
            if (session?.role !== "school" || !session.uid) throw new Error("Only the school account can review memberships.");
            const q = firestoreModule.query(
                collection(db, firebaseCollections.schoolMemberships),
                firestoreModule.where("schoolUid", "==", session.uid)
            );
            const snapshot = await firestoreModule.getDocs(q);
            return snapshot.docs.map(item => normalizeFirestoreData({ id: item.id, ...item.data() }))
                .sort((a, b) => String(b.requestedAt || b.createdAt || "").localeCompare(String(a.requestedAt || a.createdAt || "")));
        },

        async reviewSchoolMembership({ memberUid, decision }) {
            const session = await service.getCurrentSession();
            if (!session?.uid || !["school", "admin"].includes(session.role)) throw new Error("School or administrator access is required.");
            const isAdmin = session.role === "admin" && (await auth.currentUser?.getIdTokenResult(true))?.claims.admin === true;
            if (session.role === "admin" && !isAdmin) throw new Error("Scholyn administrator access is required.");
            if (!["approve", "reject", "revoke"].includes(decision)) throw new Error("Unsupported membership action.");

            const membershipRef = doc(db, firebaseCollections.schoolMemberships, memberUid);
            await runTransaction(db, async transaction => {
                const membershipSnapshot = await transaction.get(membershipRef);
                if (!membershipSnapshot.exists()) throw new Error("Membership request not found.");
                const membership = membershipSnapshot.data();
                if (membership.memberUid !== memberUid || (isAdmin ? !["counselor", "student"].includes(membership.memberRole) : membership.memberRole !== "student")) {
                    throw new Error(isAdmin ? "Only student and counsellor requests are reviewed here." : "Scholyn administrators review counsellor requests.");
                }
                if (!isAdmin && (membership.schoolUid !== session.uid || membership.schoolCode !== session.profile?.schoolCode)) {
                    throw new Error("This membership does not belong to your school.");
                }
                const schoolRef = doc(db, firebaseCollections.schoolCodes, membership.schoolCode);
                const memberUserRef = doc(db, firebaseCollections.users, memberUid);
                const schoolSnapshot = await transaction.get(schoolRef);
                const memberUserSnapshot = await transaction.get(memberUserRef);
                if (!schoolSnapshot.exists()) throw new Error("School subscription record not found.");
                if (!memberUserSnapshot.exists()) throw new Error("Member account not found.");
                const school = schoolSnapshot.data();
                const memberUser = memberUserSnapshot.data();
                if (school.schoolUid !== membership.schoolUid || memberUser.role !== membership.memberRole) {
                    throw new Error("The school or member no longer matches this request.");
                }

                if (decision === "reject") {
                    if (!["pending_approval", "verified"].includes(membership.status)) throw new Error("Only pending memberships can be rejected.");
                    transaction.update(membershipRef, {
                        status: "rejected",
                        rejectedAt: serverTimestamp(),
                        rejectedBy: session.uid,
                        updatedAt: serverTimestamp()
                    });
                    return;
                }

                const counter = membership.memberRole === "student" ? "studentSeatsUsed" : "counselorSeatsUsed";
                const limit = membership.memberRole === "student" ? "studentSeatLimit" : "counselorSeatLimit";
                const used = Number(school[counter] || 0);
                const seatLimit = Number(school[limit] || 0);

                if (decision === "approve") {
                    if (!isAdmin) throw new Error("Scholyn must approve access requests.");
                    if (!["pending_approval", "verified", "rejected", "revoked"].includes(membership.status)) throw new Error("This membership cannot be approved.");
                    if (membership.memberRole === "student" && memberUser.emailVerified !== true && memberUser.mobileVerified !== true) throw new Error("The student must verify their email before a seat can be approved.");
                    if (!isSchoolEntitledRecord(normalizeFirestoreData(school))) throw new Error("The school subscription is not active.");
                    if (used >= seatLimit) throw new Error(`No ${membership.memberRole} seats are available on the current subscription.`);
                    transaction.update(membershipRef, {
                        status: "approved",
                        approvedAt: serverTimestamp(),
                        approvedBy: session.uid,
                        updatedAt: serverTimestamp()
                    });
                    transaction.update(schoolRef, {
                        [counter]: used + 1,
                        lastSeatMutationMemberUid: memberUid,
                        lastSeatMutationAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                    return;
                }

                if (membership.status !== "approved") throw new Error("Only approved memberships can be revoked.");
                if (used <= 0) throw new Error("The school seat counter is already zero.");
                transaction.update(membershipRef, {
                    status: "revoked",
                    revokedAt: serverTimestamp(),
                    revokedBy: session.uid,
                    updatedAt: serverTimestamp()
                });
                transaction.update(schoolRef, {
                    [counter]: used - 1,
                    lastSeatMutationMemberUid: memberUid,
                    lastSeatMutationAt: serverTimestamp(),
                    updatedAt: serverTimestamp()
                });
            });
            return true;
        },

        async linkSchool() {
            throw new Error("School linking is completed during student registration. Ask your school for the current enrolment code if you need access.");
        },

        async requestAccountDeletion(reason = "") {
            const session = await service.getCurrentSession();
            if (!session?.uid || !session.role) throw new Error("Please login before requesting account deletion.");
            const requestPayload = sanitizeForFirestore({
                ownerUid: session.uid,
                status: "requested",
                reason: String(reason || "").slice(0, 1000),
                requestedAt: serverTimestamp()
            });
            await setDoc(doc(db, firebaseCollections.accountDeletionRequests, session.uid), requestPayload, { merge: false });
            const current = await service.getUserProfile(session.uid) || session.profile || {};
            const profilePayload = sanitizeForFirestore({
                ...current,
                uid: session.uid,
                role: session.role,
                email: session.email || current.email || "",
                displayName: session.displayName || current.displayName || "Scholyn User",
                accountStatus: "deletion_requested",
                status: "deletion_requested",
                deletionRequestedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
            await saveUserProfileDocuments({ db, firestoreModule, payload: profilePayload, role: session.role, userId: session.uid });
            return true;
        },

        async saveCareer(career) {
            const session = await requireActiveSession(service);
            const profile = await service.getUserProfile(session.uid) || {};
            const savedCareers = mergeSavedCareer(profile.savedCareers, career);
            const payload = sanitizeForFirestore({ savedCareers, updatedAt: serverTimestamp() });
            await setDoc(doc(db, firebaseCollections.users, session.uid), payload, { merge: true });
            if (session.role === "student") await setDoc(doc(db, firebaseCollections.studentProfiles, session.uid), payload, { merge: true });
            const updated = { ...session, profile: { ...(session.profile || {}), savedCareers } };
            saveLocalSession(updated);
            return savedCareers;
        },

        async removeCareer(careerId) {
            const session = await requireActiveSession(service);
            const profile = await service.getUserProfile(session.uid) || {};
            const savedCareers = normalizeSavedCareers(profile.savedCareers).filter(item => item.id !== careerId);
            const payload = sanitizeForFirestore({ savedCareers, updatedAt: serverTimestamp() });
            await setDoc(doc(db, firebaseCollections.users, session.uid), payload, { merge: true });
            if (session.role === "student") await setDoc(doc(db, firebaseCollections.studentProfiles, session.uid), payload, { merge: true });
            const updated = { ...session, profile: { ...(session.profile || {}), savedCareers } };
            saveLocalSession(updated);
            return savedCareers;
        },

        async saveDashboardStore(store) {
            const session = await requireActiveSession(service);
            await setDoc(doc(db, firebaseCollections.dashboardStores, session.uid), {
                ...sanitizeForFirestore(store),
                ownerUid: session.uid,
                updatedAt: serverTimestamp()
            }, { merge: true });
        },

        async getDashboardStore() {
            const session = await service.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to load dashboard data.");
            const snapshot = await getDoc(doc(db, firebaseCollections.dashboardStores, session.uid));
            if (!snapshot.exists()) return null;
            const data = normalizeFirestoreData(snapshot.data());
            delete data.updatedAt;
            return data;
        },

        async saveCounselorRequest(payload) {
            const session = await requireActiveSession(service);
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
            const session = await service.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before saving account data.");
            await addDoc(collection(db, collectionName), sanitizeForFirestore({
                ...payload,
                ownerUid: session.uid,
                createdAt: serverTimestamp()
            }));
        }
    };

    return service;
}

function createLocalFirebaseService() {
    const service = {
        mode: "local",
        isEnabled: () => false,

        async registerUser({ role, email, profile }) {
            assertSelfServiceRole(role);
            const users = readLocalList(LOCAL_AUTH_USERS_KEY);
            if (users.some(user => String(user.email || "").toLowerCase() === String(email || "").toLowerCase())) {
                throw new Error("This email is already registered. Please login instead.");
            }
            const uid = createLocalId("user");
            let nextProfile = { ...profile };
            if (role === "school") nextProfile = { ...nextProfile, schoolCode: createStrongSchoolCode(), accountStatus: "pending_approval", approvalStatus: "pending_approval" };
            if (role === "counselor") nextProfile = { ...nextProfile, schoolLinkStatus: "verified", accountStatus: "active", status: "active" };
            if (role === "student") nextProfile = { ...nextProfile, mobileVerified: false, accountStatus: "pending_email_verification", status: "pending_email_verification" };
            const user = {
                uid,
                role,
                email,
                displayName: nextProfile.displayName || nextProfile.schoolName || email,
                profile: nextProfile,
                subscriptionStatus: getDefaultSubscriptionStatus(role),
                provider: "local",
                needsProfile: false,
                updatedAt: new Date().toISOString()
            };
            users.unshift(user);
            localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
            saveLocalSession(user);
            return user;
        },

        async completeProfile({ role, profile }) {
            assertSelfServiceRole(role);
            const session = await service.getCurrentSession();
            assertSelfServiceRole(role, session?.role);
            const user = { ...session, profile: { ...(session?.profile || {}), ...profile }, updatedAt: new Date().toISOString() };
            saveLocalSession(user);
            upsertLocalUser(user);
            return user;
        },

        async signIn({ email }) {
            const user = readLocalList(LOCAL_AUTH_USERS_KEY).find(item => String(item.email || "").toLowerCase() === String(email || "").toLowerCase());
            if (!user) throw new Error("No account found for this email. Please create a new account first.");
            saveLocalSession(user);
            return user;
        },
        async signInWithGoogle() { throw new Error("Google sign-in needs a valid Firebase web app config."); },
        async getCurrentSession() { try { return JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || "null"); } catch { return null; } },
        async signOut() { localStorage.removeItem(LOCAL_SESSION_KEY); },
        async sendPasswordReset() { return true; },
        async getUserProfile(uid) { return normalizeLocalProfile(readLocalList(LOCAL_AUTH_USERS_KEY).find(user => user.uid === uid) || {}); },
        async linkSchool({ schoolCode, schoolName }) {
            const session = await service.getCurrentSession();
            if (!session?.uid || !["student", "counselor"].includes(session.role)) throw new Error("Only student and counselor accounts can link to a school.");
            const profile = {
                ...(session.profile || {}),
                schoolCode: String(schoolCode || "").trim().toUpperCase(),
                associatedSchoolName: String(schoolName || session.profile?.associatedSchoolName || "").trim(),
                schoolLinkStatus: "verified",
                accountStatus: session.role === "student" && session.profile?.emailVerified !== true && session.profile?.mobileVerified !== true ? "pending_email_verification" : "active"
            };
            const updated = { ...session, profile };
            saveLocalSession(updated);
            upsertLocalUser(updated);
            return updated;
        },
        async requestAccountDeletion(reason = "") {
            const session = await service.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before requesting account deletion.");
            localStorage.setItem(`scholynDeletionRequest.${session.uid}`, JSON.stringify({ ownerUid: session.uid, status: "requested", reason, requestedAt: new Date().toISOString() }));
            const updated = { ...session, profile: { ...(session.profile || {}), accountStatus: "deletion_requested" } };
            saveLocalSession(updated);
            upsertLocalUser(updated);
            return true;
        },
        async saveCareer(career) {
            const session = await requireActiveSession(service);
            const savedCareers = mergeSavedCareer(session.profile?.savedCareers, career);
            const updated = { ...session, profile: { ...(session.profile || {}), savedCareers } };
            saveLocalSession(updated); upsertLocalUser(updated); return savedCareers;
        },
        async removeCareer(careerId) {
            const session = await requireActiveSession(service);
            const savedCareers = normalizeSavedCareers(session.profile?.savedCareers).filter(item => item.id !== careerId);
            const updated = { ...session, profile: { ...(session.profile || {}), savedCareers } };
            saveLocalSession(updated); upsertLocalUser(updated); return savedCareers;
        },
        async saveDashboardStore(store) {
            const session = await requireActiveSession(service);
            localStorage.setItem(`${LOCAL_DASHBOARD_STORE_KEY}.${session.uid}`, JSON.stringify({ ...store, ownerUid: session.uid }));
        },
        async getDashboardStore() {
            const session = await service.getCurrentSession();
            if (!session?.uid) throw new Error("Please login to load dashboard data.");
            try { return JSON.parse(localStorage.getItem(`${LOCAL_DASHBOARD_STORE_KEY}.${session.uid}`) || "null"); } catch { return null; }
        },
        async saveCounselorRequest(payload) {
            const session = await requireActiveSession(service);
            const key = payload.actionType === "message" ? LOCAL_COUNSELOR_MESSAGE_KEY : LOCAL_COUNSELOR_BOOKING_KEY;
            const items = readLocalList(key); items.unshift({ ...payload, ownerUid: session.uid }); localStorage.setItem(key, JSON.stringify(items));
        },
        async saveRecord(collectionName, payload) {
            const session = await service.getCurrentSession();
            if (!session?.uid) throw new Error("Please login before saving account data.");
            const key = `scholynCollection.${collectionName}.v1`; const items = readLocalList(key);
            items.unshift({ ...payload, ownerUid: session.uid, id: payload.id || createLocalId(collectionName) }); localStorage.setItem(key, JSON.stringify(items));
        }
    };
    return service;
}

async function resolveEnrollableSchool(code, suppliedName, { db, firestoreModule }) {
    const schoolCode = String(code || "").trim().toUpperCase();
    if (!/^SCH-[A-Z0-9]{8}$/.test(schoolCode)) throw new Error("Enter a valid Scholyn School Code.");
    const snapshot = await firestoreModule.getDoc(firestoreModule.doc(db, firebaseCollections.schoolCodes, schoolCode));
    if (!snapshot.exists()) throw new Error("This School Code was not found.");
    const school = normalizeFirestoreData(snapshot.data());
    if (school.active !== true || school.approvalStatus !== "approved") {
        throw new Error("This school is not approved for Scholyn enrolment.");
    }
    if (!isSchoolEntitledRecord(school)) {
        throw new Error("This school's Scholyn subscription is not active. Please contact your school counselor.");
    }
    const supplied = normalizeSchoolName(suppliedName);
    if (supplied && supplied !== school.normalizedSchoolName) {
        throw new Error(`This School Code belongs to ${school.schoolName}. Use the verified school name shown by Scholyn.`);
    }
    return school;
}

async function resolveCounselorInvitation(code, email, userId, { db, firestoreModule }) {
    const invitationId = String(code || "").trim().toUpperCase();
    if (!/^STF-[A-Z0-9]{12}$/.test(invitationId)) throw new Error("Enter the named counselor invitation code sent by your school.");
    const snapshot = await firestoreModule.getDoc(firestoreModule.doc(db, firebaseCollections.staffInvitations, invitationId));
    if (!snapshot.exists()) throw new Error("This counselor invitation was not found.");
    const invitation = normalizeFirestoreData(snapshot.data());
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (String(invitation.email || "").trim().toLowerCase() !== normalizedEmail) {
        throw new Error("This invitation was issued to a different email address.");
    }
    if (invitation.status === "revoked") throw new Error("This counselor invitation has been revoked.");
    if (invitation.status === "accepted" && invitation.acceptedByUid && invitation.acceptedByUid !== userId) {
        throw new Error("This counselor invitation has already been used.");
    }
    if (!["invited", "accepted"].includes(invitation.status)) throw new Error("This counselor invitation is not active.");
    return { ...invitation, invitationId };
}

async function acceptCounselorInvitation({ db, firestoreModule, invitation, userId }) {
    if (invitation.status === "accepted" && invitation.acceptedByUid === userId) return;
    const ref = firestoreModule.doc(db, firebaseCollections.staffInvitations, invitation.invitationId);
    await firestoreModule.updateDoc(ref, {
        status: "accepted",
        acceptedByUid: userId,
        acceptedAt: firestoreModule.serverTimestamp(),
        updatedAt: firestoreModule.serverTimestamp()
    });
}

function applyPendingSchool(profile, school) {
    return {
        ...profile,
        schoolCode: school.code,
        schoolUid: school.schoolUid,
        associatedSchoolName: school.schoolName,
        schoolLinkStatus: "pending_school_approval"
    };
}

async function reserveUniqueSchoolCode({ db, firestoreModule, userId, schoolName }) {
    const code = createStrongSchoolCode();
    const ref = firestoreModule.doc(db, firebaseCollections.schoolCodes, code);
    // Pending and unallocated codes are not readable by applicants. The rules
    // authorize an inactive create and prevent this write replacing an existing code.
    await firestoreModule.setDoc(ref, {
        code,
        schoolUid: userId,
        schoolName: String(schoolName || "School").slice(0, 240),
        normalizedSchoolName: normalizeSchoolName(schoolName),
        active: false,
        approvalStatus: "pending_approval",
        subscriptionStatus: "inactive",
        studentSeatLimit: 0,
        counselorSeatLimit: 0,
        studentSeatsUsed: 0,
        counselorSeatsUsed: 0,
        lastSeatMutationMemberUid: "",
        createdAt: firestoreModule.serverTimestamp(),
        updatedAt: firestoreModule.serverTimestamp()
    });
    return code;
}

async function savePendingMembership({ db, firestoreModule, userId, role, profile }) {
    const ref = firestoreModule.doc(db, firebaseCollections.schoolMemberships, userId);
    const existing = await firestoreModule.getDoc(ref);
    if (existing.exists()) {
        const current = normalizeFirestoreData(existing.data());
        const sameMembership = current.memberUid === userId
            && current.memberRole === role
            && current.schoolUid === profile.schoolUid
            && current.schoolCode === profile.schoolCode;
        if (sameMembership) return current;
        throw new Error("This account already has a different school membership. Contact Scholyn support before changing schools.");
    }

    await firestoreModule.setDoc(ref, {
        memberUid: userId,
        memberRole: role,
        memberName: String(profile.name || profile.displayName || "Scholyn User").slice(0, 180),
        memberEmail: String(profile.email || "").slice(0, 320),
        classLevel: String(profile.classLevel || "").slice(0, 80),
        schoolUid: profile.schoolUid,
        schoolCode: profile.schoolCode,
        schoolName: profile.associatedSchoolName,
        status: "pending_approval",
        requestedAt: firestoreModule.serverTimestamp(),
        createdAt: firestoreModule.serverTimestamp(),
        updatedAt: firestoreModule.serverTimestamp()
    }, { merge: false });
}

async function enrichSessionWithSchoolAccess(service, session, { db, firestoreModule }) {
    if (!session?.uid || !session.role) return session;
    const profile = { ...(session.profile || {}) };
    let school = null;
    let membership = null;

    if (session.role === "school") {
        if (profile.schoolCode) {
            const snapshot = await firestoreModule.getDoc(firestoreModule.doc(db, firebaseCollections.schoolCodes, profile.schoolCode));
            if (snapshot.exists()) school = normalizeFirestoreData(snapshot.data());
        }
    }
    else if (["student", "counselor"].includes(session.role)) {
        const membershipSnapshot = await firestoreModule.getDoc(firestoreModule.doc(db, firebaseCollections.schoolMemberships, session.uid));
        if (membershipSnapshot.exists()) {
            membership = normalizeFirestoreData(membershipSnapshot.data());
            profile.membershipStatus = membership.status || "";
            profile.schoolCode = membership.schoolCode || profile.schoolCode || "";
            profile.schoolUid = membership.schoolUid || profile.schoolUid || "";
            profile.associatedSchoolName = membership.schoolName || profile.associatedSchoolName || "";
            profile.schoolLinkStatus = membership.status === "approved" ? "verified" : membership.status || "pending_school_approval";
            if (membership.schoolCode) {
                const schoolSnapshot = await firestoreModule.getDoc(firestoreModule.doc(db, firebaseCollections.schoolCodes, membership.schoolCode));
                if (schoolSnapshot.exists()) school = normalizeFirestoreData(schoolSnapshot.data());
            }
        }
    }

    const entitlementActive = Boolean(school && isSchoolEntitledRecord(school) && (session.role === "school" || membership?.status === "approved"));
    profile.entitlementActive = entitlementActive;
    profile.entitlementReason = entitlementActive
        ? "active"
        : getEntitlementReason(session.role, profile, membership, school);

    if (school) {
        profile.subscriptionStatus = school.subscriptionStatus || "inactive";
        profile.subscriptionStartsAt = school.subscriptionStartsAt || "";
        profile.subscriptionEndsAt = school.subscriptionEndsAt || "";
        profile.studentSeatLimit = Number(school.studentSeatLimit || 0);
        profile.counselorSeatLimit = Number(school.counselorSeatLimit || 0);
        profile.studentSeatsUsed = Number(school.studentSeatsUsed || 0);
        profile.counselorSeatsUsed = Number(school.counselorSeatsUsed || 0);
    }

    return { ...session, profile };
}

function getEntitlementReason(role, profile, membership, school) {
    if (role === "student" && profile.emailVerified !== true && profile.mobileVerified !== true) return "email_verification_required";
    if (["student", "counselor"].includes(role) && !membership) return "school_membership_required";
    if (["student", "counselor"].includes(role) && membership?.status !== "approved") return `membership_${membership?.status || "pending"}`;
    if (!school) return "school_subscription_missing";
    if (school.approvalStatus !== "approved" || school.active !== true) return "school_suspended";
    if (!["active", "trial"].includes(school.subscriptionStatus)) return `subscription_${school.subscriptionStatus || "inactive"}`;
    const end = Date.parse(school.subscriptionEndsAt || "");
    if (!Number.isFinite(end) || end <= Date.now()) return "subscription_expired";
    return "access_unavailable";
}

function isSchoolEntitledRecord(school) {
    if (!school || school.active !== true || school.approvalStatus !== "approved") return false;
    if (!["active", "trial"].includes(String(school.subscriptionStatus || ""))) return false;
    const endsAt = Date.parse(String(school.subscriptionEndsAt || ""));
    return Number.isFinite(endsAt) && endsAt > Date.now();
}

async function saveUserProfileDocuments({ db, firestoreModule, payload, role, userId }) {
    await firestoreModule.setDoc(firestoreModule.doc(db, firebaseCollections.users, userId), payload, { merge: true });
    await firestoreModule.setDoc(firestoreModule.doc(db, getRoleCollection(role), userId), payload, { merge: true });
}

async function getUserProfileSafely(service, uid, email = "") {
    try {
        const profile = await service.getUserProfile(uid);
        if (profile?.role) return profile;
    }
    catch (error) {
        console.warn("Could not load cloud profile. Using local profile fallback when available.", error);
    }
    const fallback = getLocalUserByUidOrEmail(uid, email);
    return fallback ? normalizeLocalProfile(fallback) : null;
}

async function createOrRecoverEmailCredential({ auth, authModule, email, password }) {
    try { return await authModule.createUserWithEmailAndPassword(auth, email, password); }
    catch (error) {
        const combined = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
        if (!combined.includes("email-already-in-use")) throw error;
        try { return await authModule.signInWithEmailAndPassword(auth, email, password); }
        catch { throw new Error("This email already has a Scholyn account. Please login first, or use forgot password."); }
    }
}

async function requireActiveSession(service) {
    const session = await service.getCurrentSession();
    if (!session?.uid) throw new Error("Please login before using this feature.");
    const profile = session.profile || {};
    if (profile.accountStatus !== "active") throw new Error("Complete account verification before using this feature.");
    if (session.role === "student" && profile.emailVerified !== true && profile.mobileVerified !== true) throw new Error("Verify your email before using this feature.");
    if (session.role === "counselor" && profile.schoolLinkStatus !== "verified") throw new Error("Your school membership must be approved before using this feature.");
    if (["student", "counselor", "school"].includes(session.role) && profile.entitlementActive !== true) {
        throw new Error("Your school's Scholyn subscription is not currently active.");
    }
    return session;
}

function buildSessionFromProfile(user, profile, provider) {
    const role = normalizeRole(profile?.role || "");
    return {
        uid: user.uid,
        role,
        email: user.email || profile?.email || "",
        displayName: profile?.displayName || user.displayName || user.email || "Scholyn User",
        profile: profile || {},
        provider,
        needsProfile: !role
    };
}

function getLocalUserByUidOrEmail(uid, email = "") {
    const normalizedEmail = String(email || "").toLowerCase();
    return readLocalList(LOCAL_AUTH_USERS_KEY).find(user =>
        (uid && user.uid === uid) || (normalizedEmail && String(user.email || "").toLowerCase() === normalizedEmail)
    ) || null;
}

function normalizeLocalProfile(user) {
    const profile = user?.profile || {};
    return {
        ...profile,
        uid: user?.uid || profile.uid || "",
        email: user?.email || profile.email || "",
        role: user?.role || profile.role || "",
        displayName: user?.displayName || profile.displayName || profile.fullname || profile.schoolName || user?.email || "Scholyn User",
        subscriptionStatus: user?.subscriptionStatus || profile.subscriptionStatus || getDefaultSubscriptionStatus(user?.role || profile.role || "")
    };
}

function waitForAuthUser(authModule, auth) {
    if (auth.currentUser) return Promise.resolve(auth.currentUser);
    return new Promise(resolve => {
        const unsubscribe = authModule.onAuthStateChanged(auth, user => { unsubscribe(); resolve(user || null); });
    });
}

function getDefaultSubscriptionStatus(role) {
    if (role === "student") return "school-pending";
    if (role === "school") return "inactive";
    if (role === "counselor") return "school-pending";
    return "pending-profile";
}

function defaultAccountStatus(role) {
    if (role === "student") return "pending_email_verification";
    if (role === "school") return "pending_approval";
    if (role === "counselor") return "active";
    return "pending_approval";
}

function normalizeSavedCareers(items) {
    if (!Array.isArray(items)) return [];
    return items.map(item => {
        if (!item) return null;
        if (typeof item === "string") return { id: slugifyForId(item), name: item, domainId: "", domainName: "", url: "" };
        return { id: item.id || slugifyForId(item.name), name: item.name || item.title || "Saved Career", domainId: item.domainId || "", domainName: item.domainName || "", url: item.url || "", savedAt: item.savedAt || new Date().toISOString() };
    }).filter(Boolean);
}

function mergeSavedCareer(items, career) {
    const savedCareers = normalizeSavedCareers(items).filter(item => item.id !== career.id);
    savedCareers.unshift({ id: career.id || slugifyForId(career.name), name: career.name || "Saved Career", domainId: career.domainId || "", domainName: career.domainName || "", url: career.url || "", savedAt: career.savedAt || new Date().toISOString() });
    return savedCareers.slice(0, 100);
}

function upsertLocalUser(session) {
    const { password, passwordHash, salt, ...safeSession } = session || {};
    const users = readLocalList(LOCAL_AUTH_USERS_KEY);
    const index = users.findIndex(user => user.uid === safeSession.uid || (user.email && safeSession.email && user.email.toLowerCase() === safeSession.email.toLowerCase()));
    if (index >= 0) users[index] = { ...users[index], ...safeSession };
    else users.unshift(safeSession);
    localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
}

function hasUsableFirebaseConfig(config) {
    const required = ["apiKey", "authDomain", "projectId", "appId"];
    return required.every(key => { const value = String(config[key] || "").trim(); return value && !value.includes("YOUR_") && !value.includes("PASTE_"); });
}

function getRoleCollection(role) {
    const map = { student: firebaseCollections.studentProfiles, school: firebaseCollections.schoolProfiles, counselor: firebaseCollections.counselorProfiles };
    return map[role] || firebaseCollections.users;
}

function saveLocalSession(session) {
    const { password, passwordHash, salt, ...safeSession } = session || {};
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({ ...withoutFirestoreSentinels(safeSession), savedAt: new Date().toISOString() }));
}

function assertSelfServiceRole(role, existingRole = "") {
    const normalized = normalizeRole(role);
    const current = normalizeRole(existingRole);
    if (!["student", "school", "counselor"].includes(normalized)) throw new Error("This account role requires administrator provisioning.");
    if (current && current !== normalized) throw new Error("Account roles cannot be changed from the browser.");
}

function createStrongSchoolCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const values = new Uint32Array(8);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(values);
    else for (let index = 0; index < values.length; index += 1) values[index] = Math.floor(Math.random() * 0xffffffff);
    return `SCH-${Array.from(values, value => alphabet[value % alphabet.length]).join("")}`;
}

function normalizeSchoolName(value) {
    return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
}

function normalizeRole(role) {
    const value = String(role || "").toLowerCase();
    return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value;
}

function purgeLegacyLocalPasswords() {
    try {
        const users = JSON.parse(localStorage.getItem(LOCAL_AUTH_USERS_KEY) || "[]");
        if (Array.isArray(users)) {
            const cleaned = users.map(({ password, passwordHash, salt, ...user }) => user);
            localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(cleaned));
        }
        const session = JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || "null");
        if (session) {
            const { password, passwordHash, salt, ...safeSession } = session;
            localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(safeSession));
        }
    }
    catch (error) { console.warn("Could not clean legacy local test credentials.", error); }
}

function readLocalList(key) {
    try { const parsed = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(parsed) ? parsed : []; }
    catch { return []; }
}

function sanitizeForFirestore(value) {
    if (Array.isArray(value)) return value.map(sanitizeForFirestore);
    if (!value || typeof value !== "object") return value === undefined ? "" : value;
    if (value._methodName || value.isEqual) return value;
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, sanitizeForFirestore(item)]));
}

function normalizeFirestoreData(value) {
    if (Array.isArray(value)) return value.map(normalizeFirestoreData);
    if (!value || typeof value !== "object") return value;
    if (typeof value.toDate === "function") return value.toDate().toISOString();
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeFirestoreData(item)]));
}

function withoutFirestoreSentinels(value) {
    if (Array.isArray(value)) return value.map(withoutFirestoreSentinels);
    if (!value || typeof value !== "object") return value;
    if (value._methodName || value.isEqual) return new Date().toISOString();
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutFirestoreSentinels(item)]));
}

function createStaffInvitationCode() {
    const bytes = new Uint8Array(12);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let token = "";
    for (let i = 0; i < 12; i += 1) token += alphabet[bytes[i % bytes.length] % alphabet.length];
    return `STF-${token}`;
}
function createLocalId(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`; }
function slugifyForId(value) { return String(value || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || createLocalId("item"); }
function announceFirebaseReady(enabled, mode) { window.dispatchEvent(new CustomEvent("scholyn-firebase-ready", { detail: { enabled, mode } })); }
