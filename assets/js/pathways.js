(() => {
  const $ = (id) => document.getElementById(id);
  const cards = [0, 1, 2].map((i) => {
    const card = $("card").content.firstElementChild.cloneNode(true);
    const title = document.createElement("h3");
    title.textContent = "Option " + (i + 1);
    card.prepend(title);
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    $("choices").append(card);
    return card;
  });
  function resetDefaults() {
    cards.forEach((card, i) => (card.querySelector("select").selectedIndex = i === 2 ? 0 : i + 1));
    cards[1].querySelector("[name=backup]").checked = true;
  }
  function update() {
    const hindi = $("language").value === "hi",
      say = (a, b) => (hindi ? b : a);
    const diploma = $("route").selectedIndex === 1;
    $("thirdWrap").hidden = $("physicsWrap").hidden = diploma;
    const covered =
      $("programme").value === "B.Arch" &&
      $("institution").value === "GGSIPU" &&
      $("year").value === "2026" &&
      new Date().toISOString().slice(0, 10) < "2027-01-01";
    const missing = [];
    if (!$("math").checked) missing.push(["Mathematics", "गणित"]);
    if (!diploma) {
      if (!$("physics").checked) missing.push(["Physics", "भौतिक विज्ञान"]);
      if (["", "other"].includes($("third").value))
        missing.push(["one listed additional subject", "सूची का एक अतिरिक्त विषय"]);
    }
    const result = !covered
      ? "Needs verification. Ask the institution for its programme notice for this year."
      : missing.length
        ? "Still to confirm — " + missing.map((r) => r[0]).join(", ") + "."
        : "Subject combination matches the published 2026 example. Admission is not guaranteed.";
    $("result").textContent = result;
    $("india").hidden = $("fund").selectedIndex === 2;
    $("abroad").hidden = $("fund").selectedIndex === 1;
    const brief = $("brief");
    brief.lang = hindi ? "hi" : "en";
    brief.replaceChildren();
    const add = (tag, text) => {
      const node = document.createElement(tag);
      node.textContent = text;
      brief.append(node);
    };
    add("small", "Scholyn · " + say("Family brief", "परिवार के लिए योजना"));
    add("h2", say("Our next step", "हमारा अगला कदम"));
    add("h3", [$("programme").value, $("institution").value, $("year").value, $("route").value].join(" · "));
    add(
      "p",
      say(
        result,
        !covered
          ? "इस वर्ष के लिए संस्थान से प्रवेश नियमों की पुष्टि करें।"
          : missing.length
            ? "इन विषयों की पुष्टि करें — " + missing.map((r) => r[1]).join(", ")
            : "विषय 2026 की शर्त से मेल खाते हैं। प्रवेश की गारंटी नहीं है।",
      ),
    );
    if (covered) {
      add(
        "p",
        say(
          diploma
            ? "Diploma route requires compulsory Mathematics."
            : "10+2 requires compulsory Physics and Mathematics plus one approved subject.",
          "" +
            (diploma
              ? "डिप्लोमा में गणित अनिवार्य है।"
              : "कक्षा 12 में भौतिक विज्ञान और गणित अनिवार्य हैं। साथ में एक मान्य विषय चाहिए।"),
        ) +
          " " +
          say(
            "Pass with at least 45% overall and qualify NATA 2026.",
            "कुल कम से कम 45% अंक से पास होना और NATA 2026 उत्तीर्ण करना ज़रूरी है।",
          ),
      );
      add("p", say("Checked 15 Dec 2026", "15 दिसंबर 2026 को जाँचा गया") + " · GGSIPU §100 · NATA §5.2");
      for (const a of document.querySelectorAll("#subjects details a"))
        brief.append(a.cloneNode(true), document.createTextNode("  "));
    }
    const currency = $("currency").value;
    const money = (n) =>
      new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
    add("h3", say("Budget", "खर्च") + " · " + $("budget").value + " · " + currency);
    let backup = false;
    for (const card of cards) {
      const get = (sel) => card.querySelector(sel);
      const name = get(".course").value;
      const fields = [".fees", ".living", ".years"].map(get);
      const radio = get("[name=backup]");
      radio.disabled = !name;
      if (!name) radio.checked = false;
      fields.forEach((el) => (el.disabled = !name));
      const known = fields.every((el) => el.value !== "" && el.validity.valid);
      const [fees, living, years] = fields.map((el) => el.valueAsNumber);
      const total = known ? money((fees + living) * years) : "";
      const requirement =
        name === "B.Arch" && $("programme").value === name
          ? result
          : "Check the institution’s subject and entrance rules.";
      get(".requirement").textContent = name ? requirement : "";
      get(".total").textContent = !name
        ? ""
        : known
          ? "Estimated total " + total
          : "Cost unknown · check all three fields.";
      if (!name) continue;
      backup ||= radio.checked;
      const cost = known
        ? say(
            "Tuition " +
              money(fees) +
              " + living and travel " +
              money(living) +
              " per year × " +
              years +
              " years = " +
              total,
            "सालाना फीस " +
              money(fees) +
              " + रहना और यात्रा " +
              money(living) +
              " प्रति वर्ष × " +
              years +
              " साल = " +
              total,
          )
        : say("Cost to confirm", "खर्च की पुष्टि बाकी है");
      add("p", name + (radio.checked ? say(" (backup)", " (दूसरा विकल्प)") : "") + " — " + cost);
    }
    if (!backup) add("p", say("Choose a backup option.", "दूसरा विकल्प चुनें।"));
    add(
      "p",
      say(
        "Estimates use constant yearly costs before scholarships. Verify fees and entry requirements for each route.",
        "हर वर्ष का खर्च समान माना गया है। छात्रवृत्ति नहीं घटाई है। हर विकल्प की फीस और प्रवेश शर्तें जाँचें।",
      ),
    );
    add("h3", say("Ask the counsellor", "काउंसलर से पूछें"));
    add(
      "p",
      say(
        "Which subject and fee notices should we check before choosing a route?",
        "विकल्प चुनने से पहले विषय और फीस की कौन सी सूचनाएँ जाँचें?",
      ),
    );
    add(
      "p",
      say("Next meeting", "अगली बैठक") + " · " + ($("meeting").value || say("To arrange", "समय तय करना है")),
    );
  }
  // Only published slugs are accepted. Family inputs never travel in the URL.
  let requested = new URLSearchParams(location.search).get("course");
  const routeSelectors = cards.map((card) => card.querySelector(".course"));
  async function loadCourses() {
    const message = $("catalogue");
    message.textContent = "Loading course choices…";
    try {
      const response = await fetch("../assets/discovery.json");
      if (!response.ok) throw Error();
      const today = new Date().toISOString().slice(0, 10);
      const options = (await response.json()).filter(
        ([kind, , path, , due]) => kind === "Course" && /^courses\/[a-z0-9-]+\/$/.test(path) && due >= today,
      );
      options.sort((a, b) => a[1].localeCompare(b[1], "en"));
      const selected = options.find((row) => row[2] === "courses/" + requested + "/");
      for (const select of [$("programme"), ...routeSelectors]) {
        const group = document.createElement("optgroup");
        group.label = "Course guides";
        for (const [, name] of options) group.append(new Option(name, name));
        select.append(group);
      }
      if (requested && selected) {
        $("programme").value = selected[1];
        routeSelectors[0].value = selected[1];
        $("institution").selectedIndex = 1;
      }
      message.textContent =
        requested && !selected
          ? "This course needs review. Choose another option."
          : options.length + " published course guides, plus example study routes.";
      update();
    } catch {
      message.textContent = "The course list is unavailable. Example routes are still available.";
    }
  }
  resetDefaults();
  if (requested) {
    $("programme").selectedIndex = 3;
    $("institution").selectedIndex = 1;
    routeSelectors[0].value = "";
    cards[1].querySelector("[name=backup]").checked = false;
    routeSelectors[1].value = "";
  }
  $("plan").oninput = (event) => {
    requested = null;
    if (event.target.matches(".course")) {
      const group = event.target.closest(".choice");
      group.querySelectorAll('input[type="number"]').forEach((field) => (field.value = ""));
    }
    update();
  };
  $("plan").onsubmit = (e) => e.preventDefault();
  $("plan").onreset = () =>
    setTimeout(() => {
      requested = null;
      resetDefaults();
      update();
    }, 0);
  $("print").onclick = () => {
    update();
    window.print();
  };
  update();
  loadCourses();
})();
