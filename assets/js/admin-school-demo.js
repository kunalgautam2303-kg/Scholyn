const region = document.getElementById('admin-school-demo');
const returnLink = document.getElementById('demo-return');
let status = document.getElementById('demo-access-status');
let opening;

function showStatus(message) {
  if (!region || !status) return;
  status.textContent = message;
  if (!region.contains(status)) region.replaceChildren(status);
  if (returnLink) {
    region.append(returnLink);
    returnLink.hidden = false;
  }
}

function openForAdmin(session) {
  if (opening || !region || !status || session?.role !== 'admin') return;
  opening = (async () => {
    try {
      const version = '12.15.0';
      const [app, auth, firestore] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
      ]);
      const firebaseApp = app.getApp();
      const client = auth.getAuth(firebaseApp);
      const user = client.currentUser;
      if (!user || user.uid !== session.uid || (await user.getIdTokenResult(true)).claims.admin !== true) throw new Error();
      const payload = await firestore.getDocFromServer(
        firestore.doc(firestore.getFirestore(firebaseApp), 'privateSchoolDemo', 'active')
      );
      if (client.currentUser?.uid !== user.uid) throw new Error();
      const demo = payload.data();
      if (!payload.exists() || demo?.version !== 1 || typeof demo.document !== 'string'
          || !demo.document.startsWith('<!doctype html>') || demo.document.length > 900000) {
        showStatus('The private demo is temporarily unavailable. Please try again later.');
        return;
      }
      const frame = document.createElement('iframe');
      frame.title = 'Fictional Scholyn school dashboards';
      frame.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms');
      frame.referrerPolicy = 'no-referrer';
      frame.className = 'admin-demo-frame';
      frame.srcdoc = demo.document;
      const closeDemo = () => showStatus('Sign in as a Scholyn administrator to open the demo.');
      const release = auth.onIdTokenChanged(client, async current => {
        if (current?.uid !== user.uid) return closeDemo();
        try {
          if ((await current.getIdTokenResult()).claims.admin !== true) closeDemo();
        } catch {
          closeDemo();
        }
      });
      // Drop the payload from browser history snapshots as well as on sign-out.
      window.addEventListener('pagehide', () => { release(); frame.remove(); }, { once: true });
      region.replaceChildren(frame);
    } catch {
      showStatus('The demo requires an authorised Scholyn admin session.');
    }
  })();
}
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
window.addEventListener('scholyn-auth-ready', event => openForAdmin(event.detail?.session), { once: true });
if (window.ScholynVerifiedSession) openForAdmin(window.ScholynVerifiedSession);
