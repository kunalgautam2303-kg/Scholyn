/* Headline decode animation. The fixed phrase never moves. */
(() => {
  "use strict";
  const title = document.querySelector(".hm-rotating");
  const word = title?.querySelector(".hm-word-live");
  const toggle = document.querySelector(".motion-toggle");
  if (!word || !toggle) return;
  const words = [...title.querySelectorAll(".hm-word-measure")].map(el => el.textContent.trim());
  if (words.length < 2) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const symbols = "_-/!?+";
  const HOLD = 2200, DECODE = 880, FRAME = 55;
  let index = 0, timer = 0, paused = false, generation = 0;
  function clear() {
    clearTimeout(timer);
    generation++;
  }
  function sync() {
    clear();
    word.textContent = words[index];
    toggle.hidden = reduce.matches;
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.setAttribute("aria-label", paused ? "Resume rotating headline" : "Pause rotating headline");
    toggle.textContent = paused ? "▶" : "Ⅱ";
    if (reduce.matches || paused || document.hidden) return;
    const token = generation;
    timer = setTimeout(() => decode(token), HOLD);
  }
  function decode(token) {
    const next = (index + 1) % words.length;
    const previous = words[index];
    const target = words[next];
    const started = performance.now();
    function frame() {
      if (token !== generation) return;
      const p = Math.min(1, (performance.now() - started) / DECODE);
      if (p >= 1) {
        index = next;
        sync();
        return;
      }
      const length = Math.max(previous.length, target.length);
      const reveal = Math.floor(Math.max(0, (p - 0.15) / 0.85) * target.length);
      let text = "";
      for (let i = 0; i < length; i++) {
        if (i < reveal) text += target[i];
        else if (p > 0.65 && i >= target.length) continue;
        else if (p < 0.2 && i / length > p * 5 && previous[i]) text += previous[i];
        else text += symbols[Math.floor(Math.random() * symbols.length)];
      }
      word.textContent = text;
      timer = setTimeout(frame, FRAME);
    }
    frame();
  }
  toggle.addEventListener("click", () => { paused = !paused; sync(); });
  reduce.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();
})();
