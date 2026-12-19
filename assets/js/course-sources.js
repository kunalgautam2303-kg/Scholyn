(async () => {
  "use strict";
  const search = document.getElementById("lookup");
  const topic = document.getElementById("topic");
  const list = document.getElementById("evidence");
  const summary = document.getElementById("summary");
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const normal = value => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  try {
    const response = await fetch("../assets/course-sources.json");
    if (!response.ok) throw Error();
    const { checked, authorities, reviews } = await response.json();
    const dateLabel = date => new Date(date).toLocaleDateString("en-IN", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
    });
    const hasRechecks = reviews.some(row => row.evidence.access === "recheck");
    const firstCheck = dateLabel(checked);
    const lastCheck = dateLabel(reviews.reduce((latest, row) =>
      row.evidence.checked > latest ? row.evidence.checked : latest, checked));
    const dates = firstCheck === lastCheck ? firstCheck : firstCheck + " to " + lastCheck;
    const params = new URLSearchParams(location.search);
    search.value = (params.get("q") || "").slice(0, 100);
    topic.value = params.get("topic") || "";
    if (topic.selectedIndex < 0) topic.value = "";
    function render() {
      const words = search.value.trim().split(/\s+/).map(normal);
      list.replaceChildren();
      for (const row of reviews) {
        const {label, url, text, access} = row.evidence;
        if (topic.value === "recheck" ? access !== "recheck" : topic.value && row.topic !== topic.value) continue;
        const sources = row.sources.map(key => authorities[key]);
        sources.push([label, url]);
        const terms = normal([row.title, row.courseId, row.finding, text, row.check, ...sources.map(s => s[0])].join(" "));
        if (!words.every(word => terms.includes(word))) continue;
        const card = document.createElement("article");
        const heading = make("h2",row.title);
        heading.id = row.courseId;
        card.setAttribute("aria-labelledby",heading.id);
        const check = make("p", row.check);
        check.className = "notice";
        const links = document.createElement("nav");
        links.setAttribute("aria-label",row.title+" sources");
        for(const [name,url] of sources) links.append(Object.assign(make("a",name+" ↗"),{href:url}));
        if (row.topic === "discrepancy") card.append(make("small","Official sources differ"));
        card.append(heading, make("p",row.finding), make("p",text), check, links);
        if (access === "recheck") {
          card.append(make("p", "Our automated check could not open " + label +
            ". If the link fails, request the document from the institution."));
        }
        const direct = make("a", "Link to this programme");
        direct.href = "?" + new URLSearchParams({q:row.courseId});
        card.append(direct);
        list.append(card);
      }
      const count = list.childElementCount;
      if (!hasRechecks && topic.value === "recheck") {
        summary.textContent = "No programme links are flagged for rechecking. Clear filters to see all programmes.";
        return;
      }
      summary.textContent = count ? count+" of "+reviews.length+" programmes · Sources checked "+dates :
        "No matching sources. Try a shorter course name or clear the filters.";
    }
    function update() {
      const query = new URLSearchParams();
      if (search.value) query.set("q", search.value);
      if (topic.value) query.set("topic", topic.value);
      history.replaceState(null, "", location.pathname + (query.size ? "?" + query : ""));
      render();
    }
    search.addEventListener("input", update);
    topic.addEventListener("change", update);
    document.getElementById("clear").addEventListener("click", () => {
      search.value = topic.value = "";
      update();
      search.focus();
    });
    render();
  } catch {
    const retry=make("a","Try again");
    retry.href=location.href;
    summary.replaceChildren("Course sources could not be loaded. ",retry);
  }
})();
