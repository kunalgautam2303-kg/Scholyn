// Keep the review build disconnected even when someone follows a deep link.
if (window.SCHOLYN_PAGES_PREVIEW) {
  const form = document.querySelector("#loginForm, #guideSignupForm");
  const note = document.querySelector(".login-shell-note");
  document.querySelectorAll("[data-student-guide-form] input, [data-student-guide-form] button, #loginForm input, #loginForm button, .phone-login-box input, .phone-login-box button")
    .forEach(control => control.disabled = true);
  // The Class 10 form also uses a class dropdown.
  form?.querySelectorAll("select").forEach(control => control.disabled = true);
  form?.addEventListener("submit", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  note?.prepend(form?.id === "guideSignupForm" ? "Preview only. Account creation is disabled here. " : "Preview only. Sign-in is disabled here. ");
  const status = document.getElementById("loginSessionStatus");
  if (status) status.hidden = true;
}
