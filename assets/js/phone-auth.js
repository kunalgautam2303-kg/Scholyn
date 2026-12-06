const FIREBASE_SDK_VERSION = "12.15.0";
const SESSION_KEY = "scholynPrototypeSession";
let firebaseContextPromise = null;
let loginConfirmation = null;
let loginRecaptcha = null;
let linkConfirmation = null;
let linkRecaptcha = null;

window.addEventListener("DOMContentLoaded", () => {
  setupPhoneLogin();
  setupStudentPhoneVerification();
});

function setupPhoneLogin() {
  const sendButton = document.getElementById("sendPhoneOtpBtn");
  const verifyButton = document.getElementById("verifyPhoneOtpBtn");
  if (!sendButton || !verifyButton) return;

  sendButton.addEventListener("click", async () => {
    setPhoneMessage("phoneLoginMessage", "");
    setBusy(sendButton, true, "Sending OTP...");
    try {
      const phone = normalizeIndianPhone(document.getElementById("loginMobile")?.value || "");
      const { auth, authModule } = await getFirebaseContext();
      if (window.ScholynAuthPersistenceReady) await window.ScholynAuthPersistenceReady;
      loginRecaptcha?.clear?.();
      loginRecaptcha = new authModule.RecaptchaVerifier(auth, "phoneLoginRecaptcha", { size: "normal" });
      loginConfirmation = await authModule.signInWithPhoneNumber(auth, phone, loginRecaptcha);
      document.getElementById("phoneOtpStep")?.removeAttribute("hidden");
      setPhoneMessage("phoneLoginMessage", `OTP sent to ${maskPhone(phone)}. Enter the 6-digit code.`);
      document.getElementById("loginOtp")?.focus();
    }
    catch (error) {
      await resetRecaptcha(loginRecaptcha);
      setPhoneMessage("phoneLoginMessage", friendlyPhoneError(error), true);
    }
    finally { setBusy(sendButton, false, "Send OTP"); }
  });

  verifyButton.addEventListener("click", async () => {
    setPhoneMessage("phoneLoginMessage", "");
    setBusy(verifyButton, true, "Verifying...");
    try {
      if (!loginConfirmation) throw new Error("Send an OTP first.");
      const code = String(document.getElementById("loginOtp")?.value || "").trim();
      if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit OTP.");
      const credential = await loginConfirmation.confirm(code);
      const context = await getFirebaseContext();
      const profile = await getStudentProfileForSignedInUid(context, credential.user.uid);
      if (!profile) {
        const info = context.authModule.getAdditionalUserInfo?.(credential);
        if (info?.isNewUser) await context.authModule.deleteUser(credential.user).catch(() => {});
        else await context.authModule.signOut(context.auth).catch(() => {});
        throw new Error("This mobile number is not linked to a Scholyn student account. Login with email and complete mobile verification first.");
      }
      if (profile.mobileVerified !== true || profile.accountStatus !== "active") {
        await context.authModule.signOut(context.auth).catch(() => {});
        throw new Error("This student account has not completed mobile activation yet. Login with email and verify the mobile number first.");
      }
      const session = buildSession(profile, credential.user, "phone");
      persistSession(session);
      setPhoneMessage("phoneLoginMessage", "Verified. Opening your Scholyn account...");
      location.replace(getRedirectUrl(session));
    }
    catch (error) { setPhoneMessage("phoneLoginMessage", friendlyPhoneError(error), true); }
    finally { setBusy(verifyButton, false, "Verify & Login"); }
  });
}

