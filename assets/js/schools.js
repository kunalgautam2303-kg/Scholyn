(() => {
  const $ = (id) => document.getElementById(id);
  const today = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(
    new Date(),
  );
  const sample = () => [
    {
      name: "Student A",
      grade: "10 A",
      goal: "Compare architecture and design.",
      focus: "Compare a shortlist",
    },
    {
      name: "Student B",
      grade: "10 A",
      goal: "Check the published subject requirements.",
      focus: "Check subjects",
      permission: true,
      attendance: "Attended",
      feedback: "More help needed",
    },
    {
      name: "Student C",
      grade: "12 B",
      goal: "Compare travel and hostel costs.",
      focus: "Review costs",
      permission: true,
      attendance: "Attended",
      feedback: "Clear next step",
      source: true,
      briefReady: true,
    },
  ];
  let cases = sample(),
    active = cases[0],
    report = [];
  const controls = ["focus", "attendance", "date", "feedback", "source", "briefReady"];
  const cohort = () => cases.filter((c) => !$("grade").selectedIndex || c.grade === $("grade").value);
  function summarize() {
    const group = cohort();
    const count = (fn) => group.filter(fn).length;
    const attended = count((c) => c.attendance === "Attended");
    const metrics = [
      ["Students", group.length],
      ["Attended", attended],
      ["Absent", count((c) => c.attendance === "Absent")],
      ["Attendance pending", count((c) => !c.attendance || c.attendance === "Pending")],
      ["Sources to check", count((c) => !c.source)],
      ["Briefs ready", count((c) => c.briefReady)],
      ["Follow-ups scheduled", count((c) => c.date)],
      ["More help needed", count((c) => c.feedback === "More help needed")],
      ["Feedback received", count((c) => c.feedback && c.feedback !== "Pending")],
    ];
    $("scope").textContent = $("grade").value + " · Career sessions";
    $("asof").textContent = today + " · One latest sample per student";
    $("metrics").replaceChildren();
    for (const [label, value] of metrics) {
      const el = document.createElement("div"),
        n = document.createElement("strong");
      el.className = "metric";
      n.textContent = value;
      el.append(n, label);
      $("metrics").append(el);
    }
    $("gaps").textContent =
      "Review before sharing — " +
      (attended - metrics[8][1]) +
      " attended without feedback, " +
      count((c) => c.feedback === "More help needed" && !c.date) +
      " requesting help without a meeting and " +
      count((c) => !c.permission) +
      " awaiting permission.";
    report = [
      ["Fictional demo", today, $("grade").value],
      ...metrics,
      [$("gaps").textContent.replaceAll(",", " /")],
    ];
  }
  function draw() {
    $("queue").replaceChildren();
    for (const person of cohort()) {
      const b = document.createElement("button");
      b.textContent = person.name + " · " + person.grade + " · " + (person.attendance || "Pending");
      b.setAttribute("aria-pressed", person === active);
      b.onclick = () => {
        active = person;
        draw();
      };
      $("queue").append(b);
    }
    $("student").textContent = active.name + " · " + active.grade;
    $("goal").textContent = active.goal;
    $("saved").textContent = "";
    $("permission").checked = !!active.permission;
    $("record").disabled = !active.permission;
    for (const id of controls) {
      const el = $(id);
      if (el.type === "checkbox") el.checked = !!active[id];
      else el.value = active[id] ?? el.options?.[0].value ?? "";
    }
    summarize();
  }
  $("grade").onchange = () => {
    active = cohort()[0];
    draw();
  };
  $("permission").onchange = () => {
    if (!$("permission").checked) {
      Object.assign(
        active,
        sample().find((c) => c.name === active.name),
        {
          permission: false,
          date: "",
          attendance: "Pending",
          feedback: "Pending",
          briefReady: false,
          source: false,
        },
      );
      draw();
      $("saved").textContent = "Permission withdrawn. The sample session was cleared.";
    } else $("record").disabled = false;
  };
  $("session").onsubmit = (e) => {
    e.preventDefault();
    if (!$("permission").checked) return;
    if (
      $("attendance").value !== "Attended" &&
      ($("feedback").selectedIndex || $("briefReady").checked || $("source").checked)
    ) {
      $("saved").textContent = "Record attendance before adding session outcomes.";
      return;
    }
    if ($("briefReady").checked && !$("source").checked) {
      $("saved").textContent = "Review the programme notice first.";
      return;
    }
    active.permission = true;
    for (const id of controls) active[id] = $(id).type === "checkbox" ? $(id).checked : $(id).value;
    draw();
    $("saved").textContent = "Sample recorded. The principal report has been updated.";
  };
  const views = ["counsellor", "studentView", "principal", "admin"];
  const instructions = [
    "Choose a case. Withdrawing permission clears its sample session.",
    "Explore freely without a phone or login.",
    "Review attendance and gaps before sharing.",
    "Check school readiness before inviting anyone.",
  ];
  [...$("roles").children].forEach(
    (button, i) =>
      (button.onclick = () => {
        views.forEach((id, j) => {
          $(id).hidden = i !== j;
          $("roles").children[j].setAttribute("aria-pressed", i === j);
        });
        $("tip").textContent = instructions[i];
      }),
  );
  $("admin").onchange = () => {
    const left = $("admin").querySelectorAll("input:not(:checked)").length;
    $("ready").textContent = left
      ? left + " checks remaining."
      : "Rehearsal complete. Real approval still required.";
  };
  function download(name, data, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  $("export").onclick = () =>
    download("Scholyn-sample.csv", report.map((r) => r.join(",")).join("\r\n"), "text/csv");
  $("print").onclick = () => window.print();
  $("request").onclick = () => {
    if (!$("size").reportValidity()) return;
    download(
      "Scholyn-pilot.txt",
      [
        "Scholyn • Pilot discussion draft",
        today,
        "Classes " + $("cohort").value + " / " + $("size").value + " students / " + $("days").value,
        "Identify a counsellor, principal and privacy lead. Start with fictional records.",
        "Confirm device access, family languages, consent, withdrawal, retention and escalation before enrolment.",
        "Rehearse subject check, backup, costs, family brief and principal report.",
        "Compare preparation time, completion and brief uptake. Stop on any critical access or eligibility issue.",
        "Agree price, dates, evidence and approvals separately. This draft creates no booking.",
      ].join("\n"),
      "text/plain",
    );
  };
  $("reset").onclick = () => {
    cases = sample();
    $("grade").selectedIndex = 0;
    active = cases[0];
    $("admin")
      .querySelectorAll("input")
      .forEach((el) => (el.checked = false));
    $("admin").onchange();
    draw();
    $("roles").firstElementChild.click();
  };
  $("reset").click();
})();
