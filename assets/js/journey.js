/* The document scroll position is the timeline. No canvas backing store or idle ticker. */
(() => {
  "use strict";
  const root = document.querySelector(".hm-journey");
  if (!root || root.dataset.ready || !("inert" in HTMLElement.prototype)) return;
  const find = (selector) => root.querySelector(selector);
  const slides = [...root.querySelectorAll(".hm-slide")];
  const last = slides.length - 1;
  const controls = find(".hm-controls");
  const watch = find("#watch");
  const play = find("#play");
  const previous = find("#previous");
  const next = find("#next");
  const header = document.querySelector(".scholyn-public-header");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const bus = find(".bus");
  const wheels = [...root.querySelectorAll(".wheel")];
  const plane = find(".plane");
  const campus = find(".campus");
  const cap = find(".cap");
  const trees = find(".grove");
  const hills = find(".hills");
  const stripes = find(".markings");
  const west = find(".west");
  const east = find(".east");
  const sun = find(".sun");
  const clamp = (n) => Math.min(1, Math.max(0, n));
  function ease(x) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  }
  let width,
    height,
    radius,
    step,
    start,
    enabled = false;
  let active = -1,
    frame = 0,
    entrance = 1,
    introStart,
    lastPosition;
  let playing = false,
    tween = null,
    dwell;
  const position = () => Math.max(0, Math.min(last, (scrollY - start) / step));
  const scroll = (value) => scrollTo({ top: start + value * step, behavior: "instant" });
  function stop() {
    playing = false;
    tween = null;
    clearTimeout(dwell);
    play.textContent = active === last ? "Replay" : "Play";
    if (active === 0 && !controls.hidden) {
      if (controls.contains(document.activeElement)) watch.focus({ preventScroll: true });
      controls.hidden = true;
    }
  }
  function go(to) {
    if (!enabled) return;
    const from = position();
    tween = { from, to, began: performance.now(), duration: 920 + 135 * Math.abs(to - from) };
    queue();
  }
  function toggle() {
    if (playing) return stop();
    playing = true;
    play.textContent = "Pause";
    go(active === last ? 0 : active + 1);
  }
  function select(index) {
    if (active === index) return;
    const returnFocus = active >= 0 && slides[active].contains(document.activeElement);
    active = index;
    slides.forEach((slide, i) => {
      slide.inert = index !== i;
    });
    controls.hidden = index === 0 && !playing;
    next.disabled = index === last;
    previous.disabled = index === 0;
    if (!playing) play.textContent = index === last ? "Replay" : "Play";
    if (returnFocus || (controls.hidden && controls.contains(document.activeElement))) {
      (controls.hidden ? watch : play).focus({ preventScroll: true });
    }
  }
  function render(p) {
    const index = Math.round(p);
    select(index);
    const delta = p - index;
    const current = slides[index];
    // A stopped scroll must always leave a readable chapter.
    current.style.opacity = 1 - 0.23 * ease((Math.abs(delta) - 0.25) * 4);
    current.style.transform = "translateY(" + -delta * 26 + "px)";

    const takeoff = ease((p - 5) / 1.3);
    const arrival = ease((p - 6.25) / 0.7);
    const approach = ease((p - 4) / 0.96) - ease((p - 5) / 0.8);
    // Tread travel = screen displacement minus the displacement of the road.
    const travel = width < 650 ? 0.022 : 0.038;
    const offset = width * ((entrance - 1) * 0.88 + travel * p + 0.84 * ease((p - 5) / 0.83));
    const distance = width * 0.56 * p;
    stripes.style.transform = "translateX(" + -(distance % (width * 0.08)) + "px)";
    bus.style.transform = "translateX(" + offset + "px)";
    const spin = "rotate(" + (offset + distance) / radius + "rad)";
    wheels.forEach((wheel) => {
      wheel.style.transform = spin;
    });
    trees.style.transform = "translateX(" + -8.7 * p + "%)";
    hills.style.transform = "translateX(" + -2.3 * p + "%)";
    campus.style.transform =
      "translateX(" + (-3 * p - 35 * approach) + "%) scale(" + (1 + 0.31 * approach) + ")";
    west.style.transform = "translateX(" + p * 5 + "%)";
    east.style.transform = "translateX(" + -p * 4 + "%)";
    sun.style.transform = "translateY(" + -p * 6 + "%)";
    plane.style.opacity = ease((p - 5.18) * 4) * (1 - arrival);
    plane.style.transform =
      "translate(" +
      width * (-0.38 + (width < 650 ? 0.76 : 0.93) * takeoff + 0.76 * arrival) +
      "px," +
      -height * (0.11 * takeoff + 0.09 * arrival) +
      "px) rotate(" +
      (-13 * takeoff + 10 * arrival) +
      "deg)";
    cap.style.opacity = arrival;
    cap.style.transform = "translateY(" + (1 - arrival) * 40 + "%)";
  }
  function tick(time) {
    frame = 0;
    if (!enabled) return;
    if (tween) {
      const t = (time - tween.began) / tween.duration;
      scroll(tween.from + (tween.to - tween.from) * ease(t));
      if (t >= 1) {
        const destination = tween.to;
        tween = null;
        if (playing && destination === last) stop();
        if (playing) dwell = setTimeout(() => go(destination + 1), 3900);
      }
    }
    if (entrance < 1) entrance = ease((time - introStart) / 1450);
    const p = position();
    if (p !== lastPosition || entrance < 1 || lastPosition === undefined) render(p);
    lastPosition = entrance < 1 ? undefined : p;
    if (tween || entrance < 1) queue();
  }
  function queue() {
    if (enabled && !frame) frame = requestAnimationFrame(tick);
  }
  function layout() {
    const old = enabled ? position() : 0;
    const inside = enabled && scrollY > start && scrollY <= start + last * step;
    const reading =
      !enabled && root.dataset.ready && scrollY > 0
        ? slides.findIndex((slide) => slide.getBoundingClientRect().bottom > header.offsetHeight)
        : -1;
    const top = header.offsetHeight;
    width = root.clientWidth;
    height = innerHeight - top;
    step = Math.max(360, Math.round(height * 0.72));
    start = root.offsetTop - top;
    const motion = !reduce.matches && height >= (width <= 620 ? 500 : 530);
    stop();
    enabled = motion;
    document.documentElement.style.setProperty("--top", top + "px");
    root.style.setProperty("--stage-height", height + "px");
    root.style.setProperty("--distance", last * step + "px");
    root.classList.toggle("is-moving", enabled);
    watch.querySelector("span").textContent = enabled ? "Watch How It Works" : "View the journey";
    if (!enabled) {
      controls.hidden = true;
      active = -1;
      entrance = 1;
      slides.forEach((slide) => {
        slide.inert = false;
        slide.removeAttribute("style");
      });
      root.querySelectorAll(".hm-art [style]").forEach((el) => el.removeAttribute("style"));
      if (inside) slides[Math.round(old)].scrollIntoView({ behavior: "instant" });
      return;
    }
    radius = (bus.getBoundingClientRect().width * 35) / 600;
    if (inside) scroll(old);
    else if (reading >= 0) scroll(reading);
    if (!root.dataset.ready && scrollY < 2) {
      introStart = performance.now();
      entrance = 0;
    }
    lastPosition = undefined;
    render(position());
    queue();
  }
  watch.addEventListener("click", (event) => {
    if (!enabled) return;
    event.preventDefault();
    toggle();
    controls.hidden = false;
    play.focus({ preventScroll: true });
  });
  play.addEventListener("click", toggle);
  previous.addEventListener("click", () => {
    stop();
    go(Math.max(0, active - 1));
  });
  next.addEventListener("click", () => {
    stop();
    go(Math.min(last, active + 1));
  });
  document.querySelectorAll("a:not(#watch)").forEach((link) => link.addEventListener("click", stop));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  document.addEventListener("keydown", (event) => {
    if (
      ["Escape", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(
        event.key,
      ) &&
      !(event.key === " " && event.target.matches("button"))
    )
      stop();
  });
  for (const type of ["wheel", "touchstart", "pointerdown"]) {
    addEventListener(
      type,
      (event) => {
        if (type === "wheel" || !controls.contains(event.target)) stop();
      },
      { passive: true },
    );
  }
  addEventListener(
    "scroll",
    () => {
      if (!enabled) return;
      if (scrollY > start + last * step + height) {
        if (playing) stop();
        entrance = 1;
      }
      if (lastPosition !== position()) queue();
    },
    { passive: true },
  );
  addEventListener("resize", layout);
  reduce.addEventListener("change", layout);
  if ("IntersectionObserver" in window) {
    const back = document.getElementById("backToTop");
    new IntersectionObserver(([entry]) => {
      back.classList.toggle("over-story", entry.intersectionRatio >= 0.04);
    }, { threshold: 0.04 }).observe(root);
  }
  layout();
  root.dataset.ready = "true";
})();
