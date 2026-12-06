const FIREBASE_SDK_VERSION = '12.15.0';
const state = { reports: [], views: [], history: [], user: null, db: null, firestore: null };

boot().catch(error => showMessage(error?.message || 'Could not load the data-quality queue.', true));

async function boot() {
  const config = window.SCHOLYN_FIREBASE_CONFIG || {};
  const [appModule, authModule, firestoreModule] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
  ]);
  const app = appModule.getApps()[0] || appModule.initializeApp(config);
  const auth = authModule.getAuth(app);
  state.db = firestoreModule.getFirestore(app);
  state.firestore = firestoreModule;
  state.user = await waitForUser(auth, authModule);
  if (!state.user) throw new Error('Sign in with an administrator account to open this queue.');
  const token = await state.user.getIdTokenResult();
  if (token.claims.admin !== true) throw new Error('Administrator access is required.');
  bindControls();
  await refresh();
}

async function refresh() {
  showMessage('Loading reports and usage signals…');
  const { getDocs, collection } = state.firestore;
  const [reportSnapshot, viewSnapshot, historySnapshot] = await Promise.all([
    getDocs(collection(state.db, 'dataQualityReports')),
    getDocs(collection(state.db, 'institutionProfileViews')),
    getDocs(collection(state.db, 'dataQualityHistory'))
  ]);
  state.reports = reportSnapshot.docs.map(doc => ({ id: doc.id, ...normalize(doc.data()) }));
  state.views = viewSnapshot.docs.map(doc => ({ id: doc.id, ...normalize(doc.data()) }));
  state.history = historySnapshot.docs.map(doc => ({ id: doc.id, ...normalize(doc.data()) }));
  render();
  showMessage(`Loaded ${state.reports.length} report(s), ${state.views.length} signed-in profile view(s) and ${state.history.length} history record(s).`);
}

function bindControls() {
  document.querySelector('[data-dq-refresh]')?.addEventListener('click', refresh);
  document.querySelector('[data-dq-search]')?.addEventListener('input', render);
  document.querySelector('[data-dq-status-filter]')?.addEventListener('change', render);
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-dq-transition]');
    if (!button) return;
    transitionReport(button.dataset.reportId, button.dataset.dqTransition).catch(error => showMessage(error?.message || 'Update failed.', true));
  });
}

function render() {
  const query = normalizeText(document.querySelector('[data-dq-search]')?.value);
  const status = document.querySelector('[data-dq-status-filter]')?.value || '';
  const viewCounts = countViews();
  const reportCounts = countReports();
  const filtered = [...state.reports]
    .filter(report => !status || report.status === status)
    .filter(report => !query || normalizeText(`${report.entityName} ${report.entityId} ${report.reportType} ${report.reasonCode} ${report.description} ${report.suggestedInstitutionName} ${report.suggestedProgrammeName}`).includes(query))
    .sort((a, b) => priorityScore(b, viewCounts, reportCounts) - priorityScore(a, viewCounts, reportCounts) || timestamp(b.createdAt) - timestamp(a.createdAt));

  setText('[data-dq-total]', state.reports.length);
  setText('[data-dq-open]', state.reports.filter(item => !['resolved', 'rejected'].includes(item.status)).length);
  setText('[data-dq-incomplete-views]', state.views.filter(item => item.incomplete === true).length);
  renderReports(filtered, viewCounts, reportCounts);
  renderIncompleteProfiles();
  renderHistory();
}

function renderReports(reports, viewCounts, reportCounts) {
  const body = document.querySelector('[data-dq-report-body]');
  if (!body) return;
  body.innerHTML = reports.length ? reports.map(report => {
    const views = viewCounts.get(report.entityId) || 0;
    const repeats = reportCounts.get(report.entityId) || 0;
    const score = priorityScore(report, viewCounts, reportCounts);
    const priority = score >= 30 ? 'high' : score >= 15 ? 'medium' : 'normal';
    return `<tr><td><strong>${escapeHtml(report.entityName || report.entityId || 'Unknown')}</strong><a href="${escapeAttr(report.entityUrl || '#')}" target="_blank" rel="noopener">Open page</a><br><small>${escapeHtml(report.entityType || '')}</small></td><td><strong>${escapeHtml(label(report.reportType))}</strong>${escapeHtml(label(report.reasonCode))}<br><small>${escapeHtml(report.description || report.suggestedProgrammeName || report.suggestedInstitutionName || '')}</small></td><td>${escapeHtml(report.status || 'new')}</td><td><span class="dq-priority ${priority}">${score}</span><br><small>${views} views · ${repeats} reports</small></td><td>${escapeHtml(formatDate(report.createdAt || report.localCreatedAt))}</td><td><div class="dq-admin-controls">${transitionButtons(report)}</div></td></tr>`;
  }).join('') : '<tr><td colspan="6">No reports match the current filters.</td></tr>';
}

