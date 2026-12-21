const roles = new Set(["counsellor", "principal", "school-administrator", "other-school-staff"]);
const invalid = field => ({ ok: false, field });
const text = (fields, key) => String(fields.get(key) ?? "").trim();

export function validatePilot(fields) {
  const name = text(fields, "name"), school = text(fields, "school");
  const email = text(fields, "email"), role = text(fields, "role");
  if (name.length < 2 || name.length > 80 || /[\r\n]/.test(name)) return invalid("name");
  if (school.length < 2 || school.length > 120 || /[\r\n]/.test(school)) return invalid("school");
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) return invalid("email");
  if (!roles.has(role)) return invalid("role");
  if (fields.get("adult") !== "yes") return invalid("adult");
  return { ok: true, data: { name, school, email, role, adult: true } };
}

export async function sendPilot(payload, { submit, online = () => navigator.onLine }) {
  if (typeof submit !== "function") return "unavailable";
  if (!online()) return "offline";
  try {
    const response = await submit(payload);
    if (response?.accepted === true && response.requestId === payload.requestId) return "accepted";
    if (response?.code === "rate_limited") return "rate_limited";
    if (response?.code === "unavailable") return "unavailable";
  } catch {
    // Response could have been lost after a write. Preserve the same retry key.
  }
  return "unconfirmed";
}

const messages = {
  offline: "You’re offline. Reconnect and try again. Nothing was sent.",
  unavailable: "Pilot requests are temporarily unavailable. Please try again later.",
  rate_limited: "Too many requests. Wait a little and then try again.",
  unconfirmed: "We couldn’t confirm receipt. Your details are still here; please try again.",
};
const fieldMessages = {
  name: "Enter your name (2 to 80 characters).",
  school: "Enter the school name (2 to 120 characters).",
  email: "Enter a valid school work email.",
  role: "Choose your role.",
  adult: "Confirm that you’re an adult contacting us for a school.",
};

// No adapter is configured, loaded or inferred here. The unmounted public slot
// stays hidden. Test fixtures inject a local adapter; release wiring is separate.
export function mountSchoolPilot(slot, { submit, online, requestId = () => crypto.randomUUID(), preview = false } = {}) {
  if (!slot || slot.hasChildNodes() || typeof submit !== "function") return null;
  slot.innerHTML = `<div class="pilot-intake">
    <h2 id="school-pilot-title">Request a school pilot</h2>
    <p>For adult school representatives. No account needed. Please don’t send any student information.</p>
    ${preview ? '<p><strong>Test fixture.</strong> Use fictional details. Nothing will be sent.</p>' : ''}
    <form method="post" aria-labelledby="school-pilot-title" novalidate>
      <div class="pilot-grid">
      <label>Your name<input name="name" autocomplete="name" maxlength="80" required></label>
      <label>School name<input name="school" autocomplete="organization" maxlength="120" required></label>
      <label>School work email<input type="email" name="email" autocomplete="email" maxlength="254" required></label>
      <label>Your role<select name="role" required><option value="">Choose your role</option><option value="counsellor">Counsellor</option><option value="principal">Principal</option><option value="school-administrator">School administrator</option><option value="other-school-staff">Other school staff</option></select></label>
      </div>
      <label class="pilot-check"><input type="checkbox" value="yes" name="adult" required> I’m an adult contacting Scholyn on behalf of a school.</label>
      <button type="submit">Send pilot request</button>
      <p class="pilot-feedback" role="status" aria-live="polite"></p>
    </form></div>`;

  const form = slot.querySelector("form");
  const feedback = form.querySelector(".pilot-feedback");
  const button = form.querySelector("button");
  feedback.id = "school-pilot-feedback";
  let busy = false, finished = false, lastPayload, id, previous;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || finished) return;
    if (previous) {
      previous.removeAttribute("aria-invalid");
      previous.removeAttribute("aria-describedby");
      previous = null;
    }
    const validated = validatePilot(new FormData(form));
    if (!validated.ok) {
      previous = form.elements.namedItem(validated.field);
      previous.setAttribute("aria-invalid", "true");
      previous.setAttribute("aria-describedby", feedback.id);
      feedback.textContent = fieldMessages[validated.field];
      previous.focus();
      return;
    }

    const serialized = JSON.stringify(validated.data);
    if (serialized !== lastPayload) { lastPayload = serialized; id = requestId(); }
    busy = true;
    const controls = [...form.elements];
    for (const control of controls) control.disabled = true;
    feedback.textContent = "Sending…";
    const result = await sendPilot({ ...validated.data, requestId: id, source: slot.dataset.schoolPilot }, { submit, online });
    if (result === "accepted") {
      finished = true;
      form.reset();
      feedback.textContent = preview ? "Test request accepted. Nothing was sent." : "Your pilot request was received.";
      button.textContent = "Request received";
    } else {
      for (const control of controls) control.disabled = false;
      feedback.textContent = messages[result];
    }
    busy = false;
  });
  slot.hidden = false;
  return form;
}
