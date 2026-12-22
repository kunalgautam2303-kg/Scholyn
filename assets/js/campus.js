import { universityFee, universityFeeText, hasReviewedProgrammeFee } from './university-fee-evidence.js?v=fee-filter-2';

const NATIONAL_EXAMS_CALENDAR = [
  { exam: 'JEE Main (Session 1 & 2)', reg: 'Nov – Dec & Feb', examWindow: 'Jan & April (Annual)', counselling: 'JoSAA / CSAB (Jun – Aug)', portal: 'https://jeemain.nta.nic.in/' },
  { exam: 'JEE Advanced (IITs)', reg: 'Late April – Early May', examWindow: 'May (Annual)', counselling: 'JoSAA 6 Rounds (Jun – Jul)', portal: 'https://jeeadv.ac.in/' },
  { exam: 'NEET UG (MBBS / AIIMS / BDS)', reg: 'February – March', examWindow: 'First Sunday of May', counselling: 'MCC AIQ + State (Jul – Oct)', portal: 'https://neet.nta.nic.in/' },
  { exam: 'CUET-UG (DU / BHU / Central Univs)', reg: 'February – March', examWindow: 'May (Annual)', counselling: 'CSAS / Samarth Portals (Jun – Aug)', portal: 'https://cuet.nta.nic.in/' },
  { exam: 'CAT (IIMs & Top MBA)', reg: 'August – September', examWindow: 'Last Sunday of November', counselling: 'PI Shortlists & CAP (Jan – Apr)', portal: 'https://iimcat.ac.in/' },
  { exam: 'CLAT UG (NLUs)', reg: 'July – October', examWindow: 'First Sunday of December', counselling: 'Consortium 5 Lists (Dec – May)', portal: 'https://consortiumofnlus.ac.in/' },
  { exam: 'IISER Aptitude Test (IAT)', reg: 'March – May', examWindow: 'May / June (Annual)', counselling: 'IISER Centralized Rounds (Jul – Aug)', portal: 'https://iiseradmission.in/' },
  { exam: 'GATE (M.Tech / PSU)', reg: 'August – September', examWindow: 'February (Annual)', counselling: 'COAP / CCMT (May – Jul)', portal: 'https://gate2026.iitg.ac.in/' },
  { exam: 'BITSAT (BITS Pilani / Goa / Hyd)', reg: 'January – April', examWindow: 'May & June (2 Sessions)', counselling: 'BITS Iterations (Jul – Aug)', portal: 'https://www.bitsadmission.com/' }
];

const STREAMS = [
  'All Streams', 'Science', 'Management', 'Arts & Humanities',
  'Engineering', 'Commerce', 'Law', 'Medicine & Health',
  'Pharmacy', 'Agriculture', 'Design', 'Architecture'
];

const $ = id => document.getElementById(id);
const root = new URL('./', location.href);
const params = new URLSearchParams(location.search);
const INSTITUTIONS = [];
const profiles = new Map();
async function getJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error('Data unavailable');
  return response.json();
}
async function getProfile(row) {
  const key = row.bucket;
  if (!profiles.has(key)) profiles.set(key, getJSON('./data/' + key + '.json').catch(error => {
    profiles.delete(key);
    throw error;
  }));
  const info = (await profiles.get(key))[row.id];
  if (!info) throw Error('No profile');
  return {...row,...info, rankings:{...row.rankings,...info.rankings},
    courses:info.courses.map((course,i)=>({...course,programme:row.programmes[i]})),
    admissions:{...row.admissions,...info.admissions},
    v3:{...row.v3,...info.v3,connectivity:{...info.v3.connectivity,nearestAirportHub:row.airport}}};
}
const BY_ID = new Map(INSTITUTIONS.map(i => [i.id, i]));

const state = {
  view: 'directory', kind:'all',
  search: '',
  stream: 'All Streams',
  schoolStream: 'all',
  ownership: 'all',
  stateName: 'all',
  feeBand: 'all',
  reviewedFeesOnly: false,
  exam: 'all',
  nirfTop10: false,
  waiverOnly: false,
  sort: 'nirf',
  page: 1,
  perPage: 24,
  shortlist: [],
  shortlistTags: {},
  compare: [],
  reviews: {},
  activeProfileId: null,
  activeProfileTab: 'overview',
  deadlineTab: 'shortlist'
};

function safeStorageGet(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) { return fallback; }
}
function safeStorageSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
}

function copyText(text, successMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}
function fallbackCopy(text, successMsg) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); showToast(successMsg); } catch (e) { showToast('Copy unavailable in this browser'); }
  document.body.removeChild(ta);
}


function renderUniversityFee(inst) {
  const { label, detail, source } = universityFee(inst);
  return `<div data-university-fee class="flex flex-col gap-0.5">
    <span class="font-semibold text-slate-800">${source && !detail
      ? `<a class="text-brand-700 underline" href="${esc(source)}" target="_blank" rel="noopener noreferrer" aria-label="Check official site for ${esc(inst.name)} fees">${esc(label)}</a>`
      : esc(label)}</span>
    ${detail ? `<span class="text-[11px] text-slate-600">${esc(detail)}</span>
      <a class="text-[11px] text-brand-700 underline" href="${esc(source)}" target="_blank" rel="noopener noreferrer" aria-label="Official fee schedule for ${esc(inst.name)}">Official fee schedule</a>` : ''}
  </div>`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function fmtLoc(city, stateName) {
  const c = String(city || '').trim();
  const s = String(stateName || '').trim();
  if (!c) return s;
  if (!s || c.toLowerCase() === s.toLowerCase()) return c;
  return `${c}, ${s}`;
}

async function initStorageAndHash() {
  const aliases = { alias: {}, search: {} };
  try {
    const data = await getJSON('./data/legacy.json');
    for (const key of ['alias', 'search']) {
      const map = data?.[key];
      if (map && typeof map === 'object' && !Array.isArray(map)) aliases[key] = map;
    }
  } catch {
    // Keep canonical selections usable and retry migration on the next visit.
  }
  const resolve = id => BY_ID.has(id) || !Object.hasOwn(aliases.alias, id) ? id : aliases.alias[id];
  const valid = list => Array.from(new Set((Array.isArray(list)?list:[]).map(resolve).filter(id=>BY_ID.has(id))));
  state.shortlist = valid(safeStorageGet('scholyn_v3_shortlist', []));
  if (Object.keys(aliases.alias).length && !safeStorageGet('scholyn_v3_migrated',false)) {
    const old = safeStorageGet('scholyn.shortlist.institutions.v1',[]);
    if (Array.isArray(old)) {
      state.shortlist = valid([...state.shortlist,...old]);
      safeStorageSet('scholyn_v3_shortlist',state.shortlist);
      safeStorageSet('scholyn_v3_migrated',true);
    }
  }
  state.shortlistTags = safeStorageGet('scholyn_v3_shortlist_tags', {}) || {};
  state.compare = valid(safeStorageGet('scholyn_v3_compare', [])).slice(0,3);
  state.reviews = safeStorageGet('scholyn_v3_reviews', {}) || {};
  for (const key of ['shortlistTags','reviews']) {
    if(typeof state[key] !== 'object' || Array.isArray(state[key])) state[key] = {};
  }
  // Populate state dropdowns
  const states = Array.from(new Set(INSTITUTIONS.map(i => i.state).filter(Boolean))).sort();
  const sf = document.getElementById('stateFilter');
  const pf = document.getElementById('predState');
  states.forEach(st => {
    sf.insertAdjacentHTML('beforeend', `<option value="${esc(st)}">${esc(st)}</option>`);
    pf.insertAdjacentHTML('beforeend', `<option value="${esc(st)}">${esc(st)}</option>`);
  });

  state.search = (params.get('q') || params.get('search') || params.get('city') || '').slice(0,150);
  const field = params.get('field') || params.get('stream');
  state.stream = STREAMS.find(x=>x.toLowerCase()===field?.toLowerCase()) || 'All Streams';
  if (field && state.stream==='All Streams' && !state.search) state.search=field;
  const kind = params.get('kind') || params.get('type');
  if (['College','University','Institute'].includes(kind)) state.kind=kind;
  $('institution-kind').value=state.kind;
  if(states.includes(params.get('state'))) state.stateName=sf.value=params.get('state');
  const choose=(param,values,current)=>values.includes(params.get(param))?params.get(param):current;
  state.ownership=choose('ownership',['Government','Private'],'all');
  state.exam=$('examFilter').value=choose('exam',Array.from($('examFilter').options,o=>o.value),'all');
  state.feeBand=choose('fee',INSTITUTIONS.map(i=>i.v3.feeBand),'all');
  state.schoolStream=choose('subjects',['arts','commerce','pcm','pcb'],'all');
  state.sort=$('sortSelect').value=choose('sort',Array.from($('sortSelect').options,o=>o.value),'nirf');
  state.nirfTop10=$('nirfTop10Toggle').checked=params.get('top')==='1';
  state.waiverOnly=$('waiverToggle').checked=params.get('waiver')==='1';
  state.reviewedFeesOnly=$('reviewedFeeToggle').checked=params.get('reviewedFees')==='1';
  state.page=Math.max(1,parseInt(params.get('page'),10)||1);
  const fragment = location.hash.slice(1), shares = new URLSearchParams(fragment);
  const slug = location.hash.startsWith('#/universities/') ? fragment.split('/')[2] :
    params.get('id') || params.get('slug') || params.get('profile') || params.get('read')?.split('/')[1];
  if (slug && BY_ID.has(resolve(slug))) {
    queueMicrotask(()=>openProfile(resolve(slug)));
  } else if (slug) {
    const name=Object.hasOwn(aliases.search,slug)?aliases.search[slug]:state.search || slug.replaceAll('-', ' ');
    state.search=String(name).split(',')[0].slice(0,150);
    showToast('This older profile is unavailable. Showing a search for its name.');
  } else if (shares.has('shortlist') || params.get('saved')==='1') {
    const incoming=valid((shares.get('shortlist')||'').split(','));
    state.shortlist=valid([...state.shortlist,...incoming]);
    if (incoming.length) safeStorageSet('scholyn_v3_shortlist',state.shortlist);
    queueMicrotask(openShortlist);
  } else if (shares.has('compare')) {
    state.compare=valid(shares.get('compare').split(',')).slice(0,3);
    safeStorageSet('scholyn_v3_compare',state.compare);
    queueMicrotask(openCompare);
  }
  $('searchInput').value=state.search;
  $('clearSearchBtn').classList.toggle('hidden',!state.search);
  updateBadges();
}

function switchView(viewName) {
  state.view = viewName;
  window.scrollTo(0,0);
  $('compareDock').classList.toggle('hidden',!state.compare.length || viewName !== 'directory');
  document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
  const target = document.getElementById('view-' + viewName);
  if (target) target.classList.remove('hidden');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('nav-active', active);
    btn.classList.toggle('text-slate-600', !active);
  });

  if (viewName === 'predictor') runPredictor();
  if (viewName === 'roi') updateRoiCalc();
  if (viewName === 'deadlines') renderDeadlines();
  lucide.createIcons();
}