function renderIncompleteProfiles() {
  const body = document.querySelector('[data-dq-incomplete-body]');
  if (!body) return;
  const groups = new Map();
  for (const view of state.views.filter(item => item.incomplete === true)) {
    const key = view.entityId || view.entityUrl;
    if (!key) continue;
    const current = groups.get(key) || { entityId: key, entityName: view.entityName || key, entityUrl: view.entityUrl || '', views: 0, lastViewedAt: null };
    current.views += 1;
    if (timestamp(view.viewedAt || view.localViewedAt) > timestamp(current.lastViewedAt)) current.lastViewedAt = view.viewedAt || view.localViewedAt;
    groups.set(key, current);
  }
  const rows = [...groups.values()].sort((a, b) => b.views - a.views || timestamp(b.lastViewedAt) - timestamp(a.lastViewedAt)).slice(0, 30);
  body.innerHTML = rows.length ? rows.map(item => `<tr><td><strong>${escapeHtml(item.entityName)}</strong><a href="${escapeAttr(item.entityUrl || '#')}" target="_blank" rel="noopener">Open profile</a></td><td>${item.views}</td><td>${escapeHtml(formatDate(item.lastViewedAt))}</td></tr>`).join('') : '<tr><td colspan="3">No signed-in views of incomplete profiles have been recorded yet.</td></tr>';
}

function renderHistory() {
  const body = document.querySelector('[data-dq-history-body]');
  if (!body) return;
  const rows = [...state.history].sort((a, b) => timestamp(b.createdAt || b.localCreatedAt) - timestamp(a.createdAt || a.localCreatedAt)).slice(0, 50);
  body.innerHTML = rows.length ? rows.map(item => `<tr><td>${escapeHtml(item.entityName || item.entityId || '')}</td><td>${escapeHtml(item.fromStatus || '')} → ${escapeHtml(item.toStatus || '')}</td><td>${escapeHtml(item.note || '')}</td><td>${escapeHtml(formatDate(item.createdAt || item.localCreatedAt))}</td></tr>`).join('') : '<tr><td colspan="4">No correction history has been recorded yet.</td></tr>';
}

async function transitionReport(reportId, toStatus) {
  const report = state.reports.find(item => item.id === reportId);
  if (!report || report.status === toStatus) return;
  const note = prompt(`Optional note for ${toStatus.replaceAll('_', ' ')}:`) || '';
  const { doc, updateDoc, addDoc, collection, serverTimestamp } = state.firestore;
  const fromStatus = report.status || 'new';
  await updateDoc(doc(state.db, 'dataQualityReports', reportId), {
    status: toStatus,
    adminUid: state.user.uid,
    resolutionNote: note.slice(0, 2000),
    updatedAt: serverTimestamp()
  });
  await addDoc(collection(state.db, 'dataQualityHistory'), {
    reportId,
    entityId: report.entityId || '',
    entityName: report.entityName || '',
    entityUrl: report.entityUrl || '',
    fromStatus,
    toStatus,
    note: note.slice(0, 2000),
    adminUid: state.user.uid,
    localCreatedAt: new Date().toISOString(),
    createdAt: serverTimestamp()
  });
  await refresh();
}

function transitionButtons(report) {
  const options = ['triaged', 'in_review', 'resolved', 'rejected'];
  return options.filter(status => status !== report.status).map(status => `<button type="button" data-dq-transition="${status}" data-report-id="${escapeAttr(report.id)}">${escapeHtml(status.replaceAll('_', ' '))}</button>`).join('');
}
function countViews() { const map = new Map(); for (const item of state.views) if (item.entityId) map.set(item.entityId, (map.get(item.entityId) || 0) + 1); return map; }
function countReports() { const map = new Map(); for (const item of state.reports) if (item.entityId) map.set(item.entityId, (map.get(item.entityId) || 0) + 1); return map; }
function priorityScore(report, views, reports) { return (reports.get(report.entityId) || 1) * 10 + Math.min(20, views.get(report.entityId) || 0) + (report.status === 'new' ? 3 : 0); }
function waitForUser(auth, authModule) { if (auth.currentUser) return Promise.resolve(auth.currentUser); return new Promise(resolve => { let off = () => {}; const timer = setTimeout(() => { off(); resolve(null); }, 2500); off = authModule.onAuthStateChanged(auth, user => { clearTimeout(timer); off(); resolve(user || null); }); }); }
function normalize(data) { return Object.fromEntries(Object.entries(data || {}).map(([key, value]) => [key, value?.toDate ? value.toDate().toISOString() : value])); }
function timestamp(value) { const time = Date.parse(value || 0); return Number.isFinite(time) ? time : 0; }
function formatDate(value) { const time = timestamp(value); return time ? new Date(time).toLocaleString('en-IN') : '—'; }
function label(value) { return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase()); }
function normalizeText(value) { return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function escapeHtml(value) { return String(value || '').replace(/[&<>"']/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char])); }
function escapeAttr(value) { return escapeHtml(value); }
function setText(selector, value) { const el = document.querySelector(selector); if (el) el.textContent = new Intl.NumberFormat('en-IN').format(Number(value || 0)); }
function showMessage(message, error = false) { const el = document.querySelector('[data-dq-message]'); if (!el) return; el.textContent = message; el.style.color = error ? '#b42318' : ''; }
