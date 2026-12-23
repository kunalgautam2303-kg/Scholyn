(() => {
  // Dedicated page requests are owned by directory.js, including guide deep links.
  if (document.body.classList.contains("directory")) return;
  const $ = (id) => document.getElementById(id);
  document.body.replaceChildren($("general-view").content.cloneNode(true));
  const params = new URLSearchParams(location.search);
  const kinds = {
    Skill: "Skills",
    Career: "Careers",
    Course: "Courses",
    Exam: "Exams",
    Institution: "Colleges & Universities",
    Guide: "Counsellor guides",
  };
  const norm = (s) => s.toLowerCase().replace(/[.\-]/g, "").trim();
  const make = (type, text, cls = "") =>
    Object.assign(document.createElement(type), { textContent: text, className: cls });
  const link = (text, href) => Object.assign(make("a", text), { href });
  const list = $("list"),
    query = $("query"),
    status = $("status"),
    guide = $("guide");
  const address = (values) => "?" + new URLSearchParams(values);
  let rows = [],
    limit = 6;
  let filter = Object.hasOwn(kinds, params.get("type")) ? params.get("type") : "";
  const institutions = ["College", "University", "Institute"];
  const searchState = () => ({ q:query.value.trim(), type:filter });
  let skills = [], resources = [];
  query.value = (params.get("q") || "").slice(0, 100);
  function render() {
    const q = query.value.trim(),
      phrase = norm(q);
    const words = phrase.split(/\s+/);
    let count = 0,
      more = false;
    list.replaceChildren();
    const context = $("context");
    context.replaceChildren();
    const heading = document.querySelector(".intro h1");
    heading.textContent = kinds[filter] || "Explore your options";
    document.title = heading.textContent + " | Scholyn";
    document.querySelector(".intro p").textContent = ({
      Institution:"Search by name, city or state. Check the campus, affiliation and degree-awarding body before you apply.",
      Exam:"Find an entrance exam and check the latest dates with the exam authority.",
      Course:"Explore academic programmes or choose a short course to learn a new skill.",
      Career:"Explore the work, study routes and skills behind each career.",
      Skill:"Try practical activities and find related courses and careers.",
      Guide:"Read advice on choosing subjects, courses and careers."
    })[filter] || "Start with a skill, subject, career or city to see related options.";
    const options = make("nav");
    options.setAttribute("aria-label", "Related options");
    if (filter === "Course") options.append(link("Academic programs","?type=Course"),link("Online / Short Courses","../skills/?view=courses"),link("Check official course sources","../course-sources/"+(q?address({q}):"")));
    if (filter === "Exam") {
      context.append(make("h2", "Official preparation resources"));
      for (const r of resources.filter(r => r.kind === "exam")) options.append(link(r.title,r.url));
    }
    if (filter === "Skill" || filter === "Career") options.append(link("Browse skills and practice activities","../skills/"));
    if (options.childElementCount) context.append(options);
    for (const [key, label] of Object.entries(kinds)) {
      if (filter && filter !== key) continue;
      let matches = rows.filter(
        ([kind, title, , terms]) =>
          (kind === key || (key === "Institution" && institutions.includes(kind))) &&
          words.every((term) => norm(title + " " + terms).includes(term)),
      );
      if (!matches.length) continue;
      const rank = ([, title]) =>
        norm(title) === phrase
          ? 0
          : norm(title).startsWith(phrase)
            ? 1
            : norm(title).includes(phrase)
              ? 2
              : 3;
      matches.sort((a, b) => rank(a) - rank(b) || a[1].localeCompare(b[1], "en"));
      if (key === "Course" && window.scholynDirectoryData?.courseResultGroups)
        matches = window.scholynDirectoryData.courseResultGroups(matches);
      count += matches.length;
      more ||= matches.length > limit;
      const grid = make("div", "", "results");
      list.append(make("h2", label + " · " + matches.length), grid);
      for (const [kind, title, path, terms] of matches.slice(0, limit)) {
        const destination = institutions.includes(kind) ? "../universities/#/" + path.slice(0,-1) :
          kind === "Skill" || kind === "Guide" || path === "pathways/" ? "../" + path : address({ ...searchState(), read: path });
        const a = link("", destination);
        a.append(make("small", kind + " ↗"), make("strong", title));
        if (kind === "Course") {
          const pair = window.scholynDirectoryData?.courseGuideExamples(path.split("/")[1]) || [];
          if (pair.length && pair.every(item=>rows.some(row=>row[2]==="courses/"+item.id+"/")))
            a.append(make("span","Two reviewed programme guides"));
        }
        if (kind === "College" || kind === "University" || kind === "Institute")
          a.append(make("span", terms.split(" · ").slice(0,3).join(" · ")));
        grid.append(a);
      }
    }
    status.textContent = count
      ? count + " results" + (q ? " for “" + q + "”" : "")
      : "No matches. Try architecture, design, Delhi or a shorter spelling.";
    if (!count) list.append(link("Clear search and filters", "./"));
    $("more").hidden = !more;
    for (const button of $("choices").children) button.setAttribute("aria-pressed", button.value === filter);
  }
  function update() {
    limit = 6;
    history.replaceState(null, "", address(searchState()));
    render();
  }
  async function read(row) {
    const [kind, title, path, terms] = row;
    $("search").hidden = true;
    document.querySelector(".intro").hidden = true;
    guide.hidden = false;
    const back = link("← Search results", address(searchState()));
    guide.append(back, make("p", kind, "tag"), make("h1", title));
    document.title = title + " | Scholyn";
    const nav = make("nav", "");
    nav.setAttribute("aria-label", "Next steps");
    const planner = kind === "Course" ? "../pathways/?course=" + path.split("/")[1] : "../pathways/";
    nav.append(
      link("Check subjects", planner),
      link("Compare costs", planner + "#compare"),
      link("Prepare family brief", planner + "#brief"),
    );
    guide.append(nav);
    if (kind === "Course") {
      const alternatives=(window.scholynDirectoryData?.courseGuideExamples(path.split("/")[1]) || [])
        .filter(item=>rows.some(row=>row[2]==="courses/"+item.id+"/"));
      if (alternatives.length>1) {
        const choices=make("div","","notice");
        choices.append(make("strong","Reviewed programme examples"),make("p","Entry requirements and curriculum can differ. Read the specific programme guide."));
        const links=make("nav");
        links.setAttribute("aria-label","Reviewed programme examples");
        for(const item of alternatives) {
          const route="courses/"+item.id+"/";
          if (route!==path) links.append(link(item.label,address({...searchState(),read:route})));
          else links.append(make("span",item.label+" · Current guide"));
        }
        choices.append(links);
        guide.append(choices);
      }
    }
    const linked = skills.filter(s => s.careers.some(id => path === "careers/" + id + "/")
      || path === "courses/" + s.program + "/" || path === "exams/" + s.exam + "/");
    if (linked.length) {
      const box = make("div","","notice");
      box.append(make("strong","Related skills and study options"),make("p","Explore these suggestions and check the current entry requirements for each programme."));
      const links = make("nav");
      links.setAttribute("aria-label","Skills and routes");
      for (const s of linked) links.append(link(s.title,"../skills/?skill="+s.id));
      const paths = new Set(linked.flatMap(s => ["courses/"+s.program+"/","exams/"+s.exam+"/"]));
      for (const [,label,route] of rows) if (route !== path && paths.has(route)) links.append(link(label,address({read:route})));
      box.append(links);
      guide.append(box);
    }
    if (kind === "Exam") {
      const official = make("nav");
      official.setAttribute("aria-label","Official exam preparation");
      for(const r of resources.filter(r=>r.kind==="exam")) {
        if ((r.source==="upsc" && /upsc|civil-services|cds|nda/.test(path)) ||
            (r.source==="ssc" && path.includes("ssc-")) ||
            (r.source==="nta" && (r.url.includes("neet.") ? path.includes("neet-ug") : /jee-main|cuet|neet-ug/.test(path)))) official.append(link(r.title,r.url));
      }
      guide.append(official);
    }
    if (["careers/architect/", "exams/nata/"].includes(path)) {
      const next = make("div", "", "notice");
      next.append(
        make("strong", "Interested in designing buildings? "),
        link("Check B.Arch subjects", "../pathways/"),
        document.createTextNode(" · "),
        link("Compare NATA with JEE Paper 2", "../compare/jee-paper-2-vs-nata/"),
      );
      guide.append(next);
    }
    status.textContent = "Opening guide…";
    const response = await fetch("../" + path);
    if (!response.ok) throw Error();
    // Read editorial text only. Never mount the fetched markup, event handlers or scripts.
    const doc = new DOMParser().parseFromString(await response.text(), "text/html");
    const main = doc.querySelector("main");
    if (!main) throw Error();
    const reviewed = main.querySelector("time")?.textContent;
    guide.append(
      make(
        "p",
        reviewed ? "Last reviewed " + reviewed : "Review date unavailable. Check the source before deciding.",
        "helper",
      ),
    );
    const sources = new Set();
    for (const el of main.querySelectorAll(
      "section h2,section h3,section p,section li,section summary,section tr,section a[href]",
    )) {
      if (el.closest("aside,nav,form,#courseGovernmentInstitutions")) continue;
      const text = el.textContent.trim().replace(/\s+/g, " ");
      if (!text) continue;
      if (el.matches("a")) {
        const href = el.getAttribute("href");
        if (!/^https:\/\//i.test(href) || sources.has(href)) continue;
        sources.add(href);
        const p = make("p", "");
        p.append(link(text + " ↗", href));
        guide.append(p);
      } else if (!el.querySelector("p,ul,ol") && !el.closest(".seo-source li")) {
        guide.append(
          make(
            el.matches("h2,h3") ? "h2" : el.matches("summary") ? "strong" : "p",
            el.matches("tr") ? [...el.cells].map((c) => c.textContent).join(" · ") : text,
          ),
        );
      }
    }
    if (!sources.size)
      guide.append(make("p", "Confirm the current notice with the relevant institution or authority."));
    guide.append(link("Return to search", back.href));
    status.textContent = "";
  }
  async function init() {
    const res = await fetch("../assets/discovery.json");
    if (!res.ok) throw Error();
    const today = new Date().toISOString().slice(0, 10);
    rows = (await res.json()).filter(
      ([kind, , path, , due]) =>
        /^(?:(?:careers|courses|exams)\/[\w-]+\/|counselor-library\/#module-[IVX]+|pathways\/)$/.test(
          path,
        ) &&
        (kind === "Guide" || due >= today),
    );
    if (!rows.length) throw Error();
    const campuses = await fetch("../assets/directory-institutions.json")
      .then(r => r.ok ? r.json() : []).catch(() => []);
    for (const r of campuses) {
      rows.push([r.kind, r.name, "universities/"+r.id+"/",
        [r.shortName,r.city,r.state,...r.streams,...r.programmes].join(" · ")]);
    }
    const library = await fetch("../assets/skills.json").then(r => r.json()).catch(() => null);
    if (library) {
      ({skills, resources} = library);
      for (const s of skills) rows.push(["Skill",s.title,"skills/?skill="+s.id,s.topic+" "+s.task+" "+s.careers.join(" ")]);
    }
    const row = rows.find((r) => r[2] === params.get("read"));
    if (row && row[0] !== "Skill" && !row[2].includes("#") && row[2] !== "pathways/") return read(row);
    for (const [key, label] of Object.entries({ "": "All", ...kinds })) {
      const button = make("button", label);
      button.type = "button";
      button.value = key;
      button.onclick = () => {
        if (["Career","Course","Exam","Institution"].includes(key)) {
          location.href = key === "Institution" ? "../universities/" + address({q:query.value.trim()}) : address({type:key});
          return;
        }
        filter = key;
        update();
      };
      $("choices").append(button);
    }
    if (matchMedia("(max-width:600px)").matches && !filter) $("filters").open = false;
    $("search").onsubmit = (e) => {
      e.preventDefault();
      update();
      status.scrollIntoView({ block: "nearest" });
    };
    query.oninput = update;
    $("more").onclick = () => {
      limit += 12;
      render();
    };
    render();
    if (params.has("read"))
      status.textContent = "This guide needs review or could not be found. Choose another option below.";
  }
  init().catch(() => {
    status.textContent = "This guide or library could not load. ";
    status.append(
      link("Try again", location.href),
      document.createTextNode(" · "),
      link("Return home", "../"),
    );
  });
})();
