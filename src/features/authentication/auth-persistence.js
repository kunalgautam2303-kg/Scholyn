const FIREBASE_SDK_VERSION = "12.15.0";

window.ScholynAuthPersistenceReady = enforceLocalPersistence();

async function enforceLocalPersistence() {
  if (window.SCHOLYN_PAGES_PREVIEW) return false;
  try {
    const [appModule, authModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`)
    ]);

    let app = appModule.getApps()[0] || null;
    if (!app) {
      const config = window.SCHOLYN_FIREBASE_CONFIG || {};
      if (!hasUsableConfig(config)) return false;
      app = appModule.initializeApp(config);
    }

    const auth = authModule.getAuth(app);
    await authModule.setPersistence(auth, authModule.browserLocalPersistence);
    if (typeof auth.authStateReady === "function") await auth.authStateReady();

    window.dispatchEvent(new CustomEvent("scholyn-auth-persistence-ready", {
      detail: { persistent: true, mode: "browserLocalPersistence" }
    }));
    return true;
  }
  catch (error) {
    console.warn("Could not enforce persistent Scholyn authentication", error);
    return false;
  }
}

function hasUsableConfig(config) {
  return ["apiKey", "authDomain", "projectId", "appId"].every(key => {
    const value = String(config?.[key] || "").trim();
    return value && !value.includes("YOUR_") && !value.includes("PASTE_");
  });
}
