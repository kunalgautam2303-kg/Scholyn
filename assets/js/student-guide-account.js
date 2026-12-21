"use strict";

(() => {
  const form = document.querySelector("[data-student-guide-form]");
  if (!form || window.SCHOLYN_PAGES_PREVIEW) return;
  const signup = form.id === "guideSignupForm";
  const remove = form.id === "guideRemoveForm";
  const message = document.getElementById("guideAuthMessage");
  const button = form.querySelector("button[type=submit]");
  const guideUrl = new URL("../careers/stream-guide.html", location.href);
  const defaultLabel = button.textContent;
  let busy = false;

  function show(text, isError = false) {
    message.textContent = text;
    message.dataset.error = String(isError);
    message.hidden = !text;
  }

  function updateBusy(value) {
    busy = value;
    form.setAttribute("aria-busy", String(value));
    button.disabled = value;
    button.textContent = value ? "Please wait…" : defaultLabel;
  }

  async function backend() {
    if (window.ScholynAuthPersistenceReady) await window.ScholynAuthPersistenceReady;
    if (window.ScholynFirebase?.mode === "firebase") return window.ScholynFirebase;
    return new Promise(resolve => {
      const finish = () => {
        clearTimeout(timeout);
        window.removeEventListener("scholyn-firebase-ready", finish);
        const service = window.ScholynFirebase;
        resolve(service?.mode === "firebase" ? service : null);
      };
      const timeout = setTimeout(finish, 6500);
      window.addEventListener("scholyn-firebase-ready", finish);
      if (window.ScholynFirebase?.mode === "firebase") finish();
    });
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    show("");
    updateBusy(true);
    try {
      const service = await backend();
      if (!service) throw new Error("Secure account access is temporarily unavailable. Try again later.");
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      if (remove) {
        await service.removeCareerGuideProfile({email, password});
        form.reset();
        show("Your Career Guidance details have been removed. Your sign-in and school enrolment were not deleted.");
      } else if (signup) {
        const result = await service.registerCareerGuide({
          email, password,
          name: document.getElementById("guideStudentName").value.trim(),
          classLevel: document.getElementById("guideStudentClass").value,
          mobile: document.getElementById("guideStudentPhone").value.trim()
        });
        if (result.emailVerified) {
          location.assign(guideUrl.href);
          return;
        }
        document.getElementById("password").value = "";
        show("Check your inbox. After verifying your email, return to this form and choose Create account again to save your student details.");
      } else {
        const institutional = await service.signIn({email, password});
        if (!institutional?.role) {
          const independent = await service.getCareerGuideSession();
          if (!independent?.uid) {
            await service.signOut();
            show(independent?.emailPending
              ? "Verify your email first. To resend the link, use Create a student account again."
              : "This account does not have a career-guidance profile. Use Create a student account to finish setup.", true);
            return;
          }
        }
        location.assign(guideUrl.href);
        return;
      }
    } catch (error) {
      const code = String(error?.code || "");
      if (["auth/invalid-credential","auth/wrong-password","auth/user-not-found"].includes(code)) {
        show("Check your email or password.", true);
      } else if (code === "auth/too-many-requests") {
        show("Too many attempts. Wait a little and try again.", true);
      } else if (code === "guidance/invalid-profile" || code === "guidance/not-student" || code === "guidance/email-not-sent") {
        show(error.message, true);
      } else {
        show("Could not complete the request. Check your connection and try again.", true);
      }
    } finally {
      updateBusy(false);
    }
  });

  if (signup || remove) return;
  // Reuse a verified persistent session without making students re-enter details.
  void (async () => {
    updateBusy(true);
    try {
      const service = await backend();
      const session = await service?.getCurrentSession?.();
      if (session?.role || (await service?.getCareerGuideSession?.())?.uid) {
        location.replace(guideUrl.href);
      }
    } catch {
      show("Could not check your saved session. Try signing in again.", true);
    } finally {
      updateBusy(false);
    }
  })();
})();