async function setupStudentPhoneVerification() {
  const root = document.getElementById("roleDashboard");
  if (!root || root.dataset.role !== "student") return;
  await waitForElement(".role-content", 8000);
  const container = document.querySelector(".role-content");
  if (!container || document.getElementById("studentPhoneVerification")) return;

  const session = readPersistedSession();
  if (!session?.uid || normalizeRole(session.role) !== "student") return;

  let context;
  try {
    context = await getFirebaseContext();
    if (window.ScholynAuthPersistenceReady) await window.ScholynAuthPersistenceReady;
    if (typeof context.auth.authStateReady === "function") await context.auth.authStateReady();
  }
  catch { return; }

  const currentUser = context.auth.currentUser;
  if (!currentUser) return;
  const verifiedPhone = currentUser.providerData?.find(item => item.providerId === "phone")?.phoneNumber || "";
  const profileMobile = session.profile?.mobile || session.mobile || verifiedPhone || "";
  const alreadyActive = session.profile?.mobileVerified === true && session.profile?.accountStatus === "active";

  const card = document.createElement("section");
  card.id = "studentPhoneVerification";
  card.className = "role-card";
  card.style.marginBottom = "24px";
  card.innerHTML = alreadyActive || verifiedPhone ? verifiedMarkup(verifiedPhone || profileMobile) : verificationMarkup(profileMobile);
  container.prepend(card);

  if (alreadyActive || verifiedPhone) {
    if (verifiedPhone && !alreadyActive) await saveVerifiedPhone(context, currentUser.uid, verifiedPhone);
    persistVerifiedMobile(session, verifiedPhone || profileMobile);
    setWorkspaceLocked(container, false);
    return;
  }

  setWorkspaceLocked(container, true);

  document.getElementById("sendLinkPhoneOtpBtn")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    setPhoneMessage("studentPhoneMessage", "");
    setBusy(button, true, "Sending OTP...");
    try {
      const phone = normalizeIndianPhone(document.getElementById("studentVerifyMobile")?.value || "");
      if (!context.auth.currentUser) throw new Error("Your Scholyn login session has expired. Login again and retry verification.");
      linkRecaptcha?.clear?.();
      linkRecaptcha = new context.authModule.RecaptchaVerifier(context.auth, "studentPhoneRecaptcha", { size: "normal" });
      linkConfirmation = await context.authModule.linkWithPhoneNumber(context.auth.currentUser, phone, linkRecaptcha);
      document.getElementById("studentPhoneOtpStep")?.removeAttribute("hidden");
      setPhoneMessage("studentPhoneMessage", `OTP sent to ${maskPhone(phone)}.`);
      document.getElementById("studentPhoneOtp")?.focus();
    }
    catch (error) {
      await resetRecaptcha(linkRecaptcha);
      setPhoneMessage("studentPhoneMessage", friendlyPhoneError(error), true);
    }
    finally { setBusy(button, false, "Send OTP"); }
  });

  document.getElementById("verifyLinkPhoneOtpBtn")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    setBusy(button, true, "Verifying...");
    try {
      if (!linkConfirmation) throw new Error("Send an OTP first.");
      const code = String(document.getElementById("studentPhoneOtp")?.value || "").trim();
      if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit OTP.");
      const credential = await linkConfirmation.confirm(code);
      const phone = credential.user.phoneNumber || normalizeIndianPhone(document.getElementById("studentVerifyMobile")?.value || "");
      await saveVerifiedPhone(context, credential.user.uid, phone);
      persistVerifiedMobile(readPersistedSession() || session, phone);
      card.innerHTML = verifiedMarkup(phone);
      setWorkspaceLocked(container, false);
    }
    catch (error) { setPhoneMessage("studentPhoneMessage", friendlyPhoneError(error), true); }
    finally { setBusy(button, false, "Verify Mobile"); }
  });
}

function setWorkspaceLocked(container, locked) {
  [...container.children].forEach(child => {
    if (child.id === "studentPhoneVerification") return;
    child.hidden = locked;
  });
  document.documentElement.dataset.studentActivation = locked ? "required" : "complete";
}

async function getFirebaseContext() {
  if (firebaseContextPromise) return firebaseContextPromise;
  firebaseContextPromise = (async () => {
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
    ]);
    let app = appModule.getApps()[0] || null;
    if (!app) { await waitForFirebaseReady(); app = appModule.getApps()[0] || null; }
    if (!app) throw new Error("Secure mobile verification is temporarily unavailable.");
    const auth = authModule.getAuth(app);
    const db = firestoreModule.getFirestore(app);
    authModule.useDeviceLanguage?.(auth);
    return { app, auth, db, authModule, firestoreModule };
  })();
  return firebaseContextPromise;
}

