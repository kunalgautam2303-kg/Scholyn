const region = document.getElementById('admin-school-demo');
const status = document.getElementById('demo-access-status');
const returnLink = document.getElementById('demo-return');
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
      frame.className = 'admin-demo-frame';
      frame.src = '../admin-school-demo/?quick=1&role=counsellor';
      region.replaceChildren(frame);
    } catch {
      status.textContent = 'The demo requires an authorised Scholyn admin session.';
      if (returnLink) returnLink.hidden = false;
    }
  })();
}
window.addEventListener('scholyn-auth-ready', event => openForAdmin(event.detail?.session), { once: true });
if (window.ScholynVerifiedSession) openForAdmin(window.ScholynVerifiedSession);
