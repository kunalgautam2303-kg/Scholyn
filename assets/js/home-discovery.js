(() => {
  const input = document.getElementById("journey-query");
  const list = document.getElementById("suggestions");
  const toggle = document.querySelector(".motion-toggle");
  const title = document.querySelector(".hm-rotating");
  toggle.hidden = false;
  toggle.onclick = () => {
    const paused = title.classList.toggle("paused");
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "▶" : "Ⅱ";
  };
  let data;
  async function suggest() {
    if (!input.value.trim()) {
      list.replaceChildren();
      return;
    }
    try {
      data ??= fetch("assets/discovery.json").then((r) => r.json());
      const catalogue = await data;
      const query = input.value.toLowerCase().trim();
      const today = new Date().toISOString().slice(0, 10);
      const counts = new Map();
      list.replaceChildren();
      if (!query) return;
      for (const [type, name, , tags, due] of catalogue) {
        const count = counts.get(type) || 0;
        if (count >= 2 || (due && due < today) || !(name + " " + tags).toLowerCase().includes(query))
          continue;
        counts.set(type, count + 1);
        list.append(new Option(type, name));
      }
    } catch {
      data = null;
    } // Native form submission still works if suggestions are unavailable.
  }
  input.addEventListener("input", suggest);
})();