function getFiltered() {
  const q = state.search.trim().toLowerCase();
  let list = INSTITUTIONS.filter(inst => {
    if (state.kind !== 'all' && inst.kind !== state.kind) return false;
    if (state.stream !== 'All Streams' && !(inst.streams || []).includes(state.stream)) return false;
    if (state.schoolStream !== 'all') {
      const sMap = {
        pcm: ['Engineering', 'Architecture', 'Science', 'Design'],
        pcb: ['Medicine & Health', 'Pharmacy', 'Agriculture', 'Science'],
        commerce: ['Commerce', 'Management', 'Law'],
        arts: ['Arts & Humanities', 'Law', 'Design', 'Management']
      };
      const allowed = sMap[state.schoolStream] || [];
      if (!(inst.streams || []).some(s => allowed.includes(s))) return false;
    }
    if (state.ownership !== 'all' && inst.ownership !== state.ownership) return false;
    if (state.stateName !== 'all' && inst.state !== state.stateName) return false;
    if (state.feeBand !== 'all' && (inst.v3?.feeBand || 'check-portal') !== state.feeBand) return false;
    if (state.reviewedFeesOnly && !hasReviewedProgrammeFee(inst)) return false;
    if (state.exam !== 'all' && !(inst.v3?.normalizedExams || []).includes(state.exam)) return false;
    if (state.nirfTop10 && !(inst.rankings?.nirfPrimaryRank && inst.rankings.nirfPrimaryRank <= 10)) return false;
    if (state.waiverOnly && !inst.v3?.waiverEligible) return false;
    if (q) {
      const hay = [
        inst.name, inst.shortName, inst.city, inst.state, inst.category, ...inst.programmes,
        inst.cardSummary?.flagshipCourse, inst.cardSummary?.primaryExam,
        ...(inst.streams || []), ...(inst.v3?.normalizedExams || [])
      ].join(' ').toLowerCase();
      const clean = x=>x.replace(/[.\s-]+/g,'');
      if (!q.split(/\s+/).every(term=>clean(hay).includes(clean(term)))) return false;
    }
    return true;
  });

  if (state.sort === 'nirf') {
    list.sort((a, b) => (a.rankings?.nirfPrimaryRank || 9999) - (b.rankings?.nirfPrimaryRank || 9999) || a.name.localeCompare(b.name));
  } else if (state.sort === 'salary') {
    list.sort((a, b) => (b.cardSummary?.medianSalaryLpa || 0) - (a.cardSummary?.medianSalaryLpa || 0) || a.name.localeCompare(b.name));
  } else if (state.sort === 'fee-asc') {
    list.sort((a, b) => (a.v3?.parsedFeeLakhs ?? 9999) - (b.v3?.parsedFeeLakhs ?? 9999));
  } else {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }
  return list;
}

function renderStreamPills() {
  const wrap = document.getElementById('streamPills');
  const counts = {};
  INSTITUTIONS.forEach(inst => (inst.streams || []).forEach(s => { counts[s] = (counts[s] || 0) + 1; }));
  wrap.innerHTML = STREAMS.map(st => {
    const active = state.stream === st;
    const cnt = st === 'All Streams' ? INSTITUTIONS.length : (counts[st] || 0);
    return `<button type="button" data-stream="${esc(st)}" class="stream-pill px-3 py-1.5 rounded-full text-xs font-semibold transition ${active ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${esc(st)} <span class="${active ? 'text-brand-100' : 'text-slate-600'} font-medium">(${cnt})</span></button>`;
  }).join('');
}

function saveFilters(){
  if(state.activeProfileId)return;
  const query=new URLSearchParams();
  for(const [key,value] of Object.entries({q:state.search,field:state.stream,kind:state.kind,state:state.stateName,ownership:state.ownership,exam:state.exam,fee:state.feeBand,subjects:state.schoolStream})){
    if(value && value!=='all' && value!=='All Streams')query.set(key,value);
  }
  if(state.waiverOnly)query.set('waiver','1');
  if(state.reviewedFeesOnly)query.set('reviewedFees','1');
  if(state.nirfTop10)query.set('top','1');
  if(state.sort!=='nirf')query.set('sort',state.sort);
  if(state.page>1)query.set('page',state.page);
  history.replaceState(null,'',root.pathname+(query.size?'?'+query:''));
}

function hasAdmissionsLink(inst) {
  return inst.admissionsUrl && inst.admissionsUrl !== inst.officialWebsite;
}

