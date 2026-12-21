    (function () {
      "use strict";
      const STAGE_DATA = window.ScholynGuidanceStages;
      if (!STAGE_DATA) return;
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const scrollBehavior = () => reducedMotion.matches ? "auto" : "smooth";

      // State
      let currentStage = 'secondary';
      let quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
      let checkedSteps = {};
      let savedItems = [];
      let faqQuery = '';
      let compareViewMode = 'cards'; // 'cards' | 'matrix'
      let selectedCompareIds = [];

      // DOM refs
      const stageTabs = document.querySelectorAll('button[data-stage]');
      const sectionJumpBar = document.getElementById('section-jump-bar');
      const sec1Eyebrow = document.getElementById('sec1-eyebrow');
      const sec1Heading = document.getElementById('sec1-heading');
      const sec1Subcopy = document.getElementById('sec1-subcopy');
      const sec1PrimaryCta = document.getElementById('sec1-primary-cta');
      const quizQuestionsContainer = document.getElementById('quiz-questions-container');
      const stageGuardrailsBox = document.getElementById('stage-guardrails-box');
      const quizResultPanel = document.getElementById('quiz-result-panel');
      const quizProgressLabel = document.getElementById('quiz-progress-label');
      const quizProgressBar = document.getElementById('quiz-progress-bar');
      const compareEyebrow = document.getElementById('compare-eyebrow');
      const compareHeading = document.getElementById('compare-heading');
      const compareSubcopy = document.getElementById('compare-subcopy');
      const compareH2HPanel = document.getElementById('compare-h2h-panel');
      const compareGrid = document.getElementById('compare-grid');
      const compareMatrixWrap = document.getElementById('compare-matrix-wrap');
      const cmpViewCardsBtn = document.getElementById('cmp-view-cards');
      const cmpViewMatrixBtn = document.getElementById('cmp-view-matrix');
      const mythsEyebrow = document.getElementById('myths-eyebrow');
      const mythsHeading = document.getElementById('myths-heading');
      const mythsGrid = document.getElementById('myths-grid');
      const faqEyebrow = document.getElementById('faq-eyebrow');
      const faqHeading = document.getElementById('faq-heading');
      const faqSearch = document.getElementById('faq-search');
      const faqList = document.getElementById('faq-list');
      const faqNextStrip = document.getElementById('faq-next-strip');
      const savedCountBadge = document.getElementById('saved-count-badge');
      const previewDialog = document.getElementById('preview-info');
      const savedDialog = document.getElementById('saved-plan-dialog');
      const savedPlanBody = document.getElementById('saved-plan-body');
      const toastEl = document.getElementById('toast');
      const toastMsg = document.getElementById('toast-msg');
      let toastTimer = null;

      function showToast(message) {
        toastMsg.textContent = message;
        toastEl.classList.remove('translate-y-20', 'opacity-0');
        toastEl.classList.add('translate-y-0', 'opacity-100');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toastEl.classList.add('translate-y-20', 'opacity-0');
          toastEl.classList.remove('translate-y-0', 'opacity-100');
        }, 2500);
      }

      function persistState() {
        savedCountBadge.textContent = String(savedItems.length);
      }

      function addSavedItem(item) {
        if (savedItems.some(x => x.id === item.id)) {
          showToast('Already in My Plan');
          return;
        }
        savedItems.unshift(item);
        persistState();
        showToast('Saved to My Plan');
        renderQuizResult();
        renderCompare();
      }

      function removeSavedItem(id) {
        savedItems = savedItems.filter(x => x.id !== id);
        persistState();
        renderSavedDialog();
        renderQuizResult();
        renderCompare();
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
        try {
          document.execCommand('copy');
          showToast(successMsg);
        } catch (_) {
          showToast('Could not copy automatically');
        }
        document.body.removeChild(ta);
      }

      function renderJumpBar() {
        const labels = STAGE_DATA[currentStage].jumpLabels;
        const targets = ['#decision-helper', '#compare-options', '#clarity', '#faq'];
        sectionJumpBar.innerHTML = labels.map((lbl, i) => `
          <a href="${targets[i]}" class="hover:text-scholyn-royal transition-colors py-1">${lbl}</a>
        `).join('');
      }

      function renderSection1Header() {
        const s = STAGE_DATA[currentStage];
        sec1Eyebrow.textContent = s.sec1Eyebrow;
        sec1Heading.textContent = s.sec1Heading;
        sec1Subcopy.textContent = s.sec1Subcopy;
        sec1PrimaryCta.textContent = s.ctaText;
        sec1PrimaryCta.href = s.ctaUrl;
      }

      function renderQuizQuestions() {
        const f = STAGE_DATA[currentStage].finder;
        quizQuestionsContainer.innerHTML = f.questions.map((q, idx) => `
          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="w-6 h-6 rounded-full ${quizAnswers[q.key] ? 'bg-scholyn-royal text-white' : 'bg-scholyn-soft text-scholyn-royal'} text-xs font-bold flex items-center justify-center shrink-0 transition-colors">
                  ${quizAnswers[q.key] ? '✓' : idx + 1}
                </span>
                <h3 class="text-sm sm:text-base font-bold text-scholyn-ink">${q.label}</h3>
              </div>
              <span class="hidden sm:inline-block text-[11px] font-semibold uppercase tracking-wider text-scholyn-muted">${q.tag}</span>
            </div>
            <div class="grid ${q.options.length === 4 ? 'sm:grid-cols-2' : q.options.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2.5">
              ${q.options.map(opt => {
                const pressed = quizAnswers[q.key] === opt.val;
                return `
                  <button type="button" data-q="${q.key}" data-val="${opt.val}" aria-pressed="${pressed}" class="quiz-option text-left p-3.5 rounded-xl border border-scholyn-border bg-white hover:border-blue-300">
                    <div class="text-sm font-semibold text-scholyn-ink">${opt.title}</div>
                    <div class="text-xs text-scholyn-muted mt-0.5 leading-snug">${opt.sub}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        `).join('');

        quizQuestionsContainer.querySelectorAll('.quiz-option').forEach(btn => {
          btn.addEventListener('click', () => {
            quizAnswers[btn.dataset.q] = btn.dataset.val;
            renderQuizQuestions();
            quizQuestionsContainer.querySelector(`[data-q="${btn.dataset.q}"][data-val="${btn.dataset.val}"]`)?.focus({preventScroll:true});
            renderQuizResult();
          });
        });
      }

      function renderGuardrails() {
        const s = STAGE_DATA[currentStage];
        const doneCount = s.steps.filter(st => checkedSteps[st.id]).length;
        stageGuardrailsBox.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-scholyn-ink">${s.checklistTitle}</h3>
            <span class="text-xs font-bold text-scholyn-royal shrink-0">${doneCount}/${s.steps.length}</span>
          </div>
          <div class="grid sm:grid-cols-3 gap-2.5">
            ${s.steps.map((st, idx) => {
              const checked = Boolean(checkedSteps[st.id]);
              return `
                <button type="button" data-step-id="${st.id}" aria-pressed="${checked}" class="step-check-btn text-left p-3 rounded-xl border transition-all ${checked ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-scholyn-border hover:border-blue-300'}">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="w-5 h-5 rounded-md border flex items-center justify-center text-[11px] font-bold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-scholyn-bg border-scholyn-border text-scholyn-royal'}">${checked ? '✓' : idx + 1}</span>
                    <span class="text-xs font-bold ${checked ? 'text-emerald-900 line-through' : 'text-scholyn-ink'} leading-tight">${st.title}</span>
                  </div>
                  <p class="text-[11px] text-scholyn-muted leading-relaxed">${st.desc}</p>
                </button>
              `;
            }).join('')}
          </div>
          <div class="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/80 flex items-start gap-2.5">
            <svg class="w-4 h-4 text-amber-700 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <p class="text-xs text-amber-950 leading-relaxed"><strong class="font-bold">Watch out:</strong> ${s.watchOut}</p>
          </div>
        `;
        stageGuardrailsBox.querySelectorAll('.step-check-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            checkedSteps[btn.dataset.stepId] = !checkedSteps[btn.dataset.stepId];
            persistState();
            renderGuardrails();
            stageGuardrailsBox.querySelector(`[data-step-id="${btn.dataset.stepId}"]`)?.focus({preventScroll:true});
          });
        });
      }

      function renderQuizResult() {
        const s = STAGE_DATA[currentStage];
        const keys = ['q1', 'q2', 'q3', 'q4', 'q5'];
        const answeredCount = keys.filter(k => Boolean(quizAnswers[k])).length;
        const pct = Math.round((answeredCount / 5) * 100);
        quizProgressBar.style.width = pct + '%';
        quizProgressLabel.textContent = answeredCount === 5 ? 'Family Brief ready' : `${answeredCount} of 5 answered`;

        if (answeredCount < 5) {
          quizResultPanel.innerHTML = `
            <div class="space-y-5 py-3">
              <div class="text-center space-y-2">
                <div class="w-12 h-12 rounded-2xl bg-scholyn-soft text-scholyn-royal mx-auto flex items-center justify-center">
                  <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
                </div>
                <h3 class="text-lg font-bold text-scholyn-ink">Your ${s.shortLabel} Family Brief</h3>
                <p class="text-sm text-scholyn-muted leading-relaxed">
                  Complete all five prompts on the left to unlock two options for your <strong>Plan A</strong>, <strong>Plan B backup</strong>, risk checks, next 30-day action, and parent script.
                </p>
              </div>
              <div class="p-4 rounded-xl bg-white border border-scholyn-border space-y-2.5">
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">5 Factors Being Evaluated</div>
                <div class="space-y-1.5">
                  ${s.dimensions.map((dim, i) => {
                    const done = Boolean(quizAnswers[keys[i]]);
                    return `
                      <div class="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg ${done ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'bg-scholyn-bg text-scholyn-muted'}">
                        <span>${i + 1}. ${dim}</span>
                        <span>${done ? '✓ Captured' : 'Waiting'}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          `;
          return;
        }

        const rec = s.finder.evaluate(quizAnswers);
        const saveId = `counsellor-${currentStage}-${keys.map(k => quizAnswers[k]).join('-')}`;
        const isSaved = savedItems.some(x => x.id === saveId);

        quizResultPanel.innerHTML = `
          <div class="space-y-4 fade-in">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">${rec.fitTag}</span>
              <div class="flex items-center gap-1.5">
                <button type="button" id="copy-counsellor-btn" class="text-xs font-semibold px-2.5 py-1 rounded-lg bg-white border border-scholyn-border text-scholyn-muted hover:text-scholyn-royal hover:border-scholyn-royal transition-colors">Copy Brief</button>
                <button type="button" id="save-finder-btn" class="text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors ${isSaved ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-scholyn-border text-scholyn-ink hover:border-scholyn-royal'}">${isSaved ? '✓ Saved' : '+ Save'}</button>
              </div>
            </div>
            ${rec.alert ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">${rec.alert}</div>` : ''}
            <div class="p-4 rounded-xl bg-white border border-blue-200/80 space-y-2.5">
              <div>
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-royal">Plan A · Start here</div>
                <h3 class="text-lg font-bold text-scholyn-ink leading-snug mt-0.5">${rec.title}</h3>
              </div>
              <div class="pt-2 border-t border-scholyn-border/70">
                <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">Plan B · Compare this too</div>
                <p class="text-xs font-semibold text-scholyn-ink mt-0.5">${rec.planB}</p>
              </div>
            </div>
            <div class="space-y-1">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-muted">Why explore this first</div>
              <p class="text-xs sm:text-sm text-scholyn-ink leading-relaxed">${rec.reasoning}</p>
            </div>
            <div class="space-y-2">
              <div class="space-y-1">
                <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">What to look into</div>
                <ul class="space-y-1 text-xs text-scholyn-ink">${rec.opens.map(o => `<li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✓</span><span>${o}</span></li>`).join('')}</ul>
              </div>
              <div class="space-y-1">
                <div class="text-[11px] font-bold uppercase tracking-wider text-rose-700">Trade-off to check</div>
                <ul class="space-y-1 text-xs text-scholyn-muted">${rec.closes.map(c => `<li class="flex items-start gap-2"><span class="text-rose-500 font-bold">•</span><span>${c}</span></li>`).join('')}</ul>
              </div>
            </div>
            <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-xs text-scholyn-ink leading-relaxed">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-royal mb-1">Your Next 30-Day Action</div>
              ${rec.next30}
            </div>
            <div class="p-3.5 rounded-xl bg-white border border-scholyn-border text-xs text-scholyn-muted leading-relaxed">
              <div class="text-[11px] font-bold uppercase tracking-wider text-scholyn-ink mb-1">What to Tell Your Parents</div>
              <span class="italic text-scholyn-ink">${rec.parentScript}</span>
            </div>
          </div>
          <div class="pt-4 mt-4 border-t border-scholyn-border flex flex-wrap gap-2">
            <a href="${rec.url}" class="px-3.5 py-2.5 rounded-xl bg-scholyn-royal hover:bg-scholyn-royalDark text-white text-xs sm:text-sm font-semibold transition-colors">Explore Pathways ↗</a>
            <button type="button" id="finder-full-assessment-btn" class="w-full px-3.5 py-2 rounded-xl bg-white border border-scholyn-border hover:border-scholyn-royal text-xs font-semibold text-scholyn-ink transition-colors">Open the full assessment</button>
          </div>
        `;

        document.getElementById('save-finder-btn').addEventListener('click', () => {
          addSavedItem({ id: saveId, type: s.shortLabel + ' Family Brief', title: rec.title, detail: `Plan B: ${rec.planB}`, url: rec.url });
        });
        document.getElementById('copy-counsellor-btn').addEventListener('click', () => {
          const brief = [`Scholyn ${s.shortLabel} Family Brief`, `Plan A: ${rec.title}`, `Plan B: ${rec.planB}`, `Why it fits: ${rec.reasoning}`, `Next 30-Day Action: ${rec.next30}`, `Parent Note: ${rec.parentScript}`].join('\n');
          copyText(brief, 'Family Brief copied');
        });
        document.getElementById('finder-full-assessment-btn').addEventListener('click', () => previewDialog.showModal());
      }

      /* =========================================================
         UPGRADED SECTION 02: CARDS + HEAD-TO-HEAD + FULL MATRIX
      ========================================================= */
      function renderCompare() {
        const s = STAGE_DATA[currentStage];
        const c = s.compare;
        compareEyebrow.textContent = c.eyebrow;
        compareHeading.textContent = c.heading;
        compareSubcopy.textContent = c.subcopy;
        cmpViewCardsBtn.setAttribute("aria-pressed", String(compareViewMode === "cards"));
        cmpViewMatrixBtn.setAttribute("aria-pressed", String(compareViewMode === "matrix"));

        // Sync view toggle buttons
        if (compareViewMode === 'matrix') {
          cmpViewMatrixBtn.className = 'px-3.5 py-1.5 rounded-lg bg-scholyn-navy text-white transition-colors';
          cmpViewCardsBtn.className = 'px-3.5 py-1.5 rounded-lg text-scholyn-muted hover:text-scholyn-ink transition-colors';
          compareGrid.classList.add('hidden');
          compareH2HPanel.classList.add('hidden');
          compareMatrixWrap.classList.remove('hidden');
          renderCompareMatrix();
          return;
        }

        cmpViewCardsBtn.className = 'px-3.5 py-1.5 rounded-lg bg-scholyn-navy text-white transition-colors';
        cmpViewMatrixBtn.className = 'px-3.5 py-1.5 rounded-lg text-scholyn-muted hover:text-scholyn-ink transition-colors';
        compareMatrixWrap.classList.add('hidden');
        compareGrid.classList.remove('hidden');

        // Sync H2H status pill
        const h2hStatusEl = document.getElementById('cmp-h2h-status');
        if (h2hStatusEl) {
          if (selectedCompareIds.length === 2) {
            h2hStatusEl.textContent = 'Comparing 2 options';
            h2hStatusEl.className = 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700';
          } else if (selectedCompareIds.length === 1) {
            h2hStatusEl.textContent = '1 of 2 selected — pick 1 more';
            h2hStatusEl.className = 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-scholyn-royal';
          } else {
            h2hStatusEl.textContent = 'Pick 2 to compare';
            h2hStatusEl.className = 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-scholyn-bg border border-scholyn-border text-scholyn-muted';
          }
        }

        // Head-to-Head Panel
        if (selectedCompareIds.length === 2) {
          const a = c.cards.find(x => x.id === selectedCompareIds[0]);
          const b = c.cards.find(x => x.id === selectedCompareIds[1]);
          if (a && b) {
            compareH2HPanel.classList.remove('hidden');
            compareH2HPanel.innerHTML = `
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-scholyn-royal text-white">Head-to-Head</span>
                  <h3 class="text-sm sm:text-base font-bold text-scholyn-ink">${a.title} <span class="text-scholyn-muted font-normal">vs.</span> ${b.title}</h3>
                </div>
                <button id="clear-h2h-btn" type="button" class="text-xs font-semibold text-scholyn-royal hover:underline">Clear comparison</button>
              </div>
              <div class="overflow-x-auto bg-white rounded-xl border border-scholyn-border" tabindex="0" role="region" aria-label="Two-option comparison">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="bg-scholyn-bg border-b border-scholyn-border text-scholyn-ink">
                      <th scope="col" class="p-3 font-bold w-1/4">Decision Factor</th>
                      <th scope="col" class="p-3 font-bold text-scholyn-royal w-[37.5%]">${a.title}</th>
                      <th scope="col" class="p-3 font-bold text-scholyn-navy w-[37.5%]">${b.title}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-scholyn-border/70">
                    ${c.matrixCols.map((col, idx) => `
                      <tr>
                        <th scope="row" class="p-3 font-semibold text-scholyn-muted">${col}</th>
                        <td class="p-3 text-scholyn-ink">${a.matrix[idx]}</td>
                        <td class="p-3 text-scholyn-ink">${b.matrix[idx]}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
              <p class="text-xs text-scholyn-ink bg-white/85 rounded-xl p-3 border border-blue-200/70 leading-relaxed">
                <strong>${c.tieBreaker(a, b)}</strong>
              </p>
            `;
            document.getElementById('clear-h2h-btn').addEventListener('click', () => {
              selectedCompareIds = [];
              renderCompare();
            });
          }
        } else {
          compareH2HPanel.classList.add('hidden');
        }

        // Enhanced Comparison Cards
        const previousCompare = document.activeElement?.dataset?.h2hId || "";
        compareGrid.innerHTML = c.cards.map(card => {
          const isSaved = savedItems.some(x => x.id === card.id);
          const isPicked = selectedCompareIds.includes(card.id);
          return `
            <article class="rounded-2xl border p-5 flex flex-col justify-between gap-4 fade-in transition-all ${isPicked ? 'bg-blue-50/70 border-scholyn-royal ring-2 ring-scholyn-royal/15' : 'bg-scholyn-bg/70 border-scholyn-border hover:border-blue-300'}">
              <div class="space-y-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white border border-scholyn-border text-scholyn-royal">${card.tag}</span>
                  <button type="button" data-cmp-id="${card.id}" class="save-cmp-btn text-xs font-semibold px-2.5 py-0.5 rounded-lg border transition-colors ${isSaved ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-scholyn-border text-scholyn-muted hover:text-scholyn-royal hover:border-scholyn-royal'}">
                    ${isSaved ? '✓ Saved' : '+ Save'}
                  </button>
                </div>

                <div>
                  <h3 class="text-base font-bold text-scholyn-ink leading-snug">${card.title}</h3>
                  <p class="text-xs text-scholyn-muted mt-1 leading-relaxed">${card.bestFor}</p>
                </div>

                <ul class="space-y-1.5 pt-2.5 border-t border-scholyn-border/80 text-xs text-scholyn-ink">
                  ${card.points.map(pt => `<li class="flex items-start gap-1.5"><span class="text-scholyn-royal font-bold">›</span><span>${pt}</span></li>`).join('')}
                </ul>
              </div>

              <button type="button" data-h2h-id="${card.id}" aria-pressed="${isPicked}" class="toggle-h2h-btn w-full py-2 rounded-xl text-xs font-semibold border transition-colors ${isPicked ? 'bg-scholyn-royal text-white border-scholyn-royal' : 'bg-white text-scholyn-ink border-scholyn-border hover:border-scholyn-royal hover:text-scholyn-royal'}">
                ${isPicked ? '✓ Selected for Head-to-Head' : 'Compare Head-to-Head'}
              </button>
            </article>
          `;
        }).join('');

        if (previousCompare) compareGrid.querySelector(`[data-h2h-id="${previousCompare}"]`)?.focus({preventScroll:true});
        compareGrid.querySelectorAll('.save-cmp-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const card = c.cards.find(x => x.id === btn.dataset.cmpId);
            if (!card) return;
            addSavedItem({ id: card.id, type: s.shortLabel + ' Option', title: card.title, detail: card.bestFor, url: s.ctaUrl });
          });
        });

        compareGrid.querySelectorAll('.toggle-h2h-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.h2hId;
            if (selectedCompareIds.includes(id)) {
              selectedCompareIds = selectedCompareIds.filter(x => x !== id);
            } else {
              if (selectedCompareIds.length >= 2) selectedCompareIds.shift();
              selectedCompareIds.push(id);
              if (selectedCompareIds.length === 1) showToast('Pick 1 more card to compare head-to-head');
            }
            renderCompare();
            if (selectedCompareIds.length === 2) {
              compareH2HPanel.scrollIntoView({ behavior: scrollBehavior(), block: 'nearest' });
            }
          });
        });
      }

      function renderCompareMatrix() {
        const c = STAGE_DATA[currentStage].compare;
        compareMatrixWrap.innerHTML = `
          <table class="w-full text-left text-xs sm:text-sm bg-white">
            <thead>
              <tr class="bg-scholyn-bg border-b border-scholyn-border text-scholyn-ink">
                <th scope="col" class="p-3.5 font-bold min-w-[150px]">Factor</th>
                ${c.cards.map(card => `<th scope="col" class="p-3.5 font-bold text-scholyn-royal min-w-[180px]">${card.title}</th>`).join('')}
              </tr>
            </thead>
            <tbody class="divide-y divide-scholyn-border/70">
              ${c.matrixCols.map((col, idx) => `
                <tr class="hover:bg-scholyn-bg/40 transition-colors">
                  <th scope="row" class="p-3.5 font-semibold text-scholyn-muted">${col}</th>
                  ${c.cards.map(card => `<td class="p-3.5 text-scholyn-ink leading-relaxed">${card.matrix[idx]}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }

      function renderMyths() {
        const m = STAGE_DATA[currentStage].myths;
        mythsEyebrow.textContent = m.eyebrow;
        mythsHeading.textContent = m.heading;
        mythsGrid.innerHTML = m.items.map(item => `
          <article class="bg-scholyn-bg/65 rounded-2xl border border-scholyn-border p-5 flex flex-col justify-between gap-4 fade-in">
            <div class="space-y-2.5">
              <span class="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70">Myth</span>
              <h3 class="text-sm sm:text-base font-bold text-scholyn-ink leading-snug">${item.myth}</h3>
            </div>
            <div class="pt-3 border-t border-scholyn-border/80 space-y-1">
              <span class="inline-block text-[11px] font-bold uppercase tracking-wider text-emerald-700">Reality</span>
              <p class="text-xs sm:text-sm text-scholyn-muted leading-relaxed">${item.fact}</p>
            </div>
          </article>
        `).join('');
      }

      function renderFaqs() {
        const s = STAGE_DATA[currentStage];
        faqEyebrow.textContent = `04 / 04 · ${s.shortLabel.toUpperCase()} Q&A`;
        faqHeading.textContent = `Questions from ${s.shortLabel} students`;
        const qLower = faqQuery.trim().toLowerCase();
        const filtered = qLower ? s.faqs.filter(f => f.q.toLowerCase().includes(qLower) || f.a.toLowerCase().includes(qLower)) : s.faqs;

        if (filtered.length === 0) {
          faqList.innerHTML = `<div class="bg-scholyn-bg rounded-xl border border-scholyn-border p-6 text-center text-sm text-scholyn-muted">No matching questions in <strong>${s.shortLabel}</strong>. Try clearing your search.</div>`;
        } else {
          faqList.innerHTML = filtered.map((item, idx) => `
            <div class="faq-item bg-scholyn-bg/55 rounded-2xl border border-scholyn-border overflow-hidden fade-in" data-open="${idx === 0 ? 'true' : 'false'}">
              <button type="button" class="faq-toggle w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-scholyn-bg transition-colors" aria-expanded="${idx === 0 ? 'true' : 'false'}">
                <span class="text-sm sm:text-base font-semibold text-scholyn-ink">${item.q}</span>
                <svg class="faq-chevron w-5 h-5 text-scholyn-royal shrink-0 transition-transform duration-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              <div class="faq-content"><div class="overflow-hidden"><p class="px-5 pb-4 text-sm text-scholyn-muted leading-relaxed border-t border-scholyn-border/60 pt-3">${item.a}</p></div></div>
            </div>
          `).join('');
          faqList.querySelectorAll('.faq-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
              const item = btn.closest('.faq-item');
              const isOpen = item.getAttribute('data-open') === 'true';
              item.setAttribute('data-open', String(!isOpen));
              btn.setAttribute('aria-expanded', String(!isOpen));
            });
          });
        }

        const ns = s.nextStrip;
        faqNextStrip.innerHTML = `
          <span class="text-scholyn-muted font-medium">${ns.text}</span>
          <div class="flex flex-wrap items-center gap-4 font-semibold text-scholyn-royal">
            ${ns.links.map(l => l.isModal ? `<button type="button" class="strip-modal-btn hover:underline">${l.label}</button>` : `<a href="${l.url}" class="hover:underline">${l.label}</a>`).join('')}
          </div>
        `;
        faqNextStrip.querySelectorAll('.strip-modal-btn').forEach(btn => btn.addEventListener('click', () => previewDialog.showModal()));
      }

      function renderSavedDialog() {
        if (savedItems.length === 0) {
          savedPlanBody.innerHTML = `<div class="text-center py-8 px-4 rounded-2xl bg-scholyn-bg border border-scholyn-border"><p class="text-sm font-semibold text-scholyn-ink">No saved items yet</p><p class="text-xs text-scholyn-muted mt-1">Click "+ Save" in your Family Brief or on any comparison card to build your Family Brief.</p></div>`;
          return;
        }
        savedPlanBody.innerHTML = savedItems.map(item => `
          <div class="p-3.5 rounded-xl bg-scholyn-bg border border-scholyn-border flex items-start justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
              <span class="text-[11px] font-semibold uppercase tracking-wider text-scholyn-royal">${item.type}</span>
              <div class="text-sm font-bold text-scholyn-ink">${item.title}</div>
              <p class="text-xs text-scholyn-muted">${item.detail}</p>
              <a href="${item.url}" class="inline-block pt-1 text-xs font-semibold text-scholyn-royal hover:underline">Open on Scholyn ↗</a>
            </div>
            <button type="button" data-remove-id="${item.id}" class="remove-saved-btn text-xs font-semibold text-scholyn-muted hover:text-red-600 px-2 py-1 rounded-lg">Remove</button>
          </div>
        `).join('');
        savedPlanBody.querySelectorAll('.remove-saved-btn').forEach(btn => btn.addEventListener('click', () => removeSavedItem(btn.dataset.removeId)));
      }

      function selectStage(stageId, scrollToTop, updateHash = true) {
        if (!STAGE_DATA[stageId]) return;
        currentStage = stageId;
        if (updateHash) history.replaceState(null, "", "#stage=" + stageId);
        quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
        selectedCompareIds = [];
        faqQuery = '';
        faqSearch.value = '';

        stageTabs.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.stage === stageId)));
        renderJumpBar();
        renderSection1Header();
        renderQuizQuestions();
        renderGuardrails();
        renderQuizResult();
        renderCompare();
        renderMyths();
        renderFaqs();

        if (scrollToTop) window.scrollTo({ top: 0, behavior: scrollBehavior() });
      }

      // Wire events
      stageTabs.forEach(btn => btn.addEventListener('click', () => selectStage(btn.dataset.stage, false)));
      document.querySelectorAll('.footer-stage-btn').forEach(btn => btn.addEventListener('click', () => selectStage(btn.dataset.footerStage, true)));

      cmpViewCardsBtn.addEventListener('click', () => { compareViewMode = 'cards'; renderCompare(); });
      cmpViewMatrixBtn.addEventListener('click', () => { compareViewMode = 'matrix'; renderCompare(); });

      document.getElementById('quiz-reset-btn').addEventListener('click', () => {
        quizAnswers = { q1: null, q2: null, q3: null, q4: null, q5: null };
        renderQuizQuestions();
        renderQuizResult();
        showToast('Answers cleared');
      });

      faqSearch.addEventListener('input', (e) => { faqQuery = e.target.value; renderFaqs(); });

      document.getElementById('close-assessment-x').addEventListener('click', () => previewDialog.close());
      document.getElementById('cancel-assessment-btn').addEventListener('click', () => previewDialog.close());
      document.getElementById('open-saved-btn').addEventListener('click', () => { renderSavedDialog(); savedDialog.showModal(); });
      document.getElementById('close-saved-x').addEventListener('click', () => savedDialog.close());
      document.getElementById('close-saved-btn').addEventListener('click', () => savedDialog.close());
      document.getElementById('clear-saved-btn').addEventListener('click', () => {
        savedItems = [];
        persistState();
        renderSavedDialog();
        renderQuizResult();
        renderCompare();
        showToast('Saved plan cleared');
      });
      document.getElementById('print-plan-btn').addEventListener('click', () => {
        savedDialog.close();
        window.print();
      });
      document.getElementById('copy-plan-btn').addEventListener('click', () => {
        if (savedItems.length === 0) { showToast('Nothing to copy yet'); return; }
        const summary = 'My Scholyn Family Brief:\n' + savedItems.map((x, i) => `${i + 1}. [${x.type}] ${x.title} — ${x.detail} (${x.url})`).join('\n');
        copyText(summary, 'Family Brief copied');
      });

      const mobileMenuBtn = document.getElementById('mobile-menu-btn');
      const mobileMenu = document.getElementById('mobile-menu');
      mobileMenuBtn.addEventListener('click', () => {
        const hidden = mobileMenu.classList.toggle('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', String(!hidden));
      });
      document.querySelectorAll('.mobile-nav-link').forEach(a => a.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      }));

      function stageFromHash() {
        const match = location.hash.match(/^#stage=(secondary|senior|graduate|college)$/);
        return match?.[1] || "";
      }
      window.addEventListener("hashchange", () => {
        const stage = stageFromHash();
        if (stage && stage !== currentStage) selectStage(stage, false, false);
      });
      persistState();
      selectStage(stageFromHash() || "secondary", false, false);
    })();