async function getStudentProfileForSignedInUid(context, uid) {
  const snapshot = await context.firestoreModule.getDoc(context.firestoreModule.doc(context.db, "users", uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() || {};
  const role = normalizeRole(data.role);
  if (role !== "student") return null;
  return { ...data, role, uid: data.uid || uid };
}

async function saveVerifiedPhone(context, uid, phone) {
  if (context.auth.currentUser?.uid === uid) {
    await context.auth.currentUser.getIdToken(true);
  }
  const payload = {
    mobile: phone,
    mobileVerified: true,
    mobileVerifiedAt: context.firestoreModule.serverTimestamp(),
    accountStatus: "active",
    status: "active",
    updatedAt: context.firestoreModule.serverTimestamp()
  };
  await context.firestoreModule.setDoc(context.firestoreModule.doc(context.db, "users", uid), payload, { merge: true });
  await context.firestoreModule.setDoc(context.firestoreModule.doc(context.db, "studentProfiles", uid), payload, { merge: true });
}

function persistVerifiedMobile(session, phone) {
  if (!session) return;
  persistSession({
    ...session,
    mobile: phone,
    profile: { ...(session.profile || {}), mobile: phone, mobileVerified: true, accountStatus: "active", status: "active" },
    savedAt: new Date().toISOString()
  });
}

function buildSession(profile, user, provider) {
  const role = normalizeRole(profile.role);
  if (!role) throw new Error("This verified mobile number does not have a Scholyn account role.");
  return { uid: user.uid, role, email: user.email || profile.email || "", mobile: user.phoneNumber || profile.mobile || "", displayName: profile.displayName || profile.name || "Scholyn User", profile: { ...profile, role }, provider, needsProfile: false, savedAt: new Date().toISOString() };
}

function persistSession(session) {
  const { password, passwordHash, salt, ...safeSession } = session || {};
  localStorage.setItem(SESSION_KEY, JSON.stringify(safeSession));
}
function readPersistedSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; } }
function getRedirectUrl(session) {
  const next = new URLSearchParams(location.search).get("next");
  if (next) {
    try {
      const url = new URL(next, location.href);
      if (url.origin === location.origin && !url.pathname.toLowerCase().includes("/auth/login.html")) return url.href;
    } catch {}
  }
  return ({ admin: "../dashboard/dashboard.html", school: "../school/dashboard.html", counselor: "../counselor/dashboard.html", student: "../student/dashboard.html" })[normalizeRole(session.role)] || "../student/dashboard.html";
}
function normalizeIndianPhone(value) { let digits = String(value || "").replace(/\D/g, ""); if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1); if (digits.length === 10) digits = `91${digits}`; if (digits.length !== 12 || !digits.startsWith("91")) throw new Error("Enter a valid 10-digit Indian mobile number."); return `+${digits}`; }
function normalizeRole(role) { const value = String(role || "").toLowerCase(); return value === "schoolcounselor" || value === "school-counselor" ? "counselor" : value; }
function friendlyPhoneError(error) { const code = String(error?.code || ""); if (code.includes("operation-not-allowed")) return "Mobile OTP is not enabled in Firebase Authentication yet."; if (code.includes("invalid-phone-number")) return "Enter a valid 10-digit Indian mobile number."; if (code.includes("invalid-verification-code")) return "The OTP is incorrect. Check the SMS and try again."; if (code.includes("code-expired") || code.includes("session-expired")) return "This OTP has expired. Send a new OTP."; if (code.includes("too-many-requests") || code.includes("quota-exceeded")) return "Too many OTP requests were made. Please try again later."; if (code.includes("captcha-check-failed") || code.includes("unauthorized-domain")) return "Mobile verification is blocked by Firebase domain/reCAPTCHA settings."; if (code.includes("credential-already-in-use")) return "This mobile number is already linked to another Scholyn account."; return error?.message || "Mobile OTP verification could not be completed."; }
function verificationMarkup(mobile) { return `<span class="role-badge">Activation Required</span><h2>Verify your mobile number</h2><p>Your Student Workspace stays locked until this number is verified by OTP. This verification also enables Mobile OTP Login for the same account.</p><div style="display:grid;gap:12px;max-width:520px"><input id="studentVerifyMobile" type="tel" inputmode="tel" autocomplete="tel" value="${escapeHtml(mobile)}" placeholder="10-digit mobile number" style="padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px"><button id="sendLinkPhoneOtpBtn" class="role-btn" type="button">Send OTP</button><div id="studentPhoneRecaptcha"></div><div id="studentPhoneOtpStep" hidden><input id="studentPhoneOtp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit OTP" style="padding:12px 14px;border:1px solid #cbd5e1;border-radius:10px;width:100%;margin-bottom:10px"><button id="verifyLinkPhoneOtpBtn" class="role-btn" type="button">Verify & Activate</button></div><p id="studentPhoneMessage" style="margin:0;font-size:13px"></p></div>`; }
function verifiedMarkup(phone) { return `<span class="role-badge">Mobile Verified</span><h2>Mobile verification complete</h2><p>Your verified mobile <strong>${escapeHtml(maskPhone(phone))}</strong> is linked to this Scholyn account. Paid school tools unlock after your school approves the membership and its subscription is active.</p>`; }
function setPhoneMessage(id, message, isError = false) { const element = document.getElementById(id); if (!element) return; element.textContent = message; element.style.color = isError ? "#b91c1c" : "#166534"; }
function setBusy(button, busy, label) { if (!button) return; if (busy) { button.dataset.defaultLabel = button.textContent; button.disabled = true; button.textContent = label; } else { button.disabled = false; button.textContent = button.dataset.defaultLabel || label; } }
async function resetRecaptcha(verifier) { try { const widgetId = await verifier?.render?.(); if (typeof window.grecaptcha !== "undefined" && widgetId !== undefined) window.grecaptcha.reset(widgetId); } catch {} }
function waitForFirebaseReady() { if (window.ScholynFirebase) return Promise.resolve(); return new Promise(resolve => { const timeout = setTimeout(resolve, 7000); window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(); }, { once: true }); }); }
function waitForElement(selector, timeoutMs) { if (document.querySelector(selector)) return Promise.resolve(document.querySelector(selector)); return new Promise(resolve => { const observer = new MutationObserver(() => { const node = document.querySelector(selector); if (node) { observer.disconnect(); resolve(node); } }); observer.observe(document.documentElement, { childList: true, subtree: true }); setTimeout(() => { observer.disconnect(); resolve(document.querySelector(selector)); }, timeoutMs); }); }
function maskPhone(phone) { const digits = String(phone || "").replace(/\D/g, ""); return digits.length >= 4 ? `+${digits.slice(0, 2)} ••••••${digits.slice(-4)}` : phone; }
function escapeHtml(value) { return String(value || "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char])); }
