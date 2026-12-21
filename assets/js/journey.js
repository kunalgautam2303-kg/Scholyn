/* The document scroll position is the timeline. No canvas backing store or idle ticker. */
(() => {
  "use strict";
  const root = document.querySelector(".hm-journey");
  if (!root || root.dataset.ready) return;
  const find = (selector) => root.querySelector(selector);
  const slides = [...root.querySelectorAll(".hm-slide")];
  const last = slides.length - 1;
  const controls = find(".hm-controls");
  const heroFocus = find(".hm-hero .explore-link");
  const play = find("#play");
  const previous = find("#previous");
  const next = find("#next");
  const header = document.querySelector(".scholyn-public-header");
  const smallViewport = document.createElement("span");
  smallViewport.className = "hm-viewport-measure";
  smallViewport.hidden = false;
  smallViewport.setAttribute("aria-hidden", "true");
  root.append(smallViewport);
  let layoutTop;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const bus = find(".bus");
  const wheels = [...root.querySelectorAll(".wheel")];
  const plane = find(".plane");
  const stops = find(".stops");
  const shortcuts = [...stops.querySelectorAll("button")];
  const atlas = find(".atlas");
  const coach = find(".coach");
  const route = find(".route-map");
  const gates = find(".checkpoints");
  const airport = find(".airport");
  const runway = find(".runway");
  const lights = find(".lights");
  const mist = find(".mist");
  const sky = find(".flight-sky");
  const horizon = find(".flight-sky .cloud-bank");
  const clouds = find(".cloud-pass");
  const foreground = find(".cloud-pass .cloud-bank");
  const graduate = find(".graduate");
  const cap = find(".cap");
  const trees = find(".grove");
  const hills = find(".hills");
  const stripes = find(".markings");
  const west = find(".west");
  const east = find(".east");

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
      if (controls.contains(document.activeElement)) heroFocus.focus({ preventScroll: true });
      controls.hidden = true;
    }
  }
  function go(to) {
    if (!enabled) return;
    const from = position();
    const scenic = Math.min(from, to) < 2 || Math.max(from, to) > 5;
    const duration =
      Math.min(from, to) >= 6 ? 3500 : (scenic ? 1800 : 1000) + 180 * Math.abs(to - from);
    tween = { from, to, began: performance.now(), duration };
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
    stops.hidden = index < 2 || index > 5;
    shortcuts.forEach((button, i) => {
      if (i + 2 === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    controls.hidden = index === 0 && !playing;
    next.disabled = index === last;
    previous.disabled = index === 0;
    if (!playing) play.textContent = index === last ? "Replay" : "Play";
    if (
      returnFocus ||
      (stops.hidden && stops.contains(document.activeElement)) ||
      (controls.hidden && controls.contains(document.activeElement))
    ) {
      (controls.hidden ? heroFocus : play).focus({ preventScroll: true });
    }
  }
  // The bus and the road share an exact straight, circular bend and vertical exit.
  // Only measure on layout. The wheelbase and roof are independent of device pixel ratio.
  let axis, lane, bend, level, straight, arc, lead, spacing, compact, busWidth;
  function traceRoad() {
    compact = width <= 760;
    lane = coach.offsetHeight;
    axis = gates.offsetLeft;
    level = height * (compact ? 0.17 : 0.285);
    bend = Math.min(width * (compact ? 0.29 : 0.145), height * 0.245);
    straight = axis - bend;
    arc = (Math.PI * bend) / 2;
    lead = height * 0.59;
    spacing = height * 0.78;
    const d = `M-10 ${level} H${straight} a${bend} ${bend} 0 0 1 ${bend} ${bend} V${height * 2.4}`;
    route.querySelectorAll("path").forEach((line, i) => {
      line.setAttribute("d", d);
      line.setAttribute("stroke-width", [lane, lane * 0.89, Math.max(1.6, lane * 0.012)][i]);
      if (i === 2) line.setAttribute("stroke-dasharray", lane * 0.14 + " " + lane * 0.12);
    });
    [...gates.children].forEach(
      (gate, i) => (gate.style.top = lead + lane * 0.33 + i * spacing + "px"),
    );
  }
  function drive(p) {
    // At the first title, hold short of the bend. After it, the camera tracks the coach.
    const approach = straight * 0.72;
    const end = straight + arc + lead - level - bend;
    const travelled =
      p < 1
        ? -lane + (approach + lane) * clamp((p - 0.62) / 0.38)
        : approach + (end - approach) * clamp((p - 1) / 0.65);
    const angle = (clamp((travelled - straight) / arc) * Math.PI) / 2;
    const x = Math.min(straight, travelled) + bend * Math.sin(angle);
    const y = level + bend * (1 - Math.cos(angle)) + Math.max(0, travelled - straight - arc);
    coach.style.transform = `translate(${x}px,${y}px) rotate(${angle - Math.PI / 2}rad)`;
    const pan = Math.max(0, p - 1.65) * spacing;
    // Loop a single dash once the curved section has scrolled out of view.
    const offset = pan < height ? pan : height + ((pan - height) % (lane * 0.26));
    route.style.transform = `translateY(${-offset}px)`;
    gates.style.transform = `translateY(${(2 - p) * spacing}px)`;
    gates.style.opacity = ease((p - 1.65) / 0.26);
  }
  function landscape(p) {
    const final = p >= 6.3;
    const approach = ease(p / 0.5);
    const zoom = final ? 0 : ease((p - 0.25) / 0.35);
    const scale = final ? Math.min(1, (0.32 * width) / busWidth) : 1 + zoom * (compact ? 0.6 : 1.35);
    const offset = final
      ? width * (-0.27 - 0.65 * (1 - ease((p - 6.48) / 0.46)))
      : width * ((entrance - 1) * 0.68 - (compact ? 0.145 : 0.224) * (1 - approach));
    const distance = width * (final ? 0 : 0.11 * approach);
    stripes.style.transform = "translateX(" + -(distance % (width * 0.08)) + "px)";
    bus.style.transform = `translateX(${offset}px) scale(${scale})`;
    const spin = "rotate(" + (offset + distance) / (final ? radius * scale : radius) + "rad)";
    wheels.forEach((wheel) => (wheel.style.transform = spin));
    trees.style.transform = "translateX(" + -5 * approach + "%)";
    hills.style.transform = "translateX(" + -1.6 * approach + "%)";
    west.style.transform = "translateX(" + approach * 25 + "%)";
    east.style.transform = "translateX(" + -approach * 20 + "%)";
    const arrival = ease((p - 6.42) / 0.32);
    graduate.style.opacity = arrival;
    cap.style.opacity = arrival;
    const toss = clamp((p - 6.65) / 0.35);
    cap.style.transform = `translate(${toss * 37}%,${-Math.sin(Math.PI * toss) * 74 - 55 * toss}%) rotate(${toss * 21}deg)`;
  }
  function fly(p) {
    const climb = ease((p - 6) / 0.4);
    const through = ease((p - 6.34) / 0.28);
    const reveal = ease((p - 6.68) / 0.28);
    const advance = ease((p - 6.03) / 0.29);
    sky.style.opacity = ease((p - 6.03) / 0.22);
    horizon.style.transform = `translate(${6 * (1 - climb)}%,${(1 - climb) * 65}%)`;
    const center = (axis - width / 2) * climb;
    const altitude = height * (0.8 * (1 - ease((p - 5.42) / 0.58)) - 0.19 * climb - 0.65 * through);
    plane.style.transform = `translate(${-center}px,${altitude}px) scale(${1 + climb * 0.33 + through * 0.26})`;
    foreground.style.transform = `translate(${(advance + reveal) * 5}%,${100 - 100 * advance + 75 * reveal}%)`;
  }
  function render(p) {
    // Time the chapter changes around the zoom, the bend and the cloud cover.
    const index = p < 0.37 ? 0 : p < 1.69 ? 1 : p >= 6 && p < 6.72 ? 6 : Math.round(p);
    select(index);
    const delta = p - index;
    const current = slides[index];
    let fade;
    if (index === 0) fade = 1 - ease((p - 0.12) / 0.24);
    else if (index === 1) fade = ease((p - 0.56) / 0.23) * (1 - ease((p - 1.31) / 0.28));
    else if (index <= 5) {
      const showStops = ease((p - 1.69) / 0.21) * (1 - ease((p - 5.1) / 0.33));
      stops.style.opacity = showStops;
      stops.style.visibility = showStops < 0.05 ? "hidden" : "";
      fade = showStops * (1 - 0.54 * ease((Math.abs(delta) - 0.31) / 0.19));
    } else if (index === 6) fade = ease((p - 5.5) / 0.29) * (1 - ease((p - 6.01) / 0.17));
    else fade = ease((p - 6.65) / 0.19);
    current.style.opacity = fade;
    current.style.visibility = fade < 0.05 ? "hidden" : "";
    current.style.transform = `translateY(${-delta * 28}px)`;
    const arrival = ease((p - 6.64) / 0.23);
    const boarding = ease((p - 5.18) / 0.37);
    // Retire the road once the runway covers it so it cannot bleed through the sky.
    atlas.style.opacity = p >= 5.6 ? 0 : ease((p - 0.37) / 0.25);
    landscape(p);
    drive(p);
    airport.style.opacity = boarding * (1 - arrival);
    clouds.style.opacity = ease((p - 6.04) / 0.15) * (1 - ease((p - 6.72) / 0.25));
    {
      runway.style.transform = `scaleX(${0.58 + boarding * 0.42})`;
      lights.style.transform = `translateY(${((Math.max(0, p - 5) * 0.7) % 0.1) * 100}%)`;
      fly(p);
    }
    mist.style.opacity = 0.76 * ease((p - 0.33) / 0.15) * (1 - ease((p - 0.48) / 0.16));
  }
  // A fast swipe can cross the entire flight in one frame. Limit only the
  // artwork's forward speed while the scene is pinned. Never intercept scroll.
  let lastTime = 0;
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
        if (playing) dwell = setTimeout(() => go(destination + 1), 2600);
      }
    }
    if (entrance < 1) entrance = ease((time - introStart) / 1450);
    const target = position();
    let p = target;
    if (!tween && Number.isFinite(lastPosition) && scrollY <= start + last * step + height * 0.2) {
      const elapsed = Math.min(40, Math.max(1, time - lastTime));
      const delta = target - lastPosition;
      const limit = elapsed / (lastPosition >= 5.8 && lastPosition < 7 ? 1250 : 420);
      p = lastPosition + Math.sign(delta) * Math.min(Math.abs(delta), limit);
    }
    lastTime = time;
    if (p !== lastPosition || entrance < 1 || lastPosition === undefined) render(p);
    lastPosition = entrance < 1 ? undefined : p;
    if (tween || entrance < 1 || p !== target) queue();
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
    const measuredWidth = root.clientWidth;
    const viewport = measuredWidth <= 760 ? smallViewport.offsetHeight || innerHeight : innerHeight;
    const measuredHeight = viewport - top;
    const motion = !reduce.matches && measuredHeight >= 380;
    // Mobile browser chrome should not restart the timeline or pause playback.
    if (root.dataset.ready && measuredWidth === width && measuredHeight === height &&
        top === layoutTop && enabled === motion) return;
    width = measuredWidth;
    height = measuredHeight;
    layoutTop = top;
    step = Math.max(320, Math.round(height * (width <= 760 ? 0.57 : 0.69)));
    start = root.getBoundingClientRect().top + scrollY - top;
    stop();
    enabled = motion;
    document.documentElement.style.setProperty("--top", top + "px");
    root.style.setProperty("--stage-height", height + "px");
    root.style.setProperty("--distance", last * step + "px");
    root.classList.toggle("is-moving", enabled);
    root.classList.toggle("is-open", enabled);
    if (!enabled) {
      controls.hidden = true;
      stops.hidden = true;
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
    busWidth = bus.offsetWidth;
    radius = (busWidth * 35) / 600;
    traceRoad();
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
  controls.querySelector("a").addEventListener("click", (event) => {
    event.preventDefault();
    stop();
    const options = document.getElementById("questions");
    options.focus({ preventScroll: true });
    options.scrollIntoView({ behavior: "instant" });
  });
  shortcuts.forEach((button, i) =>
    button.addEventListener("click", () => {
      stop();
      go(i + 2);
    }),
  );
  play.addEventListener("click", toggle);
  previous.addEventListener("click", () => {
    stop();
    go(Math.max(0, active - 1));
  });
  next.addEventListener("click", () => {
    stop();
    go(Math.min(last, active + 1));
  });
  document.querySelectorAll("a").forEach((link) => link.addEventListener("click", stop));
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
    new IntersectionObserver(
      ([entry]) => {
        back.classList.toggle("over-story", entry.intersectionRatio >= 0.04);
      },
      { threshold: 0.04 },
    ).observe(root);
  }
  layout();
  root.dataset.ready = "true";
})();
