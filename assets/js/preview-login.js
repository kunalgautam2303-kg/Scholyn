// Keep the review build disconnected even when someone follows a deep link.
if (window.SCHOLYN_PAGES_PREVIEW) {
  const form = document.querySelector("#loginForm");
  const note = document.querySelector(".login-shell-note");
  document.querySelectorAll("#loginForm input, #loginForm button, .phone-login-box input, .phone-login-box button")
    .forEach(control => control.disabled = true);
  form.addEventListener("submit", event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  note.prepend("Preview only. Sign-in is disabled here. ");
  document.getElementById("loginSessionStatus").hidden = true;
}
