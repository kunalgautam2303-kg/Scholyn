(() => {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const kinds = {
    Career: "Careers",
    Course: "Courses",
    Exam: "Exams",
    College: "Colleges",
    University: "Universities & institutes",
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
  query.value = (params.get("q") || "").slice(0, 100);
  function render() {
    const q = query.value.trim(),
      phrase = norm(q);
    const words = phrase.split(/\s+/);
    let count = 0,
      more = false;
    list.replaceChildren();
    for (const [key, label] of Object.entries(kinds)) {
      if (filter && filter !== key) continue;
      const matches = rows.filter(
        ([kind, title, , terms]) =>
          (kind === key || (key === "University" && kind === "Institute")) &&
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
      count += matches.length;
      more ||= matches.length > limit;
      const grid = make("div", "", "results");
      list.append(make("h2", label + " · " + matches.length), grid);
      for (const [kind, title, path, terms] of matches.slice(0, limit)) {
        const destination =
          kind === "Guide" || path === "pathways/" ? "../" + path : address({ q, type: filter, read: path });
        const a = link("", destination);
        a.append(make("small", kind + " ↗"), make("strong", title));
        if (kind === "College" || kind === "University" || kind === "Institute")
          a.append(make("span", terms));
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
    history.replaceState(null, "", address({ q: query.value.trim(), type: filter }));
    render();
  }
  async function read(row) {
    const [kind, title, path, terms] = row;
    $("search").hidden = true;
    document.querySelector(".intro").hidden = true;
    guide.hidden = false;
    const back = link("← Search results", address({ q: query.value, type: filter }));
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
    if (["College", "University", "Institute"].includes(kind))
      guide.append(
        make(
          "p",
          terms +
            ". Verify the awarding body, campus, programme and current fee notice before applying. Fees not verified here.",
          "notice",
        ),
      );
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
        /^(?:(?:careers|courses|exams|universities)\/[\w-]+\/|counselor-library\/#module-[IVX]+|pathways\/)$/.test(
          path,
        ) &&
        (kind === "Guide" || due >= today || (!due && path.startsWith("universities/"))),
    );
    if (!rows.length) throw Error();
    const row = rows.find((r) => r[2] === params.get("read"));
    if (row && !row[2].includes("#") && row[2] !== "pathways/") return read(row);
    for (const [key, label] of Object.entries({ "": "All", ...kinds })) {
      const button = make("button", label);
      button.type = "button";
      button.value = key;
      button.onclick = () => {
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
