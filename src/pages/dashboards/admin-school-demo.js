const region = document.getElementById('admin-school-demo');
const status = document.getElementById('demo-access-status');
let opening;
function openForAdmin(session) {
  if (opening || !region || !status || session?.role !== 'admin') return;
  opening = (async () => {
    try {
      const version = '12.15.0';
      const [app, auth] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`)
      ]);
      const user = auth.getAuth(app.getApp()).currentUser;
      if (!user || user.uid !== session.uid || (await user.getIdTokenResult(true)).claims.admin !== true) throw new Error();
      const frame = document.createElement('iframe');
      frame.title = 'Fictional Scholyn school dashboards';
      // Demo form handlers are local; its CSP still blocks all network form posts and connections.
      frame.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms');
      frame.referrerPolicy = 'no-referrer';
      frame.style.cssText = 'display:block;width:100%;height:80vh;border:1px solid #dce6f5;border-radius:18px;background:#fff';
      const roles = [...document.querySelectorAll('[data-demo-role]')];
      function enter(role) {
        if (!['counsellor','principal','student'].includes(role)) return;
        frame.src = '../admin-school-demo/?quick=1&role=' + role;
        for (const button of roles) button.setAttribute('aria-pressed', String(button.dataset.demoRole === role));
      }
      for (const button of roles) button.addEventListener('click', () => enter(button.dataset.demoRole));
      document.getElementById('demo-role-controls').hidden = false;
      enter('counsellor');
      region.replaceChildren(frame);
      status.textContent = 'Demo ready. Use the buttons to open another demo role.';
    } catch {
      status.textContent = 'The demo requires an authorised Scholyn admin session.';
    }
  })();
}
window.addEventListener('scholyn-auth-ready', event => openForAdmin(event.detail?.session), { once: true });
if (window.ScholynVerifiedSession) openForAdmin(window.ScholynVerifiedSession);
