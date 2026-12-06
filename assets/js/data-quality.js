const FIREBASE_SDK_VERSION = '12.15.0';
const VIEW_DEDUPE_HOURS = 24;
let firebaseContextPromise;
let activeTrigger = null;

boot();

function boot() {
  ensureStyles();
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-quality-trigger]');
    if (!trigger) return;
    event.preventDefault();
    activeTrigger = trigger;
    openReportDialog(trigger).catch(showFatal);
  });
  if (isInstitutionProfile()) trackInstitutionView().catch(() => {});
}

async function openReportDialog(trigger) {
  const context = await firebaseContext();
  const user = await currentUser(context.auth, context.authModule);
  if (!user) {
    const next = `${location.pathname}${location.search}${location.hash}`;
    sessionStorage.setItem('scholynPendingDataQuality', JSON.stringify(triggerPayload(trigger)));
    location.href = `/auth/login.html?next=${encodeURIComponent(next)}`;
    return;
  }

  const payload = triggerPayload(trigger);
  const dialog = ensureDialog();
  dialog.querySelector('[data-dq-title]').textContent = reportTitle(payload.reportType);
  dialog.querySelector('[name="reportType"]').value = payload.reportType;
  dialog.querySelector('[name="entityName"]').value = payload.entityName;
  dialog.querySelector('[name="suggestedInstitutionName"]').value = '';
  dialog.querySelector('[name="suggestedProgrammeName"]').value = payload.programmeName || '';
  dialog.querySelector('[name="description"]').value = '';
  dialog.querySelector('[name="reasonCode"]').value = defaultReason(payload.reportType);
  updateConditionalFields(dialog, payload.reportType);
  setStatus(dialog, '');
  dialog.showModal();

  const form = dialog.querySelector('form');
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    setStatus(dialog, 'Submitting…');
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      await context.firestoreModule.addDoc(
        context.firestoreModule.collection(context.db, 'dataQualityReports'),
        sanitize({
          ownerUid: user.uid,
          ownerEmail: user.email || '',
          reportType: values.reportType,
          reasonCode: values.reasonCode,
          entityType: payload.entityType,
          entityId: payload.entityId,
          entityName: values.entityName || payload.entityName,
          entityUrl: payload.entityUrl,
          studyAreaId: payload.studyAreaId,
          programmeName: payload.programmeName,
          suggestedInstitutionName: values.suggestedInstitutionName,
          suggestedProgrammeName: values.suggestedProgrammeName,
          description: values.description,
          status: 'new',
          priority: 'normal',
          localCreatedAt: new Date().toISOString(),
          createdAt: context.firestoreModule.serverTimestamp(),
          updatedAt: context.firestoreModule.serverTimestamp()
        })
      );
      setStatus(dialog, 'Submitted. The report is now in Scholyn’s data-quality queue.', 'success');
      setTimeout(() => dialog.close(), 900);
    } catch (error) {
      setStatus(dialog, error?.message || 'Could not submit this report.', 'error');
    } finally {
      submit.disabled = false;
    }
  };
}

function triggerPayload(trigger) {
  const inferred = inferEntity();
  return {
    reportType: trigger.dataset.reportType || 'incorrect_information',
    entityType: trigger.dataset.entityType || inferred.entityType,
    entityId: trigger.dataset.entityId || inferred.entityId,
    entityName: trigger.dataset.entityName || inferred.entityName,
    entityUrl: trigger.dataset.entityUrl || inferred.entityUrl,
    studyAreaId: trigger.dataset.studyAreaId || inferred.studyAreaId,
    programmeName: trigger.dataset.programmeName || ''
  };
}

function inferEntity() {
  const path = location.pathname;
  const h1 = document.querySelector('h1')?.textContent?.trim() || document.title.split('|')[0].trim();
  const designMatch = path.match(/^\/careers\/design\/([^/]+)\/?$/);
  if (designMatch) return { entityType: 'study-area', entityId: designMatch[1], entityName: h1, entityUrl: path, studyAreaId: designMatch[1] };
  if (/^\/careers\/design\/?$/.test(path)) return { entityType: 'design-domain', entityId: 'design', entityName: h1 || 'Design', entityUrl: path, studyAreaId: '' };
  if (isInstitutionProfile()) return { entityType: 'institution', entityId: path, entityName: h1, entityUrl: `${path}${location.search}`, studyAreaId: '' };
  return { entityType: 'page', entityId: path, entityName: h1, entityUrl: `${path}${location.search}`, studyAreaId: '' };
}

