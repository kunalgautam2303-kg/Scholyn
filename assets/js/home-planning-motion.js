/* Planning animation: desktop scroll, native phone swipe, and arrow/keyboard selection. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  // Preserve bookmarks to the former homepage section.
  function openLegacyGuidance() {
    if (location.hash === "#next-steps") location.replace("./career-guidance/");
  }
  openLegacyGuidance();
  addEventListener("hashchange", openLegacyGuidance);
  const root = document.getElementById("stats");
  const wrap = root?.querySelector(".hm-wrap");
  const controls = root?.querySelector(".hm-plan-controls");
  const track = root?.querySelector(".hm-plan-accordion");
  const phone = matchMedia("(max-width: 620px)");
  const panels = [...(root?.querySelectorAll(".hm-plan-panel") || [])];
  const prev = controls?.querySelector("[data-plan-prev]");
  const next = controls?.querySelector("[data-plan-next]");
  const progress = controls?.querySelector(".hm-plan-progress");
  if (!wrap || !track || !prev || !next || !progress || panels.length < 2) return;
  const header = document.querySelector(".scholyn-public-header");
  let active = 0, step = 0, top = 0, staged = false, carousel = false, frame = 0, touchFrame = 0;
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
    const wasCarousel = carousel;
    carousel = phone.matches;
    root.classList.toggle("is-touch-carousel", carousel);
    if (carousel) track.scrollLeft = panelLeft(panels[active]);
    else if (wasCarousel) track.scrollLeft = 0;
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
  const panelLeft = panel => panel.offsetLeft - panels[0].offsetLeft;
  track.addEventListener("scroll", () => {
    if (!carousel || touchFrame) return;
    touchFrame = requestAnimationFrame(() => {
      touchFrame = 0;
      if (!carousel) return;
      const nearest = panels.reduce((best, panel, index) =>
        Math.abs(panelLeft(panel) - track.scrollLeft) < Math.abs(panelLeft(panels[best]) - track.scrollLeft)
          ? index : best, 0);
      if (nearest !== active) select(nearest);
    });
  }, { passive:true });

  function go(index) {
    const target = clamp(index);
    if (carousel) {
      track.scrollTo({ left:panelLeft(panels[target]), behavior:reduce.matches ? "instant" : "smooth" });
      if (reduce.matches) select(target);
      return;
    }
    select(target);
    if (staged) window.scrollTo({top:start() + active * step,behavior:"instant"});
    else panels[active].scrollIntoView({block:"nearest",behavior:reduce.matches ? "instant" : "smooth"});
  }
  prev.addEventListener("click", () => go(active - 1));
  next.addEventListener("click", () => go(active + 1));
  root.addEventListener("keydown", e => {
    if (!["ArrowLeft","ArrowRight"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const target = clamp(active + (e.key === "ArrowRight" ? 1 : -1));
    go(target);
    if (panels.includes(e.target)) panels[target].focus({preventScroll:true});
    // Keep focus within the controls when an arrow becomes disabled.
    if (e.target === prev && prev.disabled) next.focus({preventScroll:true});
    if (e.target === next && next.disabled) prev.focus({preventScroll:true});
  });
  root.addEventListener("pointermove", e => {
    if (carousel || e.pointerType !== "mouse") return;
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
