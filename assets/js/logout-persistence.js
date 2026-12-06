"use strict";

const SCHOLYN_DEVICE_SESSION_KEY = "scholynPrototypeSession";

document.addEventListener("click", async event => {
  const button = event.target.closest?.("#logoutBtn,.role-logout,[data-scholyn-logout]");
  if (!button) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  button.disabled = true;

  try {
    const backend = await waitForScholynBackend();
    await backend?.signOut?.();
  }
  catch (error) {
    console.warn("Scholyn sign-out could not reach Firebase", error);
  }
  finally {
    localStorage.removeItem(SCHOLYN_DEVICE_SESSION_KEY);
    location.replace("../auth/login.html");
  }
}, true);

function waitForScholynBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 4000);
    window.addEventListener("scholyn-firebase-ready", () => {
      clearTimeout(timeout);
      resolve(window.ScholynFirebase || null);
    }, { once: true });
  });
}
