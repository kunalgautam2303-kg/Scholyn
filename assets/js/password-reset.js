"use strict";

window.addEventListener("DOMContentLoaded", setupPasswordReset);

function setupPasswordReset() {
  const form = document.getElementById("forgotPasswordForm");
  const input = document.getElementById("resetIdentifier");
  if (!form || !input) return;

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const email = String(input.value || "").trim();
    if (!isValidEmail(email)) {
      showResetMessage(form, "Enter the email address registered with Scholyn.", true);
      input.focus();
      return;
    }

    setResetBusy(form, true);
    showResetMessage(form, "", false);
    try {
      const backend = await waitForFirebaseService();
      if (!backend || typeof backend.sendPasswordReset !== "function") {
        throw new Error("Password recovery is temporarily unavailable. Please try again later.");
      }
      await backend.sendPasswordReset(email);
      showResetMessage(
        form,
        "Reset link requested. If this email is registered with Scholyn, check its inbox and spam folder for the Firebase password-reset email.",
        false
      );
      input.value = "";
    } catch (error) {
      showResetMessage(form, friendlyResetError(error), true);
    } finally {
      setResetBusy(form, false);
    }
  });
}

function waitForFirebaseService() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    let settled = false;
    const finish = backend => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      window.removeEventListener("scholyn-firebase-ready", onReady);
      resolve(backend || null);
    };
    const onReady = () => finish(window.ScholynFirebase);
    const timeout = setTimeout(() => finish(window.ScholynFirebase), 8000);
    window.addEventListener("scholyn-firebase-ready", onReady, { once: true });
    if (window.ScholynFirebase) finish(window.ScholynFirebase);
  });
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""));
}

function friendlyResetError(error) {
  const code = String(error?.code || "");
  if (code.includes("invalid-email")) return "Enter a valid email address.";
  if (code.includes("too-many-requests")) return "Too many reset attempts were made. Please try again later.";
  if (code.includes("network-request-failed")) return "The reset request could not reach Firebase. Check your connection and try again.";
  if (code.includes("operation-not-allowed")) return "Email/password recovery is not enabled in Firebase Authentication.";
  return error?.message || "Password recovery could not be completed.";
}

function setResetBusy(form, busy) {
  const button = form.querySelector("button[type='submit']");
  if (!button) return;
  if (busy) {
    button.dataset.defaultText = button.textContent.trim();
    button.disabled = true;
    button.textContent = "Sending Reset Link...";
  } else {
    button.disabled = false;
    button.textContent = button.dataset.defaultText || "Send Reset Link";
  }
}

function showResetMessage(form, message, isError) {
  let box = form.querySelector(".auth-message");
  if (!box) {
    box = document.createElement("div");
    box.className = "auth-message";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    form.prepend(box);
  }
  box.textContent = message;
  box.hidden = !message;
  box.style.cssText = isError
    ? "margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#fef2f2;color:#991b1b;font-size:14px;line-height:1.5;"
    : "margin-bottom:14px;padding:12px 14px;border-radius:12px;background:#f0fdf4;color:#166534;font-size:14px;line-height:1.5;";
}
