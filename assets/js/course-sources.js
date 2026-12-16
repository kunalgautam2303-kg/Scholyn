(async () => {
  "use strict";
  const search = document.getElementById("lookup");
  const list = document.getElementById("evidence");
  const summary = document.getElementById("summary");
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const normal = value => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  try {
    const response = await fetch("../assets/course-sources.json");
    if (!response.ok) throw Error();
    const { checked, authorities, reviews } = await response.json();
    const checkedOn = new Date(checked).toLocaleDateString("en-IN", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
    });
    const params = new URLSearchParams(location.search);
    search.value = (params.get("q") || "").slice(0, 100);
    function render() {
      const words = search.value.trim().split(/\s+/).map(normal);
      list.replaceChildren();
      for (const row of reviews) {
        const sources = row.sources.map(key => authorities[key]);
        const terms = normal([row.title, row.courseId, row.finding, ...sources.map(s => s[0])].join(" "));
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
        card.append(heading,make("p",row.finding),check,links);
        list.append(card);
      }
      const count = list.childElementCount;
      summary.textContent = count ? count+" of "+reviews.length+" programmes · Sources checked "+checkedOn :
        "No matching sources. Try a shorter course name or clear the search.";
    }
    search.addEventListener("input", () => {
      history.replaceState(null, "", search.value ? "?"+new URLSearchParams({q:search.value}) : location.pathname);
      render();
    });
    render();
  } catch {
    const retry=make("a","Try again");
    retry.href=location.href;
    summary.replaceChildren("Course sources could not be loaded. ",retry);
  }
})();
