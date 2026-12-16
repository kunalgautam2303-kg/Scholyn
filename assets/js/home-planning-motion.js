/* Planning animation: native document scroll, explicit arrows and pointer/keyboard selection. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const topics = document.querySelector(".hm-topics");
  const pause = topics?.querySelector(".hm-topic-pause");
  if (pause) {
    pause.hidden = reduce.matches;
    pause.addEventListener("click", () => {
      const paused = topics.classList.toggle("is-paused");
      pause.textContent = paused ? "▶" : "Ⅱ";
      pause.setAttribute("aria-label", paused ? "Resume moving topics" : "Pause moving topics");
      pause.setAttribute("aria-pressed", String(paused));
    });
    reduce.addEventListener("change", () => { pause.hidden = reduce.matches; });
  }
  const root = document.getElementById("stats");
  const wrap = root?.querySelector(".hm-wrap");
  const controls = root?.querySelector(".hm-plan-controls");
  const panels = [...(root?.querySelectorAll(".hm-plan-panel") || [])];
  const prev = controls?.querySelector("[data-plan-prev]");
  const next = controls?.querySelector("[data-plan-next]");
  const progress = controls?.querySelector(".hm-plan-progress");
  if (!wrap || !prev || !next || !progress || panels.length < 2) return;
  const header = document.querySelector(".scholyn-public-header");
  let active = 0, step = 0, top = 0, staged = false, frame = 0;
  const clamp = n => Math.min(panels.length - 1, Math.max(0, n));
  const start = () => root.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(root).paddingTop) - top;
  function select(index) {
    active = clamp(index);
    root.dataset.planActive = String(active);
    panels.forEach((panel,i) => {
      panel.classList.toggle("is-active", i === active);
      if (i === active) panel.setAttribute("aria-current","step");
      else panel.removeAttribute("aria-current");
    });
    prev.disabled = active === 0;
    next.disabled = active === panels.length - 1;
    progress.textContent = String(active + 1).padStart(2,"0") + " / " + String(panels.length).padStart(2,"0");
  }
  function layout() {
    top = (header?.offsetHeight || 0) + 18;
    step = Math.min(280, Math.max(160, Math.round(innerHeight * .3)));
    root.style.setProperty("--plan-top", top + "px");
    root.style.setProperty("--plan-distance", (step * (panels.length - 1)) + "px");
    staged = !reduce.matches && innerWidth >= 981 && innerHeight >= 500 && wrap.offsetHeight + top + 18 <= innerHeight;
    root.classList.toggle("is-scroll-stage", staged);
    if (staged) onScroll();
  }
  function onScroll() {
    if (!staged) return;
    const p = (scrollY - start()) / step;
    const target = clamp(Math.round(p));
    if (target !== active) select(target);
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; onScroll(); });
  }
  function go(index) {
    select(index);
    if (staged) window.scrollTo({top:start() + active * step,behavior:"instant"});
    else panels[active].scrollIntoView({block:"nearest",behavior:reduce.matches ? "instant" : "smooth"});
  }
  prev.addEventListener("click", () => go(active - 1));
  next.addEventListener("click", () => go(active + 1));
  root.addEventListener("keydown", e => {
    if (!["ArrowLeft","ArrowRight"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    go(active + (e.key === "ArrowRight" ? 1 : -1));
    if (panels.includes(e.target)) panels[active].focus({preventScroll:true});
    // Keep focus within the controls when an arrow becomes disabled.
    if (e.target === prev && prev.disabled) next.focus({preventScroll:true});
    if (e.target === next && next.disabled) prev.focus({preventScroll:true});
  });
  root.addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const index = panels.indexOf(e.target.closest(".hm-plan-panel"));
    if (index >= 0 && index !== active) select(index);
  });
  panels.forEach((panel,i) => panel.addEventListener("focus", () => select(i)));
  addEventListener("scroll",queue,{passive:true});
  addEventListener("resize",layout);
  reduce.addEventListener("change",layout);
  controls.hidden = false;
  root.classList.add("is-enhanced");
  select(0);
  layout();
  document.fonts?.ready.then(layout);
})();
