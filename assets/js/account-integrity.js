window.addEventListener("DOMContentLoaded", initializeAccountIntegrity);

async function initializeAccountIntegrity() {
  const root = document.getElementById("accountIntegrityApp");
  if (!root) return;
  try {
    const backend = await waitForBackend();
    const session = await backend?.getCurrentSession?.();
    if (!session?.uid || !session.role) throw new Error("Login is required.");
    const profile = session.profile || {};
    root.innerHTML = `
      <article class="suite-card">
        <span class="suite-badge">Account</span>
        <h2>${escapeHtml(session.displayName || profile.displayName || "Scholyn User")}</h2>
        <p><strong>Role:</strong> ${escapeHtml(session.role)}<br><strong>Email:</strong> ${escapeHtml(session.email || profile.email || "-")}<br><strong>Status:</strong> ${escapeHtml(profile.accountStatus || "active")}</p>
      </article>
      <article class="suite-card" style="margin-top:20px">
        <span class="suite-badge">Privacy & Deletion</span>
        <h2>Request account and data deletion</h2>
        <p>This request immediately marks the Scholyn account for deletion and blocks private account actions. The administrator must remove the remaining Firebase Authentication identity and owned cloud records as one controlled operation.</p>
        <label style="display:grid;gap:8px;margin:16px 0">Reason (optional)<textarea id="deletionReason" rows="4" maxlength="1000" placeholder="Reason for deletion"></textarea></label>
        <label style="display:flex;gap:10px;align-items:flex-start;margin:16px 0"><input id="confirmDeletion" type="checkbox"> <span>I understand that requesting deletion will disable this Scholyn account and its private features.</span></label>
        <button id="requestDeletionBtn" class="suite-btn" type="button">Request Deletion</button>
        <p id="deletionMessage" style="margin-top:14px"></p>
      </article>`;

    document.getElementById("requestDeletionBtn")?.addEventListener("click", async event => {
      const button = event.currentTarget;
      const message = document.getElementById("deletionMessage");
      if (!document.getElementById("confirmDeletion")?.checked) {
        message.textContent = "Confirm the deletion acknowledgement first.";
        return;
      }
      button.disabled = true;
      button.textContent = "Submitting...";
      try {
        await backend.requestAccountDeletion(document.getElementById("deletionReason")?.value || "");
        message.textContent = "Deletion request recorded. Signing out...";
        await backend.signOut?.();
        localStorage.removeItem("scholynPrototypeSession");
        window.setTimeout(() => location.replace("login.html?deletion=requested"), 500);
      }
      catch (error) {
        message.textContent = error.message || "Could not submit deletion request.";
        button.disabled = false;
        button.textContent = "Request Deletion";
      }
    });
  }
  catch (error) {
    root.innerHTML = `<article class="suite-card"><h2>Account unavailable</h2><p>${escapeHtml(error.message || "Could not load your account.")}</p></article>`;
  }
}

function waitForBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 10000);
    window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timeout); resolve(window.ScholynFirebase || null); }, { once: true });
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
}