function renderDirectory() {
  const filtered = getFiltered();
  const totalPages = Math.max(1, Math.ceil(filtered.length / state.perPage));
  if (state.page > totalPages) state.page = 1;
  saveFilters();
  const start = (state.page - 1) * state.perPage;
  const pageItems = filtered.slice(start, start + state.perPage);

  document.getElementById('resultSummary').textContent = filtered.length
    ? `Showing ${start + 1}–${Math.min(start + state.perPage, filtered.length)} of ${filtered.length} institutions`
    : 'No institutions match your filters.';
  const mobCnt = document.getElementById('mobileResultCount');
  if (mobCnt) mobCnt.textContent = `${filtered.length} institutions`;

  const chips = [];
  if (state.kind!=='all') chips.push(['kind',state.kind]);
  if (state.stream !== 'All Streams') chips.push(['stream', state.stream]);
  if (state.schoolStream !== 'all') chips.push(['sstream', 'Class 11–12: ' + state.schoolStream.toUpperCase()]);
  if (state.ownership !== 'all') chips.push(['ownership', state.ownership]);
  if (state.stateName !== 'all') chips.push(['state', state.stateName]);
  if (state.exam !== 'all') chips.push(['exam', state.exam]);
  if (state.feeBand !== 'all') chips.push(['fee', state.feeBand]);
  if (state.nirfTop10) chips.push(['nirf', 'NIRF Top 10']);
  if (state.waiverOnly) chips.push(['waiver', 'Waiver to check']);
  if (state.reviewedFeesOnly) chips.push(['reviewedFees', 'Reviewed programme fee']);
  const chipsWrap = document.getElementById('activeFilterChips');
  if (chipsWrap) {
    chipsWrap.innerHTML = chips.map(([k, lbl]) => `<button type="button" data-clear-chip="${k}" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-800 text-[11px] font-semibold hover:bg-brand-100">${esc(lbl)} &times;</button>`).join('');
    chipsWrap.querySelectorAll('[data-clear-chip]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.clearChip;
      if (k === 'stream') { state.stream = 'All Streams'; renderStreamPills(); }
      if(k==='kind') state.kind=$('institution-kind').value='all';
      if (k === 'sstream') { state.schoolStream = 'all'; if (window.__syncFilterPills) window.__syncFilterPills(); }
      if (k === 'ownership') { state.ownership = 'all'; if (window.__syncFilterPills) window.__syncFilterPills(); }
      if (k === 'state') { state.stateName = 'all'; document.getElementById('stateFilter').value = 'all'; }
      if (k === 'exam') { state.exam = 'all'; document.getElementById('examFilter').value = 'all'; }
      if (k === 'fee') { state.feeBand = 'all'; if (window.__syncFilterPills) window.__syncFilterPills(); }
      if (k === 'nirf') { state.nirfTop10 = false; document.getElementById('nirfTop10Toggle').checked = false; }
      if (k === 'waiver') { state.waiverOnly = false; document.getElementById('waiverToggle').checked = false; }
      if (k === 'reviewedFees') { state.reviewedFeesOnly = false; $('reviewedFeeToggle').checked = false; }
      state.page = 1;
      renderDirectory();
    }));
  }

  const grid = document.getElementById('cardsGrid');
  if (!pageItems.length) {
    grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl border border-slate-200 p-10 text-center">
      <p class="text-slate-700 font-semibold">No matching colleges found.</p>
      <button type="button" id="emptyResetBtn" class="mt-3 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Reset Filters</button>
    </div>`;
    document.getElementById('emptyResetBtn')?.addEventListener('click', resetFilters);
    document.getElementById('paginationBar').innerHTML = '';
    return;
  }

  grid.innerHTML = pageItems.map(inst => {
    const isShort = state.shortlist.includes(inst.id);
    const isComp = state.compare.includes(inst.id);
    const isGov = inst.ownership === 'Government';
    const nirf = inst.rankings?.nirfPrimaryLabel && !inst.rankings.nirfPrimaryLabel.toLowerCase().includes('unranked')
      ? `<span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">${esc(inst.rankings.nirfPrimaryLabel)}</span>` : '';
    const waiver = inst.v3?.waiverEligible
      ? `<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-[11px] font-semibold">Waiver to check</span>` : '';

    const ownLabel = isGov ? 'GOVERNMENT' : 'PRIVATE';
    const ownBadgeCls = isGov ? 'bg-indigo-600 text-white' : 'bg-purple-700 text-white';
    const topBarCls = isGov ? 'border-t-4 border-t-indigo-600' : 'border-t-4 border-t-purple-600';
    return `<article data-kind="${esc(inst.kind)}" class="bg-white rounded-2xl border border-slate-200 ${topBarCls} p-4 flex flex-col justify-between shadow-sm hover:shadow-md transition">
      <div>
        <div class="flex flex-wrap items-center gap-1.5 mb-2.5">
          <span class="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide ${ownBadgeCls}">${ownLabel}</span>
          ${nirf}
          ${waiver}
        </div>
        <h3 class="text-base font-bold text-slate-900 leading-snug cursor-pointer hover:text-brand-600" data-open-profile="${esc(inst.id)}">${esc(inst.name)}</h3>
        <p class="text-xs text-slate-600 mt-1 flex items-center gap-1"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i> ${esc(fmtLoc(inst.city, inst.state))}</p>

        <div class="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100 text-xs">
          <div>
            <div class="text-slate-600 text-[11px]">Programme fee</div>
            ${renderUniversityFee(inst)}
          </div>
          <div>
            <div class="text-slate-400 text-[11px]">Median Salary</div>
            <div class="font-semibold text-slate-800 truncate" title="${esc(inst.cardSummary?.medianSalaryLabel)}">${esc(inst.cardSummary?.medianSalaryLabel || 'See Profile')}</div>
          </div>
          <div class="col-span-2">
            <div class="text-slate-400 text-[11px]">Primary Entrance</div>
            <div class="font-medium text-slate-700 truncate">${esc(inst.cardSummary?.primaryExam || 'Merit / Official Portal')}</div>
          </div>
        </div>
      </div>

      <div class="mt-4 pt-3 border-t border-slate-100 space-y-2">
        <div class="flex items-center justify-between gap-2 text-xs">
          <a href="${esc(inst.officialWebsite)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">Official Site <i data-lucide="external-link" class="w-3 h-3"></i></a>
          ${hasAdmissionsLink(inst) ? `<a href="${esc(inst.admissionsUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-brand-700 hover:underline">Admissions Portal <i data-lucide="arrow-up-right" class="w-3 h-3"></i></a>` : ''}
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" data-open-profile="${esc(inst.id)}" class="flex-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-brand-600 text-white text-xs font-semibold transition">View profile</button>
          <button type="button" data-toggle-shortlist="${esc(inst.id)}" class="px-2.5 py-2 rounded-xl border text-xs font-semibold transition ${isShort ? 'bg-brand-50 border-brand-600 text-brand-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}" title="Shortlist">${isShort ? 'Saved' : 'Save'}</button>
          <button type="button" data-toggle-compare="${esc(inst.id)}" class="px-2.5 py-2 rounded-xl border text-xs font-semibold transition ${isComp ? 'bg-teal-50 border-teal-600 text-teal-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}" title="Compare">${isComp ? 'Added' : 'Compare'}</button>
        </div>
      </div>
    </article>`;
  }).join('');

  // Pagination controls
  const pg = document.getElementById('paginationBar');
  if (totalPages <= 1) {
    pg.innerHTML = '';
  } else {
    pg.innerHTML = `
      <button type="button" id="prevPageBtn" ${state.page === 1 ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40">Prev</button>
      <span class="text-xs font-semibold text-slate-600 px-2">Page ${state.page} of ${totalPages}</span>
      <button type="button" id="nextPageBtn" ${state.page === totalPages ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold disabled:opacity-40">Next</button>
    `;
    document.getElementById('prevPageBtn')?.addEventListener('click', () => { state.page--; renderDirectory(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.getElementById('nextPageBtn')?.addEventListener('click', () => { state.page++; renderDirectory(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
  updateBadges();
  lucide.createIcons();
}

function updateBadges() {
  $('openShortlistBtn').setAttribute('aria-label','Shortlist '+state.shortlist.length);
  $('openCompareBtn').setAttribute('aria-label','Compare '+state.compare.length+'/3');
  document.getElementById('shortlistBadge').textContent = state.shortlist.length;
  document.getElementById('compareBadge').textContent = `${state.compare.length}/3`;
  renderCompareDock();
}

function renderCompareDock() {
  const dock = document.getElementById('compareDock');
  const chips = document.getElementById('compareDockChips');
  const btn = document.getElementById('dockCompareNowBtn');
  if (!dock || !chips) return;
  if (!state.compare.length || state.view!=='directory') {
    dock.classList.add('hidden');
    return;
  }
  dock.classList.remove('hidden');
  chips.innerHTML = state.compare.map(id => {
    const i = BY_ID.get(id);
    if (!i) return '';
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-white">
      <span class="max-w-[150px] truncate">${esc(i.shortName || i.name)}</span>
      <button type="button" data-toggle-compare="${esc(id)}" class="text-slate-400 hover:text-rose-400 font-bold">&times;</button>
    </span>`;
  }).join('');
  if (btn) btn.textContent = `Compare Now (${state.compare.length}/3)`;
}

function toggleShortlist(id) {
  if (state.shortlist.includes(id)) {
    state.shortlist = state.shortlist.filter(x => x !== id);
    showToast('Removed from Shortlist');
  } else {
    state.shortlist.push(id);
    showToast('Added to Shortlist');
  }
  safeStorageSet('scholyn_v3_shortlist', state.shortlist);
  updateBadges();
  if (state.view === 'directory') renderDirectory();
  if (state.view === 'predictor') runPredictor();
  if (state.view === 'deadlines') renderDeadlines();
}

function toggleCompare(id) {
  if (state.compare.includes(id)) {
    state.compare = state.compare.filter(x => x !== id);
    showToast('Removed from Compare');
  } else {
    if (state.compare.length >= 3) {
      showToast('Compare holds up to 3 colleges. Clear one first.');
      return;
    }
    state.compare.push(id);
    showToast('Added to Compare');
  }
  safeStorageSet('scholyn_v3_compare', state.compare);
  updateBadges();
  if (state.view === 'directory') renderDirectory();
}

function resetFilters() {
  state.kind=$('institution-kind').value='all';
  state.search = '';
  state.stream = 'All Streams';
  state.ownership = 'all';
  state.stateName = 'all';
  state.feeBand = 'all';
  state.exam = 'all';
  state.nirfTop10 = false;
  state.waiverOnly = false;
  state.reviewedFeesOnly = false;
  state.sort = 'nirf';
  state.page = 1;
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearchBtn')?.classList.add('hidden');
  state.schoolStream = 'all';
  document.getElementById('stateFilter').value = 'all';
  if (window.__syncFilterPills) window.__syncFilterPills();
  document.getElementById('examFilter').value = 'all';
  document.getElementById('sortSelect').value = 'nirf';
  document.getElementById('nirfTop10Toggle').checked = false;
  document.getElementById('waiverToggle').checked = false;
  $('reviewedFeeToggle').checked = false;
  renderStreamPills();
  renderDirectory();
}

/* ==================== PHASE 1 #1: ZERO-LOGIN RANK PREDICTOR ==================== */
function runPredictor() {
  const exam = document.getElementById('predExam').value;
  const scoreVal = parseFloat(document.getElementById('predScore').value);
  const cat = document.getElementById('predCategory').value;
  const stFilter = document.getElementById('predState').value;

  const metric=$('predMetric');
  if(metric.dataset.exam!==exam) {
    const formats=new Set(INSTITUTIONS.flatMap(i=>i.v3.numericCutoffs.filter(c=>c.exam===exam).flatMap(c=>Object.values(c.categories).map(cell=>cell.type))));
    metric.replaceChildren();
    for(const key of ['rank','percentile','score']) {
      if (!formats.has(key) || (exam==='CAT' && key!=='percentile')) continue;
      if (key==='score' && exam==='CUET-UG') {
        // Do not compare a single paper with a multi-paper total.
        for(const maximum of [1000,250]) metric.add(new Option('Score out of '+maximum,'score-'+maximum));
      } else metric.add(new Option(key==='rank'?'Rank':key==='score'?'Score':'Percentile',key));
    }
    metric.dataset.exam=exam;
  }
  const [unit,maximum]=metric.value.split('-');
  $('predScoreLabel').textContent=unit==='percentile'?'Your percentile (0–100)':unit==='score'?'Your score'+(maximum?' (out of '+maximum+')':''):'Your rank';
  if(!Number.isFinite(scoreVal)||scoreVal<=0||scoreVal>Number(maximum)||(unit==='percentile' && scoreVal>100)||(unit==='rank'&&!Number.isInteger(scoreVal))){
    $('predictorStats').replaceChildren();
    $('predictorResults').textContent='Enter a valid '+unit+(maximum?' out of '+maximum:'')+'.';
    return;
  }

  const matches = [];
  INSTITUTIONS.forEach(inst => {
    if (stFilter !== 'all' && inst.state !== stFilter) return;
    const cuts = inst.v3?.numericCutoffs || [];
    // Compare only like units. Keep one best matching programme per campus.
    const options=[];
    cuts.forEach(c => {
      if (c.exam !== exam) return;
      if (maximum && !c.program?.includes('out of '+maximum)) return;
      const cell = c.categories[cat];
      if (!cell || cell.type!==unit || !(cell.value>0) || (unit==='percentile' && cell.value>100)) return;

      let band = null;
      if (cell.type === 'percentile') {
        const diff = scoreVal - cell.value;
        if (diff >= 2.0) band = 'Safe';
        else if (diff >= -1.5) band = 'Target';
        else if (diff >= -5.0) band = 'Reach';
      } else {
        const ratio = unit==='score' ? cell.value/scoreVal : scoreVal/cell.value;
        if (ratio <= 0.85) band = 'Safe';
        else if (ratio <= 1.15) band = 'Target';
        else if (ratio <= 1.45) band = 'Reach';
      }
      if (band) {
        options.push({inst,cutoff:c,cell,band});
      }
    });
    options.sort((a,b)=>['Safe','Target','Reach'].indexOf(a.band)-['Safe','Target','Reach'].indexOf(b.band));
    if(options.length) matches.push(options[0]);
  });

  const order = { Safe: 1, Target: 2, Reach: 3 };
  matches.sort((a, b) => order[a.band] - order[b.band] || (a.inst.rankings?.nirfPrimaryRank || 999) - (b.inst.rankings?.nirfPrimaryRank || 999));

  const safeC = matches.filter(m => m.band === 'Safe').length;
  const targetC = matches.filter(m => m.band === 'Target').length;
  const reachC = matches.filter(m => m.band === 'Reach').length;

  document.getElementById('predictorStats').innerHTML = `
    <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-center">
      <div class="text-2xl font-extrabold text-emerald-800">${safeC}</div>
      <div class="text-xs font-semibold text-emerald-700">Above reference</div>
    </div>
    <div class="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-center">
      <div class="text-2xl font-extrabold text-amber-800">${targetC}</div>
      <div class="text-xs font-semibold text-amber-700">Target Matches</div>
    </div>
    <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 text-center">
      <div class="text-2xl font-extrabold text-brand-800">${reachC}</div>
      <div class="text-xs font-semibold text-brand-700">Reach Matches</div>
    </div>
  `;

  const container = document.getElementById('predictorResults');
  if (!matches.length) {
    container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-6 text-center">
      <p class="text-sm font-semibold text-slate-800">No direct numeric cutoff matches in this band for ${esc(exam)} (${esc(scoreVal)}).</p>
      <p class="text-xs text-slate-500 mt-1">Try adjusting your rank/percentile, selecting "All India", or checking CUET/State CET colleges in the main Directory.</p>
    </div>`;
    return;
  }

  container.innerHTML = matches.map(m => {
    const badgeCls = m.band === 'Safe' ? 'bg-emerald-100 text-emerald-800' : (m.band === 'Target' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-brand-800');
    const isShort = state.shortlist.includes(m.inst.id);
    const cutLabel = m.cell.type === 'percentile' ? `${m.cell.value}%ile` : `${m.cell.type==='score'?'Score':'Rank'} ${m.cell.value.toLocaleString('en-IN')}`;
    return `<div class="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
      <div class="min-w-[220px] flex-1">
        <div class="flex items-center gap-2 mb-1">
          <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}">${m.band==='Safe'?'Above reference':m.band}</span>
          <span class="text-xs font-medium text-slate-500">${esc(m.cutoff.cycle)} · ${esc(m.cutoff.program)}</span>
        </div>
        <div class="text-sm sm:text-base font-bold text-slate-900 cursor-pointer hover:text-brand-600" data-open-profile="${esc(m.inst.id)}">${esc(m.inst.name)}</div>
        <div class="text-xs text-slate-600 mt-0.5">${esc(fmtLoc(m.inst.city, m.inst.state))} · Reference Closing Cutoff: <strong>${esc(cutLabel)}</strong> · Fee: <strong>${esc(universityFeeText(m.inst))}</strong></div>
      </div>
      <div class="flex items-center gap-2">
        <a href="${esc(m.inst.admissionsUrl || m.inst.officialWebsite)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-brand-700 hover:bg-slate-50">Official Portal</a>
        <button type="button" data-open-profile="${esc(m.inst.id)}" class="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold">Profile</button>
        <button type="button" data-toggle-shortlist="${esc(m.inst.id)}" class="px-3 py-1.5 rounded-lg border text-xs font-semibold ${isShort ? 'bg-brand-50 border-brand-600 text-brand-800' : 'border-slate-200 text-slate-700'}">${isShort ? 'Saved' : 'Shortlist'}</button>
      </div>
    </div>`;
  }).join('');
}

/* ==================== PHASE 1 #2: NET FEE, WAIVER & ROI CALCULATOR ==================== */
function populateRoiSelect(filterText = '') {
  const sel = document.getElementById('roiCollegeSelect');
  const prev = sel.value;
  const q = filterText.trim().toLowerCase();
  const list = INSTITUTIONS.filter(i => !q || i.name.toLowerCase().includes(q) || (i.shortName || '').toLowerCase().includes(q) || (i.city || '').toLowerCase().includes(q)).slice(0, 120);
  sel.innerHTML = list.map(i => `<option value="${esc(i.id)}">${esc(i.shortName || i.name)} (${esc(i.state)})</option>`).join('');
  if (prev && list.some(i => i.id === prev)) sel.value = prev;
  else if (list.length) loadInstitutionIntoRoi(list[0].id);
  else { $('roiOutputPanel').textContent='No matching institution. Try another name.'; $('roiReference').textContent=''; }
}

function loadInstitutionIntoRoi(id) {
  const inst = BY_ID.get(id);
  if (!inst) return;
  const sel = document.getElementById('roiCollegeSelect');
  if (!Array.from(sel.options).some(o => o.value === id)) {
    sel.insertAdjacentHTML('afterbegin', `<option value="${esc(inst.id)}">${esc(inst.shortName || inst.name)} (${esc(inst.state)})</option>`);
  }
  sel.value = id;
  $('roiTuition').value = inst.v3.parsedFeeLakhs ?? '';
  $('roiHostel').value = 0;
  $('roiSalary').value = inst.cardSummary.medianSalaryLpa ?? '';
  $('modelWaiver').checked=false;
  $('roiReference').textContent='Directory estimates, not a verified fee quote. Confirm official fees and enter totals for the entire course.';
  updateRoiCalc();
}

function updateRoiCalc() {
  const id = document.getElementById('roiCollegeSelect').value;
  const inst = BY_ID.get(id);
  const income = document.getElementById('roiIncome').value;
  const cat = document.getElementById('roiCat').value;
  const [tuition,hostel,salary,loanPct,rate,yrs] = ['roiTuition','roiHostel','roiSalary','roiLoanPct','roiRate','roiYears'].map(id=>$(id).valueAsNumber);
  $('roiLoanPctLabel').textContent = loanPct+'%';
  if(!inst || ![tuition,hostel,salary,loanPct,rate,yrs].every(Number.isFinite) || tuition<0 || hostel<0 ||
    tuition+hostel<=0 || salary<=0 || !Number.isInteger(yrs) || yrs<1 || yrs>15 || rate<0 || rate>30) {
    $('roiOutputPanel').textContent='Select a college and enter the full cost and expected annual salary. Use a term of 1–15 years and interest of 0–30%.';
    return;
  }
  let waiverPct=0;
  let waiverNote='Planning estimate using your inputs. Fees and earnings can vary by course and year.';
  if($('modelWaiver').checked){
    if(!inst.v3.waiverEligible) waiverNote='No waiver estimate available here. Check with the institution.';
    else {
      waiverPct=(cat==='scst'||income==='below1') ? 100 : income==='1to5' ? 200/3 : 0;
      waiverNote='Illustrative tuition reduction of '+waiverPct.toFixed(1)+'%. Confirm eligibility and the amount before relying on it.';
    }
  }

  const waiverSavings = tuition * (waiverPct / 100);
  const netTuition = Math.max(0, tuition - waiverSavings);
  const netTotal = netTuition + hostel;
  const loanPrincipal = netTotal * (loanPct / 100);
  const r = rate / 12 / 100;
  const n = yrs * 12;
  const emiLakhs = rate===0 ? loanPrincipal/n : loanPrincipal > 0 ? (loanPrincipal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : 0;
  const emiRs = Math.round(emiLakhs * 100000);
  const totalRepayment = emiLakhs * n;
  const totalInterest = Math.max(0, totalRepayment - loanPrincipal);
  const paybackYrs = netTotal / salary;
  const monthlySalaryRs = (salary * 100000) / 12;
  const emiSharePct = monthlySalaryRs > 0 ? (emiRs / monthlySalaryRs) * 100 : 0;

  let verdict = 'Lower cost ratio';
  let vCls = 'bg-emerald-50 border-emerald-200 text-emerald-900';
  if (paybackYrs > 2.0 || emiSharePct > 35) {
    verdict = 'Higher cost ratio';
    vCls = 'bg-rose-50 border-rose-200 text-rose-900';
  } else if (paybackYrs > 1.0 || emiSharePct > 20) {
    verdict = 'Moderate cost ratio';
    vCls = 'bg-amber-50 border-amber-200 text-amber-900';
  }

  document.getElementById('roiOutputPanel').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
      <div>
        <div class="text-xs font-semibold text-slate-500">Selected Institution</div>
        <h3 class="text-lg font-extrabold text-slate-900">${esc(inst?.name || 'Custom Calculation')}</h3>
      </div>
      <span class="px-3 py-1 rounded-full border text-xs font-bold ${vCls}">${verdict}</span>
    </div>

    <div class="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">${esc(waiverNote)}</div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
      <div class="p-3.5 rounded-xl border border-slate-200">
        <div class="text-[11px] text-slate-500">Waiver Saved</div>
        <div class="text-lg font-extrabold text-emerald-700">₹${waiverSavings.toFixed(2)}L</div>
      </div>
      <div class="p-3.5 rounded-xl border border-slate-200">
        <div class="text-[11px] text-slate-500">Net Total Cost</div>
        <div class="text-lg font-extrabold text-slate-900">₹${netTotal.toFixed(2)}L</div>
      </div>
      <div class="p-3.5 rounded-xl border border-slate-200">
        <div class="text-[11px] text-slate-500">Monthly Loan EMI</div>
        <div class="text-lg font-extrabold text-brand-700">₹${emiRs.toLocaleString('en-IN')}</div>
      </div>
      <div class="p-3.5 rounded-xl border border-slate-200">
        <div class="text-[11px] text-slate-500">Cost / annual gross salary</div>
        <div class="text-lg font-extrabold text-slate-900">${paybackYrs.toFixed(2)} yrs</div>
      </div>
    </div>

    <div class="mt-5 space-y-2 text-xs text-slate-600">
      <div class="flex justify-between py-1.5 border-b border-slate-100"><span>Loan Principal (${loanPct}% of Net Cost)</span><strong class="text-slate-900">₹${loanPrincipal.toFixed(2)} Lakhs</strong></div>
      <div class="flex justify-between py-1.5 border-b border-slate-100"><span>Total Interest over ${yrs} Years (@ ${rate}%)</span><strong class="text-slate-900">₹${totalInterest.toFixed(2)} Lakhs</strong></div>
      <div class="flex justify-between py-1.5 border-b border-slate-100"><span>EMI as % of Gross Monthly Salary</span><strong class="text-slate-900">${emiSharePct.toFixed(1)}%</strong></div>
    </div>
  `;
}

/* ==================== PHASE 1 #3: DEADLINES TRACKER ==================== */
function renderDeadlines() {
  const container = document.getElementById('deadlinesContent');
  document.getElementById('dlTabShortlist').className = state.deadlineTab === 'shortlist'
    ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white'
    : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600';
  document.getElementById('dlTabNational').className = state.deadlineTab === 'national'
    ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-600 text-white'
    : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600';

  if (state.deadlineTab === 'national') {
    container.innerHTML = NATIONAL_EXAMS_CALENDAR.map(item => `
      <div class="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-sm sm:text-base font-bold text-slate-900">${esc(item.exam)}</h3>
          <div class="text-xs text-slate-600 mt-1">Registration: <strong>${esc(item.reg)}</strong> · Exam: <strong>${esc(item.examWindow)}</strong> · Counselling: <strong>${esc(item.counselling)}</strong></div>
        </div>
        <a href="${esc(item.portal)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-brand-50 text-brand-800 text-xs font-semibold hover:bg-brand-100">Official Exam Site</a>
      </div>
    `).join('');
    return;
  }

  if (!state.shortlist.length) {
    container.innerHTML = `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center">
      <p class="text-sm font-semibold text-slate-800">No colleges shortlisted yet.</p>
      <p class="text-xs text-slate-500 mt-1">Save colleges from the Directory or Rank Predictor to track their exact admission windows here, or switch to the National Exam Calendar tab.</p>
      <button type="button" id="goDirFromDl" class="mt-4 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Browse Directory</button>
    </div>`;
    document.getElementById('goDirFromDl')?.addEventListener('click', () => switchView('directory'));
    return;
  }

  container.innerHTML = state.shortlist.map(id => {
    const inst = BY_ID.get(id);
    if (!inst) return '';
    const dates = inst.admissions?.importantDates || [];
    return `<div class="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div>
          <h3 class="text-sm sm:text-base font-bold text-slate-900 cursor-pointer hover:text-brand-600" data-open-profile="${esc(inst.id)}">${esc(inst.name)}</h3>
          <p class="text-xs text-slate-500">${esc(fmtLoc(inst.city, inst.state))} · Primary Exam: ${esc(inst.cardSummary?.primaryExam || 'Check portal')}</p>
        </div>
        <a href="${esc(inst.admissionsUrl || inst.officialWebsite)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-brand-50 text-brand-800 text-xs font-semibold">${hasAdmissionsLink(inst) ? 'Admissions portal' : 'Official website'}</a>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
        ${dates.map(d => `<div class="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
          <div class="text-[11px] font-semibold text-slate-500">${esc(d.event)}</div>
          <div class="text-xs font-bold text-slate-900 mt-0.5">${esc(d.window)}</div>
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
}

/* ==================== 6-TAB INSTITUTION PROFILE MODAL ==================== */
let requestId=0;
async function openProfile(id, tab = 'overview') {
  const row=BY_ID.get(id);
  if(!row)return;
  const request=++requestId;
  let inst;
  try { inst=await getProfile(row); }
  catch {
    if (request===requestId) showToast('Profile unavailable. Check your connection and try again.');
    return;
  }
  if(request!==requestId)return;
  state.profile=inst;
  $('profileModal').scrollTop=0;
  $('profileBody').scrollTop=0;
  if (!inst) return;
  state.activeProfileId = id;
  state.activeProfileTab = tab;
  try { history.replaceState(null, '', '#/universities/' + id); } catch (e) {}

  const isShort = state.shortlist.includes(id);
  document.getElementById('profileHeader').innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div>
        <div class="flex flex-wrap items-center gap-1.5 mb-1.5">
          <span class="px-2 py-0.5 rounded-md bg-brand-100 text-brand-800 text-xs font-semibold">${esc(inst.ownership)}</span>
          <span class="px-2 py-0.5 rounded-md bg-slate-200 text-slate-800 text-xs font-semibold">${esc(inst.category)}</span>
          ${inst.rankings?.nirfPrimaryLabel ? `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-semibold">${esc(inst.rankings.nirfPrimaryLabel)}</span>` : ''}
        </div>
        <h2 class="text-xl sm:text-2xl font-extrabold text-slate-900">${esc(inst.name)}</h2>
        <p class="text-xs sm:text-sm text-slate-600 mt-1">${esc(fmtLoc(inst.city, inst.state))}${inst.established?' · Est. '+esc(inst.established):''}</p>
      </div>
      <button type="button" id="closeProfileBtn" aria-label="Close profile" class="p-2 rounded-lg hover:bg-slate-200 text-slate-600"><i data-lucide="x" class="w-5 h-5"></i></button>
    </div>
    <div class="flex flex-wrap items-center gap-2 mt-4">
      <a href="${esc(inst.officialWebsite)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">Official Website ↗</a>
      ${hasAdmissionsLink(inst) ? `<a href="${esc(inst.admissionsUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold">Admissions / Prospectus Portal ↗</a>` : ''}
      <button type="button" id="profileRoiBtn" class="px-3.5 py-2 rounded-xl border border-teal-300 bg-teal-50 text-teal-900 text-xs font-semibold">Calculate Net Fee &amp; ROI</button>
      <button type="button" id="profileCopyUrlBtn" class="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold">Copy Direct Link</button>
      <button type="button" id="profileShortlistBtn" class="px-3.5 py-2 rounded-xl border text-xs font-semibold ${isShort ? 'bg-brand-50 border-brand-600 text-brand-800' : 'border-slate-300 bg-white text-slate-700'}">${isShort ? 'Saved in Shortlist' : 'Add to Shortlist'}</button>
    </div>
  `;

  document.getElementById('closeProfileBtn').addEventListener('click', closeProfile);
  document.getElementById('profileRoiBtn').addEventListener('click', () => {
    closeProfile();
    switchView('roi');
    loadInstitutionIntoRoi(id);
  });
  document.getElementById('profileCopyUrlBtn').addEventListener('click', () => {
    copyText(`${root}#/universities/${id}`, 'Profile link copied');
  });
  document.getElementById('profileShortlistBtn').addEventListener('click', () => {
    toggleShortlist(id);
    openProfile(id, state.activeProfileTab);
  });

  renderProfileTabs();
  renderProfileTabBody();
  document.getElementById('profileModal').classList.remove('hidden');

  lucide.createIcons();
}

function closeProfile() {
  document.getElementById('profileModal').classList.add('hidden');
  state.activeProfileId = null;
  history.replaceState(null,'',root.pathname);
  saveFilters();
  requestId++;
}

function renderProfileTabs() {
  const revCount = Array.isArray(state.reviews[state.activeProfileId]) ? state.reviews[state.activeProfileId].length : 0;
  const tabs = [
    ['overview', 'Overview'],
    ['courses', 'Courses & Fees'],
    ['admissions', 'Cutoffs & Seats'],
    ['placements', 'Placements & ROI'],
    ['campus', 'Campus & Transit'],
    ['reviews', `Reviews${revCount ? ' (' + revCount + ')' : ''}`]
  ];
  document.getElementById('profileTabs').innerHTML = tabs.map(([k, lbl]) => `
    <button type="button" data-ptab="${k}" class="px-3 py-3 text-xs sm:text-sm whitespace-nowrap transition ${state.activeProfileTab === k ? 'tab-active' : 'text-slate-600 hover:text-slate-900'}">${lbl}</button>
  `).join('');
  document.querySelectorAll('[data-ptab]').forEach(b => b.addEventListener('click', () => {
    state.activeProfileTab = b.dataset.ptab;
    renderProfileTabs();
    renderProfileTabBody();
    document.querySelector('#profileTabs .tab-active')?.focus({preventScroll:true});
  }));
}

function renderProfileTabBody() {
  const inst = state.profile;
  if (!inst) return;
  const body = document.getElementById('profileBody');
  const tab = state.activeProfileTab;

  if (tab === 'overview') {
    const primaryNirf = (inst.rankings?.nirfPrimaryLabel || '').trim();
    const extraRanks = (inst.rankings?.nirfAll || []).filter(r => r && r.trim().toLowerCase() !== primaryNirf.toLowerCase());
    const dates = (inst.admissions?.importantDates || []).slice(0, 4);
    const highlights = (inst.placements?.highlights || []).slice(0, 3);
    body.innerHTML = `
      <p class="text-sm text-slate-700 leading-relaxed mb-5">${esc(inst.overview)}</p>

      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[11px] font-semibold text-slate-500">Flagship Programme</div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${esc(inst.cardSummary?.flagshipCourse || (inst.courses?.[0]?.programme) || 'UG / PG Programmes')}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[11px] font-semibold text-slate-600 mb-1">Programme fee</div>
          <div class="text-xs">${renderUniversityFee(inst)}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
          <div class="text-[11px] font-semibold text-emerald-700">Median Salary</div>
          <div class="text-xs sm:text-sm font-bold text-emerald-950 mt-0.5">${esc(inst.cardSummary?.medianSalaryLabel || inst.placements?.headlineMedian || 'See Placements Tab')}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[11px] font-semibold text-slate-500">Primary Entrance</div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${esc(inst.cardSummary?.primaryExam || 'Merit / Official Portal')}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[11px] font-semibold text-slate-500">NIRF &amp; NAAC</div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${esc(primaryNirf || 'Official Directory')}${inst.rankings?.naacGrade ? ' · NAAC ' + esc(inst.rankings.naacGrade) : ''}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[11px] font-semibold text-slate-500">Streams Covered</div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${esc((inst.streams || []).join(', '))}</div>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
        <div class="p-4 rounded-xl border border-slate-200 bg-white">
          <div class="text-xs font-bold text-slate-900 mb-2">Key Highlights &amp; Verification</div>
          <ul class="list-disc pl-4 space-y-1 text-xs text-slate-700">
            ${inst.qualityGate?.statutoryApproval ? `<li><strong>Statutory Approval:</strong> ${esc(inst.qualityGate.statutoryApproval)}</li>` : ''}
            ${inst.qualityGate?.qualitySignal ? `<li><strong>Quality Signal:</strong> ${esc(inst.qualityGate.qualitySignal)}</li>` : ''}
            ${inst.rankings?.globalRank ? `<li><strong>Global Ranking:</strong> ${esc(inst.rankings.globalRank)}</li>` : ''}
            ${highlights.map(h => `<li>${esc(h)}</li>`).join('')}
          </ul>
          ${extraRanks.length ? `<div class="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-600"><strong>Other NIRF Rankings:</strong> ${esc(extraRanks.join(' · '))}</div>` : ''}
        </div>

        <div class="p-4 rounded-xl border border-slate-200 bg-white">
          <div class="text-xs font-bold text-slate-900 mb-2">Annual Admission Timeline</div>
          <div class="space-y-2">
            ${dates.map(d => `<div class="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 last:border-0">
              <span class="text-slate-600">${esc(d.event)}</span>
              <span class="font-semibold text-slate-900 text-right">${esc(d.window)}</span>
            </div>`).join('')}
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
        <button type="button" data-jump-tab="courses" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800">Courses &amp; Fees &rarr;</button>
        <button type="button" data-jump-tab="admissions" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800">Cutoffs &amp; Seat Matrix &rarr;</button>
        <button type="button" data-jump-tab="campus" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800">Campus, Scholarships &amp; Transit &rarr;</button>
        <button type="button" data-jump-tab="reviews" class="px-3 py-1.5 rounded-lg bg-brand-50 hover:bg-brand-100 text-xs font-semibold text-brand-800">Review drafts &rarr;</button>
      </div>
    `;
    body.querySelectorAll('[data-jump-tab]').forEach(btn => btn.addEventListener('click', () => {
      state.activeProfileTab = btn.dataset.jumpTab;
      renderProfileTabs();
      renderProfileTabBody();
    }));
  } else if (tab === 'courses') {
    const rows = (inst.courses || []).map(c => `
      <tr class="border-b border-slate-100">
        <td class="py-2.5 pr-3 font-semibold text-slate-900">${esc(c.programme)}</td>
        <td class="py-2.5 pr-3">${esc(c.duration)}</td>
        <td class="py-2.5 pr-3">${esc(c.seatIntake)}</td>
        <td class="py-2.5 pr-3">${esc(c.exam)}</td>
        <td class="py-2.5 pr-3 font-semibold text-brand-800">${(!c.tuitionFee || /not published|check official/i.test(c.tuitionFee)) ? 'Check official site' : esc(c.tuitionFee)}</td>
        <td class="py-2.5">${esc(c.hostelMessFee)}</td>
      </tr>
    `).join('');
    body.innerHTML = `
      ${inst.v3?.waiverEligible ? '<div class="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">Check current income or category concessions with the admissions office before budgeting.</div>' : ''}
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead><tr class="border-b-2 border-slate-200 text-slate-500"><th class="py-2 pr-3">Programme</th><th class="py-2 pr-3">Duration</th><th class="py-2 pr-3">Seats</th><th class="py-2 pr-3">Exam</th><th class="py-2 pr-3">Tuition Fee</th><th class="py-2">Hostel/Mess</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } else if (tab === 'admissions') {
    const sm = inst.v3?.seatMatrix || {};
    const cuts = inst.admissions?.cutoffs || [];
    const numCuts = inst.v3?.numericCutoffs || [];

    // Visual horizontal category bars for first numeric cutoff
    let visualBars = '';
    if (numCuts.length) {
      const first = numCuts[0];
      const entries = Object.entries(first.categories);
      const sameUnit = new Set(entries.map(([,o])=>o.type)).size === 1;
      const maxV = Math.max(...entries.map(([, o]) => o.value), 1);
      visualBars = `<div class="mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs font-bold text-slate-900 mb-2">Category Cutoff Comparison — ${esc(first.exam)} (${esc(first.program)}, ${esc(first.cycle)})</div>
        <div class="space-y-2">
          ${entries.map(([k, o]) => {
            const pct = Math.max(8, Math.round((o.value / maxV) * 100));
            const labelMap = { general: 'General', obcNcl: 'OBC-NCL', ews: 'EWS', sc: 'SC', st: 'ST' };
            return `<div class="flex items-center gap-2 text-xs">
              <span class="w-16 font-semibold text-slate-700">${esc(labelMap[k] || k)}</span>
              <div class="flex-1 bg-slate-200 rounded-full h-2.5 overflow-hidden"><div class="bg-brand-600 h-2.5 rounded-full" style="width:${sameUnit ? pct : 0}%"></div></div>
              <span class="w-24 text-right font-mono font-semibold text-slate-900">${o.type === 'percentile' ? o.value + '%ile' : (o.type==='score'?'Score ':'Rank ') + o.value.toLocaleString('en-IN')}</span>
            </div>`;
          }).join('')}
        </div>
      </div>`;
    }

    body.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
        <div class="p-3.5 rounded-xl bg-brand-50/50 border border-brand-100 text-xs">
          <div class="font-bold text-brand-900 mb-1">Seat Matrix &amp; Quotas</div>
          <div><strong>Counselling:</strong> ${esc(sm.counsellingBody || inst.admissions?.counselling)}</div>
          <div class="mt-1"><strong>Gender Pool:</strong> ${esc(sm.genderQuota)}</div>
          <div class="mt-1"><strong>Domicile Split:</strong> ${esc(sm.domicileSplit)}</div>
          <div class="mt-1"><strong>Reservation:</strong> ${esc(sm.reservation)}</div>
        </div>
        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div class="font-bold text-slate-900 mb-1">Step-by-Step Counselling Playbook</div>
          <ol class="list-decimal pl-4 space-y-1 text-slate-700">
            ${(inst.admissions?.processSteps || ['Check official portal for annual admission notification.']).map(s => `<li>${esc(s)}</li>`).join('')}
          </ol>
        </div>
      </div>
      ${visualBars}
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead><tr class="border-b-2 border-slate-200 text-slate-500"><th class="py-2 pr-2">Exam / Cycle</th><th class="py-2 pr-2">Programme</th><th class="py-2 pr-2">General</th><th class="py-2 pr-2">OBC-NCL</th><th class="py-2 pr-2">EWS</th><th class="py-2 pr-2">SC</th><th class="py-2">ST</th></tr></thead>
          <tbody>
            ${cuts.map(c => `<tr class="border-b border-slate-100">
              <td class="py-2 pr-2 font-semibold">${esc(c.exam)} <span class="text-slate-400">(${esc(c.cycle)})</span></td>
              <td class="py-2 pr-2">${esc(c.program)}</td>
              <td class="py-2 pr-2 font-mono">${esc(c.general)}</td>
              <td class="py-2 pr-2 font-mono">${esc(c.obcNcl)}</td>
              <td class="py-2 pr-2 font-mono">${esc(c.ews)}</td>
              <td class="py-2 pr-2 font-mono">${esc(c.sc)}</td>
              <td class="py-2 font-mono">${esc(c.st)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  } else if (tab === 'placements') {
    const p = inst.placements || {};
    body.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        <div class="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <div class="text-xs text-emerald-700 font-semibold">Headline Median Salary</div>
          <div class="text-lg font-extrabold text-emerald-950 mt-0.5">${esc(p.headlineMedian || 'See official report')}</div>
          <div class="text-[11px] text-emerald-800 mt-1">Source: ${esc(p.sourceLabel || 'NIRF / Official')}</div>
        </div>
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-xs text-slate-500 font-semibold">Placement Rate</div>
          <div class="text-lg font-extrabold text-slate-900 mt-0.5">${esc(p.placementRate || 'Active Placement Cell')}</div>
        </div>
      </div>
      <ul class="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
        ${(p.highlights || []).map(h => `<li>${esc(h)}</li>`).join('')}
      </ul>
    `;
  } else if (tab === 'campus') {
    const conn = inst.v3?.connectivity || {};
    const qg = inst.qualityGate || {};
    const camp = inst.campus || {};
    const facilities = camp.hostelAndFacilities || [];
    body.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
          <div class="text-sm font-bold text-slate-900">Campus Transit &amp; Connectivity</div>
          <div><strong>Nearest Airport Hub:</strong> ${esc(conn.nearestAirportHub)}</div>
          <div><strong>Nearest Rail Hub:</strong> ${esc(conn.nearestRailHub)}</div>
          <div class="text-slate-500">${esc(conn.note)}</div>
        </div>
        <div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1.5">
          <div class="text-sm font-bold text-emerald-950">Recognition and sources</div>
          <div><strong>Official website:</strong> ${qg.officialSiteActive ? 'Listed in source data' : 'Check'}</div>
          <div><strong>Statutory Approval:</strong> ${esc(qg.statutoryApproval)}</div>
          <div><strong>Quality Signal:</strong> ${esc(qg.qualitySignal)}</div>
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div class="p-4 rounded-xl border border-slate-200 bg-white text-xs">
          <div class="text-sm font-bold text-slate-900 mb-1.5">Scholarships &amp; Financial Aid</div>
          <p class="text-slate-700 leading-relaxed">${esc(camp.scholarships || 'Check official website for Central, State, and institutional scholarship schemes.')}</p>
        </div>
        <div class="p-4 rounded-xl border border-slate-200 bg-white text-xs">
          <div class="text-sm font-bold text-slate-900 mb-1.5">Hostels &amp; Campus Facilities</div>
          <ul class="list-disc pl-4 space-y-1 text-slate-700">
            ${facilities.length ? facilities.map(f => `<li>${esc(f)}</li>`).join('') : '<li>Verify latest hostel availability and campus facilities on the official website.</li>'}
          </ul>
        </div>
      </div>
    `;
  } else if (tab === 'reviews') {
    const list = Array.isArray(state.reviews[inst.id]) ? state.reviews[inst.id].filter(r=>Number.isInteger(r?.rating)&&r.rating>=1&&r.rating<=5) : [];
    body.innerHTML = `
      <div class="p-4 rounded-xl bg-brand-50/50 border border-brand-100 mb-5">
        <div class="text-sm font-bold text-slate-900">Student and alumni review draft</div>
        <p class="text-xs text-slate-600 mt-0.5 mb-3">Drafts stay in this browser. Public posting and student verification are disabled in the preview.</p>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
          <input type="text" id="revName" aria-label="Display name" placeholder="Your Name (or Anonymous)" class="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
          <select id="revRating" aria-label="Rating" class="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
            <option value="5">5 / 5 — Excellent ROI &amp; Academics</option>
            <option value="4">4 / 5 — Strong Overall</option>
            <option value="3">3 / 5 — Average / Mixed</option>
            <option value="2">2 / 5 — Below Expectations</option>
            <option value="1">1 / 5 — Not Recommended</option>
          </select>
        </div>
        <textarea id="revText" aria-label="Review draft" maxlength="1500" rows="2" placeholder="Share honest feedback on hostel quality, faculty, real placements, or campus life..." class="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white mb-2.5"></textarea>
        <button type="button" id="submitReviewBtn" class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">Save private draft</button>
      </div>
      <div class="space-y-3">
        ${list.length ? list.map(r => `
          <div class="p-3.5 rounded-xl border border-slate-200 bg-white">
            <div class="flex items-center justify-between gap-2 text-xs">
              <div class="font-bold text-slate-900">${esc(r.name)}  · Private draft</div>
              <div class="font-bold text-amber-600">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
            </div>
            <p class="text-xs text-slate-700 mt-1.5">${esc(r.text)}</p>
          </div>
        `).join('') : '<p class="text-xs text-slate-500">No private drafts for this campus yet.</p>'}
      </div>
    `;
    document.getElementById('submitReviewBtn')?.addEventListener('click', () => {
      const name = document.getElementById('revName').value.trim() || 'Anonymous';
      const rating = parseInt(document.getElementById('revRating').value, 10) || 5;
      const text = document.getElementById('revText').value.trim();
      if (!text) { showToast('Please write a short review first.'); return; }
      state.reviews[inst.id]=list;
      state.reviews[inst.id].unshift({ name, rating, text, date: new Date().toISOString().slice(0, 10) });
      safeStorageSet('scholyn_v3_reviews', state.reviews);
      showToast("Private draft saved in this browser.");
      renderProfileTabs();
      renderProfileTabBody();
      $('revText').focus({preventScroll:true});
    });
  }
}

/* ==================== SHORTLIST, COMPARE & ICCC COUNSELLING ==================== */
function openShortlist() {
  const wrap = document.getElementById('shortlistItems');
  if (!state.shortlist.length) {
    wrap.innerHTML = '<p class="text-sm text-slate-500 text-center py-8">No colleges shortlisted yet. Click "Save" on any college card to start building your choice-filling order.</p>';
  } else {
    wrap.innerHTML = state.shortlist.map((id, idx) => {
      const i = BY_ID.get(id);
      if (!i) return '';
      const tag = state.shortlistTags[id] || 'Target';
      return `<div class="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-2.5">
            <span class="w-6 h-6 rounded-lg bg-brand-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">#${idx + 1}</span>
            <div>
              <div class="text-sm font-bold text-slate-900 cursor-pointer hover:text-brand-600 leading-snug" data-open-profile="${esc(i.id)}">${esc(i.shortName || i.name)}</div>
              <div class="text-[11px] text-slate-500">${esc(fmtLoc(i.city, i.state))} · ${esc(i.ownership)}</div>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-move-sl="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30" title="Move Up">&uarr;</button>
            <button type="button" data-move-sl="${idx}" data-dir="1" ${idx === state.shortlist.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30" title="Move Down">&darr;</button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
          <select data-sl-tag="${esc(id)}" class="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700">
            <option value="Dream" ${tag === 'Dream' ? 'selected' : ''}>Dream / Reach</option>
            <option value="Target" ${tag === 'Target' ? 'selected' : ''}>Target</option>
            <option value="Safe" ${tag === 'Safe' ? 'selected' : ''}>Safe Backup</option>
          </select>
          <button type="button" data-toggle-shortlist="${esc(i.id)}" class="text-[11px] text-rose-600 font-semibold hover:underline">Remove</button>
        </div>
      </div>`;
    }).join('');

    wrap.querySelectorAll('[data-move-sl]').forEach(btn => btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.moveSl, 10);
      const dir = parseInt(btn.dataset.dir, 10);
      const next = idx + dir;
      if (next < 0 || next >= state.shortlist.length) return;
      [state.shortlist[idx], state.shortlist[next]] = [state.shortlist[next], state.shortlist[idx]];
      safeStorageSet('scholyn_v3_shortlist', state.shortlist);
      openShortlist();
    }));
    wrap.querySelectorAll('[data-sl-tag]').forEach(sel => sel.addEventListener('change', () => {
      state.shortlistTags[sel.dataset.slTag] = sel.value;
      safeStorageSet('scholyn_v3_shortlist_tags', state.shortlistTags);
    }));
  }
  document.getElementById('shortlistModal').classList.remove('hidden');
}

function openCompare() {
  const body = document.getElementById('compareBody');
  const items = state.compare.map(id => BY_ID.get(id)).filter(Boolean);
  if (!items.length) {
    body.innerHTML = '<p class="text-sm text-slate-500 text-center py-8">Select up to 3 colleges using the "Compare" button on cards.</p>';
  } else {
    const rows = [
      ['Ownership', i => i.ownership],
      ['Location', i => fmtLoc(i.city, i.state)],
      ['NIRF Standing', i => i.rankings?.nirfPrimaryLabel || 'Official Directory'],
      ['Flagship Course', i => i.cardSummary?.flagshipCourse || 'See Profile'],
      ['Programme fee', renderUniversityFee],
      ['Tuition waiver', i => i.v3?.waiverEligible ? 'Check institution policy' : 'Check scholarships'],
      ['Median Salary', i => i.cardSummary?.medianSalaryLabel || 'See Profile'],
      ['Primary Exam', i => i.cardSummary?.primaryExam || 'Merit'],
      ['Reference cutoff', i => {
        const cutoff=i.v3.numericCutoffs[0], cell=cutoff?.categories.general;
        return cell ? [cutoff.exam,cutoff.cycle,cutoff.program,'General '+cell.type+' '+cell.value].join(' · ') : 'Check portal';
      }],
      ['Nearest Transit Hub', i => i.airport || 'Regional Hub'],
      ['Official Website', i => `<a href="${esc(i.officialWebsite)}" target="_blank" rel="noopener noreferrer" class="text-brand-700 underline font-semibold">Visit Site ↗</a>`]
    ];
    body.innerHTML = `<table class="w-full text-xs sm:text-sm text-left border-collapse">
      <thead><tr class="border-b-2 border-slate-200"><th class="py-2 pr-4 text-slate-500">Attribute</th>${items.map(i => `<th class="py-2 px-3 font-extrabold text-slate-900">${esc(i.shortName || i.name)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([lbl, fn]) => `<tr class="border-b border-slate-100"><td class="py-2.5 pr-4 font-semibold text-slate-600">${lbl}</td>${items.map(i => `<td class="py-2.5 px-3 text-slate-800">${['Official Website', 'Programme fee'].includes(lbl) ? fn(i) : esc(fn(i))}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`;
  }
  document.getElementById('compareModal').classList.remove('hidden');
}

function openCounsellingModal() {
  const slNames = state.shortlist.map(id => BY_ID.get(id)?.shortName || BY_ID.get(id)?.name).filter(Boolean);
  const brief = slNames.length
    ? `Shortlisted Colleges (${slNames.length}): ${slNames.join(', ')}\nRequest: Unbiased 1:1 ICCC shortlist & choice-filling review.`
    : 'No colleges shortlisted yet.\nRequest: Unbiased 1:1 ICCC career & college shortlisting session.';
  document.getElementById('cBrief').value = brief;
  document.getElementById('counsellingStatus').classList.add('hidden');
  document.getElementById('counsellingModal').classList.remove('hidden');
}

/* ==================== GLOBAL EVENT WIRING ==================== */
async function start() {
  INSTITUTIONS.push(...await getJSON('../assets/directory-institutions.json'));
  for (const row of INSTITUTIONS) BY_ID.set(row.id,row);
  $('predictorCoverage').textContent=INSTITUTIONS.filter(r=>r.v3.numericCutoffs.length).length;
  await initStorageAndHash();
  document.querySelector('main').hidden=false;
  $('loading').hidden=true;
  $('institution-kind').onchange=e=>{ state.kind=e.target.value; state.page=1; renderDirectory(); };
  $('modelWaiver').onchange=updateRoiCalc;
  $('predMetric').onchange=()=>{ $('predScore').value=''; runPredictor(); $('predScore').focus(); };
  for(const id of ['predState','predCategory','predScore']) $(id).addEventListener('input',runPredictor);
  syncFilterPills();
  renderStreamPills();
  renderDirectory();
  populateRoiSelect();

  document.querySelectorAll('.nav-btn').forEach(btn => btn.addEventListener('click', () => switchView(btn.dataset.view)));

  document.getElementById('searchInput').addEventListener('input', e => { state.search = e.target.value; state.page = 1; renderDirectory(); });
  function syncFilterPills() {
    document.querySelectorAll('.own-pill').forEach(b => {
      const act = b.dataset.own === state.ownership;
      b.className = 'own-pill px-2.5 py-2.5 rounded-xl text-xs font-bold border transition ' + (act ? 'bg-brand-600 text-white border-brand-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100');
      const sp = b.querySelector('span');
      if (sp) sp.className = 'block text-[10px] font-medium ' + (act ? 'opacity-90' : 'text-slate-500');
    });
    document.querySelectorAll('.ss-pill').forEach(b => {
      const act = b.dataset.sstream === state.schoolStream;
      const span2 = b.dataset.sstream === 'arts' ? ' col-span-2' : '';
      b.className = 'ss-pill' + span2 + ' px-3 py-2 rounded-xl text-xs border transition ' + (act ? 'font-bold bg-brand-50 text-brand-800 border-brand-600' : 'font-semibold bg-white text-slate-700 border-slate-200 hover:bg-slate-50');
    });
    document.querySelectorAll('.fee-pill').forEach(b => {
      const act = b.dataset.fee === state.feeBand;
      b.className = 'fee-pill px-3 py-1.5 rounded-xl text-xs border transition ' + (act ? 'font-bold bg-brand-600 text-white border-brand-600' : 'font-semibold bg-white text-slate-700 border-slate-200 hover:bg-slate-50');
    });
  }
  window.__syncFilterPills = syncFilterPills;

  document.getElementById('ownershipPills').addEventListener('click', e => {
    const b = e.target.closest('.own-pill');
    if (!b) return;
    state.ownership = b.dataset.own;
    state.page = 1;
    syncFilterPills();
    renderDirectory();
  });
  document.getElementById('schoolStreamPills').addEventListener('click', e => {
    const b = e.target.closest('.ss-pill');
    if (!b) return;
    state.schoolStream = b.dataset.sstream;
    state.page = 1;
    syncFilterPills();
    renderDirectory();
  });
  document.getElementById('feePills').addEventListener('click', e => {
    const b = e.target.closest('.fee-pill');
    if (!b) return;
    state.feeBand = b.dataset.fee;
    state.page = 1;
    syncFilterPills();
    renderDirectory();
  });
  document.getElementById('stateFilter').addEventListener('change', e => { state.stateName = e.target.value; state.page = 1; renderDirectory(); });
  document.getElementById('examFilter').addEventListener('change', e => { state.exam = e.target.value; state.page = 1; renderDirectory(); });
  document.getElementById('sortSelect').addEventListener('change', e => { state.sort = e.target.value; state.page = 1; renderDirectory(); });
  document.getElementById('nirfTop10Toggle').addEventListener('change', e => { state.nirfTop10 = e.target.checked; state.page = 1; renderDirectory(); });
  document.getElementById('waiverToggle').addEventListener('change', e => { state.waiverOnly = e.target.checked; state.page = 1; renderDirectory(); });
  $('reviewedFeeToggle').addEventListener('change', e => { state.reviewedFeesOnly = e.target.checked; state.page = 1; renderDirectory(); });
  document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);

  document.getElementById('streamPills').addEventListener('click', e => {
    const btn = e.target.closest('.stream-pill');
    if (!btn) return;
    state.stream = btn.dataset.stream;
    state.page = 1;
    renderStreamPills();
    renderDirectory();
  });

  // Delegated clicks for cards, predictor, shortlist
  document.body.addEventListener('click', e => {
    const prof = e.target.closest('[data-open-profile]');
    if (prof) {
      document.getElementById('shortlistModal').classList.add('hidden');
      openProfile(prof.dataset.openProfile);
      return;
    }
    const sl = e.target.closest('[data-toggle-shortlist]');
    if (sl) {
      toggleShortlist(sl.dataset.toggleShortlist);
      if (!document.getElementById('shortlistModal').classList.contains('hidden')) openShortlist();
      return;
    }
    const cp = e.target.closest('[data-toggle-compare]');
    if (cp) {
      toggleCompare(cp.dataset.toggleCompare);
      return;
    }
  });

  // Predictor
  document.getElementById('runPredictorBtn').addEventListener('click', runPredictor);
  document.getElementById('predExam').addEventListener('change', () => {
    const ex = document.getElementById('predExam').value;
    $('predScore').value = ex === 'CAT' ? 96 : ex === 'CUET-UG' ? 740 : 2500;
    runPredictor();
  });

  // ROI Calculator
  document.getElementById('roiCollegeSearch').addEventListener('input', e => populateRoiSelect(e.target.value));
  document.getElementById('roiCollegeSelect').addEventListener('change', e => loadInstitutionIntoRoi(e.target.value));
  ['roiIncome', 'roiCat', 'roiTuition', 'roiHostel', 'roiSalary', 'roiLoanPct', 'roiRate', 'roiYears'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateRoiCalc);
  });

  // Deadlines
  document.getElementById('dlTabShortlist').addEventListener('click', () => { state.deadlineTab = 'shortlist'; renderDeadlines(); });
  document.getElementById('dlTabNational').addEventListener('click', () => { state.deadlineTab = 'national'; renderDeadlines(); });

  // Drawers & Modals
  document.getElementById('openShortlistBtn').addEventListener('click', openShortlist);
  document.getElementById('closeShortlistBtn').addEventListener('click', () => document.getElementById('shortlistModal').classList.add('hidden'));
  document.getElementById('openCompareBtn').addEventListener('click', openCompare);
  document.getElementById('closeCompareBtn').addEventListener('click', () => document.getElementById('compareModal').classList.add('hidden'));
  document.getElementById('clearCompareBtn').addEventListener('click', () => {
    state.compare = [];
    safeStorageSet('scholyn_v3_compare', []);
    updateBadges();
    openCompare();
    renderDirectory();
  });

  document.getElementById('copyShortlistLinkBtn').addEventListener('click', () => {
    if (!state.shortlist.length) { showToast('Add at least 1 college to share.'); return; }
    copyText(`${root}#shortlist=${state.shortlist.join(',')}`, 'Copied shareable Shortlist link!');
  });
  document.getElementById('waShortlistBtn').addEventListener('click', () => {
    if (!state.shortlist.length) { showToast('Add at least 1 college to share.'); return; }
    const lines = state.shortlist.map((id, idx) => {
      const i = BY_ID.get(id);
      return `${idx + 1}. ${i.shortName || i.name} (${i.city}) — ${i.officialWebsite}`;
    }).join('\n');
    const url = `https://wa.me/?text=${encodeURIComponent('My Scholyn.in College Shortlist:\n' + lines + '\nView here: ' + root + '#shortlist=' + state.shortlist.join(','))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  });
  document.getElementById('copyCompareLinkBtn').addEventListener('click', () => {
    if (!state.compare.length) { showToast('Add colleges to compare first.'); return; }
    copyText(`${root}#compare=${state.compare.join(',')}`, 'Copied shareable Compare link!');
  });

  // Counselling Modal
  document.getElementById('openCounsellingBtn').addEventListener('click', openCounsellingModal);
  document.getElementById('openCounsellingMobileBtn').addEventListener('click', openCounsellingModal);
  document.getElementById('shortlistCounsellingBtn').addEventListener('click', () => {
    document.getElementById('shortlistModal').classList.add('hidden');
    openCounsellingModal();
  });
  document.getElementById('closeCounsellingBtn').addEventListener('click', () => document.getElementById('counsellingModal').classList.add('hidden'));
  document.getElementById('submitCounsellingBtn').addEventListener('click', () => {
    const name = document.getElementById('cName').value.trim() || 'Student';
    const exam = document.getElementById('cExam').value.trim() || 'Not specified';
    const budget = document.getElementById('cBudget').value.trim() || 'Not specified';
    const brief = document.getElementById('cBrief').value.trim();
    const full = `Scholyn 1:1 ICCC Request\nName: ${name}\nExam/Rank: ${exam}\nBudget/Stream: ${budget}\n${brief}`;
    copyText(full, 'Counselling brief copied');
    const st = document.getElementById('counsellingStatus');
    st.textContent = 'You can share your brief with a counsellor of your choice. No request has been submitted.';
    st.classList.remove('hidden');
  });
  document.getElementById('waCounsellingBtn').addEventListener('click', () => {
    const full = `Hi Scholyn ICCC Team,\nName: ${document.getElementById('cName').value || 'Student'}\nExam/Rank: ${document.getElementById('cExam').value || '-'}\nBudget: ${document.getElementById('cBudget').value || '-'}\n${document.getElementById('cBrief').value}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(full)}`, '_blank', 'noopener,noreferrer');
  });

  // Hero Search Clear & Mobile Filter Sidebar Toggle
  const clearBtn = document.getElementById('clearSearchBtn');
  document.getElementById('searchInput').addEventListener('input', e => {
    clearBtn.classList.toggle('hidden', !e.target.value.trim());
  });
  clearBtn.addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    clearBtn.classList.add('hidden');
    state.search = '';
    state.page = 1;
    renderDirectory();
  });
  document.getElementById('toggleMobileFiltersBtn')?.addEventListener('click', () => {
    document.getElementById('filterSidebar').classList.toggle('hidden');
  });

  // Improvement #1: Instant Search Autocomplete Dropdown
  const acBox = document.getElementById('searchAutocomplete');
  const sInput = document.getElementById('searchInput');
  function renderAutocomplete(qRaw) {
    const q = qRaw.trim().toLowerCase();
    if (q.length < 2) { acBox.classList.add('hidden'); return; }
    const colMatches = INSTITUTIONS.filter(i => i.name.toLowerCase().includes(q) || (i.shortName || '').toLowerCase().includes(q)).slice(0, 5);
    const cityMatches = Array.from(new Set(INSTITUTIONS.map(i => i.city).filter(c => c && c.toLowerCase().includes(q)))).slice(0, 3);
    const examList = ['JEE Advanced', 'JEE Main', 'NEET UG', 'CUET-UG', 'CAT', 'CLAT', 'IAT', 'GATE', 'BITSAT / Private CET'];
    const examMatches = examList.filter(e => e.toLowerCase().includes(q)).slice(0, 2);

    if (!colMatches.length && !cityMatches.length && !examMatches.length) {
      acBox.classList.add('hidden');
      return;
    }
    let html = '';
    if (colMatches.length) {
      html += '<div class="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-400 bg-slate-50">Direct College Profiles</div>';
      html += colMatches.map(i => `<button type="button" data-ac-profile="${esc(i.id)}" class="w-full text-left px-4 py-2.5 hover:bg-brand-50 flex items-center justify-between gap-2 border-b border-slate-100 last:border-0">
        <div><div class="text-xs sm:text-sm font-bold text-slate-900">${esc(i.name)}</div><div class="text-[11px] text-slate-500">${esc(fmtLoc(i.city, i.state))} · ${esc(i.ownership)}</div></div>
        <span class="text-[11px] font-semibold text-brand-700 shrink-0">Open Profile &rarr;</span>
      </button>`).join('');
    }
    if (cityMatches.length) {
      html += '<div class="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-400 bg-slate-50">Cities</div>';
      html += cityMatches.map(c => `<button type="button" data-ac-search="${esc(c)}" class="w-full text-left px-4 py-2 hover:bg-slate-50 text-xs font-semibold text-slate-700 border-b border-slate-100">Filter colleges in <strong>${esc(c)}</strong></button>`).join('');
    }
    if (examMatches.length) {
      html += '<div class="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-400 bg-slate-50">Entrance Exams</div>';
      html += examMatches.map(ex => `<button type="button" data-ac-exam="${esc(ex)}" class="w-full text-left px-4 py-2 hover:bg-slate-50 text-xs font-semibold text-slate-700">Filter by <strong>${esc(ex)}</strong></button>`).join('');
    }
    acBox.innerHTML = html;
    acBox.classList.remove('hidden');
  }
  sInput.addEventListener('input', e => renderAutocomplete(e.target.value));
  sInput.addEventListener('focus', e => renderAutocomplete(e.target.value));
  acBox.addEventListener('click', e => {
    const p = e.target.closest('[data-ac-profile]');
    if (p) { acBox.classList.add('hidden'); openProfile(p.dataset.acProfile); return; }
    const s = e.target.closest('[data-ac-search]');
    if (s) { sInput.value = s.dataset.acSearch; state.search = s.dataset.acSearch; state.page = 1; acBox.classList.add('hidden'); document.getElementById('clearSearchBtn').classList.remove('hidden'); renderDirectory(); return; }
    const ex = e.target.closest('[data-ac-exam]');
    if (ex) { state.exam = ex.dataset.acExam; document.getElementById('examFilter').value = ex.dataset.acExam; state.search = ''; sInput.value = ''; state.page = 1; acBox.classList.add('hidden'); renderDirectory(); return; }
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('#searchAutocomplete') && e.target !== sInput) acBox.classList.add('hidden');
  });

  // Improvement #2: Sticky Bottom Compare Dock Buttons
  document.getElementById('dockCompareNowBtn')?.addEventListener('click', openCompare);
  document.getElementById('dockClearBtn')?.addEventListener('click', () => {
    state.compare = [];
    safeStorageSet('scholyn_v3_compare', []);
    updateBadges();
    renderDirectory();
  });

  // Improvement #3: Popular Degrees & Cities Quick-Start Strip
  document.querySelectorAll('[data-quick-degree]').forEach(btn => btn.addEventListener('click', () => {
    resetFilters();
    state.stream = btn.dataset.quickDegree;
    const term = {Engineering:'B.Tech','Medicine & Health':'MBBS',Law:'LL.B.',Design:'B.Des'}[state.stream];
    if(term){state.search=sInput.value=term;$('clearSearchBtn').classList.remove('hidden');}
    state.page = 1;
    renderStreamPills();
    renderDirectory();
    showToast(`Showing ${btn.textContent} colleges`);
  }));
  document.querySelectorAll('[data-quick-city]').forEach(btn => btn.addEventListener('click', () => {
    resetFilters();
    const c = btn.dataset.quickCity;
    sInput.value = c;
    state.search = c;
    state.page = 1;
    document.getElementById('clearSearchBtn').classList.remove('hidden');
    renderDirectory();
    showToast(`Showing colleges in ${btn.textContent}`);
  }));

  // Improvement #4: Download Printable Choice-Filling Checklist
  document.getElementById('downloadChecklistBtn')?.addEventListener('click', () => {
    if (!state.shortlist.length) { showToast('Add at least 1 college to your Shortlist first.'); return; }
    const rows = state.shortlist.map((id, idx) => {
      const i = BY_ID.get(id);
      const tag = state.shortlistTags[id] || 'Target';
      return `<tr><td>#${idx + 1}</td><td><strong>${esc(i.name)}</strong><br><small>${esc(fmtLoc(i.city, i.state))} · ${esc(i.ownership)}</small></td><td>${esc(tag)}</td><td>${esc(universityFeeText(i))}</td><td>${esc(i.cardSummary?.primaryExam || '')}</td><td><a href="${esc(i.officialWebsite)}">${esc(i.officialWebsite)}</a></td></tr>`;
    }).join('');
    const htmlDoc = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Scholyn Choice-Filling Checklist</title><style>body{font-family:Inter,sans-serif;max-width:920px;margin:24px auto;padding:0 16px;color:#0F172A}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}th,td{border:1px solid #CBD5E1;padding:8px 10px;text-align:left}th{background:#F1F5F9}</style></head><body><h1>Scholyn.in — Counselling Choice-Filling Checklist</h1><p>Generated on ${new Date().toLocaleDateString('en-IN')} · Preference order (#1 highest priority)</p><table><thead><tr><th>Pref</th><th>Institution</th><th>Band</th><th>Programme fee</th><th>Entrance</th><th>Official Portal</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    const blob = new Blob([htmlDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scholyn_choice_filling_checklist.html';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded printable Choice-Filling Checklist!');
  });

  // Improvement #5: 3-Step Guided Finder Modal
  const gfState = { sub: 'all', fee: 'all', own: 'all' };
  const gfModal = document.getElementById('guidedFinderModal');
  document.getElementById('openGuidedFinderBtn')?.addEventListener('click', () => gfModal.classList.remove('hidden'));
  document.getElementById('closeGuidedFinderBtn')?.addEventListener('click', () => gfModal.classList.add('hidden'));
  document.querySelectorAll('.gf-sub').forEach(b => b.addEventListener('click', () => {
    gfState.sub = b.dataset.gfSub;
    document.querySelectorAll('.gf-sub').forEach(x => x.classList.toggle('border-brand-600', x === b));
    document.querySelectorAll('.gf-sub').forEach(x => x.classList.toggle('bg-brand-50', x === b));
  }));
  document.querySelectorAll('.gf-fee').forEach(b => b.addEventListener('click', () => {
    gfState.fee = b.dataset.gfFee;
    document.querySelectorAll('.gf-fee').forEach(x => {
      const act = x === b;
      x.className = 'gf-fee px-3 py-2 rounded-xl border text-xs ' + (act ? 'border-brand-600 bg-brand-600 text-white font-bold' : 'border-slate-200 text-slate-700 font-semibold');
    });
  }));
  document.querySelectorAll('.gf-own').forEach(b => b.addEventListener('click', () => {
    gfState.own = b.dataset.gfOwn;
    document.querySelectorAll('.gf-own').forEach(x => {
      const act = x === b;
      x.className = 'gf-own px-3 py-2 rounded-xl border text-xs ' + (act ? 'border-brand-600 bg-brand-600 text-white font-bold' : 'border-slate-200 text-slate-700 font-semibold');
    });
  }));
  document.getElementById('applyGuidedFinderBtn')?.addEventListener('click', () => {
    resetFilters();
    state.schoolStream = gfState.sub;
    state.feeBand = gfState.fee;
    state.ownership = gfState.own;
    state.stream = 'All Streams';
    state.page = 1;
    if (window.__syncFilterPills) window.__syncFilterPills();
    renderStreamPills();
    renderDirectory();
    gfModal.classList.add('hidden');
    showToast('Personalized matches ready!');
  });

  lucide.createIcons();
}

// Modal focus stays within the active surface. Escape and the backdrop both close it.
const modals = [...document.querySelectorAll('[id$="Modal"]')];
for (const modal of modals) {
  modal.setAttribute('role','dialog');
  modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label',modal.id.replace('Modal','').replace('guidedFinder','College finder'));
  const close=()=>modal.id==='profileModal'?closeProfile():modal.classList.add('hidden');
  modal.addEventListener('click',e=>{if(e.target===modal)close();});
  modal.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.key!=='Tab')return;
    const fields=[...modal.querySelectorAll('button:not(:disabled),a[href],input,select,textarea')].filter(e=>e.getClientRects().length);
    const first=fields[0],last=fields.at(-1);
    if(e.shiftKey && e.target===first){e.preventDefault();last.focus();}
    if(!e.shiftKey && e.target===last){e.preventDefault();first.focus();}
  });
  let trigger;
  new MutationObserver(()=>{
    if(modal.classList.contains('hidden')){
      if(trigger?.isConnected)trigger.focus({preventScroll:true});
    }else{
      trigger=document.activeElement;
      modal.querySelector('button[id^="close"]')?.focus({preventScroll:true});
    }
  }).observe(modal,{attributes:true,attributeFilter:['class']});
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') {
    $('searchAutocomplete').classList.add('hidden');
    // A re-render can detach the focused control while a dialog is open.
    if (!e.defaultPrevented) modals.findLast(m=>!m.classList.contains('hidden'))?.click();
  }
});
start().catch(error=>{
  console.error(error);
  $('loading').hidden=false;
  $('loading').innerHTML='The library couldn’t load. <a class="underline" href="./">Retry</a>';
});
