(() => {
  const input = document.getElementById("journey-query");
  const list = document.getElementById("suggestions");
  if (!input || !list) return;
  let data;
  async function suggest() {
    if (!input.value.trim()) {
      list.replaceChildren();
      return;
    }
    try {
      data ??= Promise.all([
        fetch("assets/discovery.json").then(r => r.json()),
        fetch("assets/directory-institutions.json").then(r=>r.json()).catch(()=>[]),
        fetch("assets/skills.json").then(r => r.json()).catch(() => ({skills:[]}))
      ]).then(([rows, campuses, {skills}]) => [
        ...campuses.map(r=>[r.kind,r.name,r.id,[r.shortName,r.city,r.state,...r.streams,...r.programmes].join(" ")]),
        ...skills.map(s => ["Skill",s.title,s.id,s.topic + " " + s.task]), ...rows
      ]);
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