async function trackInstitutionView() {
  const key = `scholynProfileView:${location.pathname}${location.search}`;
  const previous = Number(localStorage.getItem(key) || 0);
  if (previous && Date.now() - previous < VIEW_DEDUPE_HOURS * 60 * 60 * 1000) return;
  const context = await firebaseContext();
  const user = await currentUser(context.auth, context.authModule);
  if (!user) return;
  const entity = inferEntity();
  const text = document.body.textContent || '';
  const incomplete = /basic institution profile|more information is added|may be incomplete|missing information/i.test(text);
  await context.firestoreModule.addDoc(
    context.firestoreModule.collection(context.db, 'institutionProfileViews'),
    sanitize({
      ownerUid: user.uid,
      entityId: entity.entityId,
      entityName: entity.entityName,
      entityUrl: entity.entityUrl,
      incomplete,
      localViewedAt: new Date().toISOString(),
      viewedAt: context.firestoreModule.serverTimestamp()
    })
  );
  localStorage.setItem(key, String(Date.now()));
}

function ensureDialog() {
  let dialog = document.querySelector('#scholynDataQualityDialog');
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'scholynDataQualityDialog';
  dialog.className = 'dq-dialog';
  dialog.innerHTML = `<form method="dialog" class="dq-panel"><div class="dq-head"><div><h2 data-dq-title>Report information</h2><p>Reports are reviewed by Scholyn administrators. Submissions do not change public data automatically.</p></div><button class="dq-close" type="button" aria-label="Close">×</button></div><div class="dq-grid"><input type="hidden" name="reportType"><label class="dq-field full"><span>Page or institution</span><input name="entityName" maxlength="240" readonly></label><label class="dq-field"><span>Issue type</span><select name="reasonCode" required><option value="course_not_offered">Course not offered</option><option value="programme_name_incorrect">Programme name incorrect</option><option value="wrong_campus">Wrong campus</option><option value="institution_closed">Institution closed</option><option value="incorrect_location">Incorrect location</option><option value="missing_institution">Missing institution</option><option value="missing_course">Missing course</option><option value="other">Other</option></select></label><label class="dq-field" data-dq-institution><span>Suggested institution</span><input name="suggestedInstitutionName" maxlength="240" placeholder="Institution name"></label><label class="dq-field full" data-dq-programme><span>Suggested / correct programme</span><input name="suggestedProgrammeName" maxlength="300" placeholder="Exact programme name, if known"></label><label class="dq-field full"><span>Details</span><textarea name="description" maxlength="3000" required placeholder="Explain what should be corrected or added. Include the source or official page when you know it."></textarea></label></div><div class="dq-actions"><button type="button" class="secondary" data-dq-cancel>Cancel</button><button type="submit" class="primary">Submit report</button></div><p class="dq-status" data-dq-status aria-live="polite"></p></form>`;
  document.body.append(dialog);
  dialog.querySelector('.dq-close').onclick = () => dialog.close();
  dialog.querySelector('[data-dq-cancel]').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { activeTrigger = null; });
  dialog.querySelector('[name="reportType"]').addEventListener('change', event => updateConditionalFields(dialog, event.target.value));
  return dialog;
}

function updateConditionalFields(dialog, type) {
  dialog.querySelector('[data-dq-institution]').hidden = type !== 'missing_institution';
  dialog.querySelector('[data-dq-programme]').hidden = !['missing_course', 'incorrect_information'].includes(type);
}

function reportTitle(type) {
  if (type === 'missing_institution') return 'Suggest a missing institution';
  if (type === 'missing_course') return 'Suggest a missing course';
  return 'Report incorrect information';
}
function defaultReason(type) { return type === 'missing_institution' ? 'missing_institution' : type === 'missing_course' ? 'missing_course' : 'other'; }
function setStatus(dialog, message, kind = '') { const el = dialog.querySelector('[data-dq-status]'); el.textContent = message; el.className = `dq-status ${kind}`.trim(); }
function isInstitutionProfile() { return /^\/(institutions|universities|colleges)\//.test(location.pathname) && !/^\/(institutions|universities|colleges)\/?$/.test(location.pathname); }
function ensureStyles() { if (document.querySelector('link[data-data-quality-style]')) return; const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/assets/css/data-quality.css'; link.dataset.dataQualityStyle = 'true'; document.head.append(link); }
function sanitize(value) { return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== '')); }
function showFatal(error) { console.error('Data-quality workflow failed', error); alert('The data-quality form could not be opened. Please try again after signing in.'); }

async function firebaseContext() {
  if (firebaseContextPromise) return firebaseContextPromise;
  firebaseContextPromise = (async () => {
    const config = window.SCHOLYN_FIREBASE_CONFIG || {};
    if (!config.apiKey || !config.projectId) throw new Error('Firebase configuration is unavailable.');
    const [appModule, authModule, firestoreModule] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}/firebase-firestore.js`)
    ]);
    const app = appModule.getApps()[0] || appModule.initializeApp(config);
    return { authModule, firestoreModule, auth: authModule.getAuth(app), db: firestoreModule.getFirestore(app) };
  })();
  return firebaseContextPromise;
}

function currentUser(auth, authModule) {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise(resolve => {
    let unsubscribe = () => {};
    const timer = setTimeout(() => { unsubscribe(); resolve(null); }, 1600);
    unsubscribe = authModule.onAuthStateChanged(auth, user => { clearTimeout(timer); unsubscribe(); resolve(user || null); });
  });
}
