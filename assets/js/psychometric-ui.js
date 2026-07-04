"use strict";

window.ScholynPsychometricUI = (() => {
  let assessmentData = null;
  let activeSectionIndex = 0;
  const answers = {};

  function render(data) {
    assessmentData = data;

    const root = document.getElementById("psychometricTest");
    if (!root) return;

    root.innerHTML = `
      <section class="psy-hero">
        <div class="container psy-wrap">
          <div>
            <span class="psy-badge">Scholyn Assessment</span>
            <h1>${escapeHTML(data.test.title)}</h1>
            <p>${escapeHTML(data.test.purpose)}</p>
          </div>
          <aside class="psy-card">
            <h3>5-Part Career Assessment</h3>
            <p>Orientation Style, Interest, Personality, Aptitude and Emotional Quotient.</p>
          </aside>
        </div>
      </section>

      <section class="psy-main">
        <div class="container">
          <form id="assessmentForm">
            <div class="student-info">
              <input id="studentName" placeholder="Student Name" required>
              <input id="studentClass" placeholder="Class / Grade" required>
              <input id="studentBoard" placeholder="Board">
              <input id="studentSchool" placeholder="School Name">
            </div>

            <div class="psy-tabs">
              ${data.sections.map((section, index) => `
                <button type="button" class="psy-tab ${index === 0 ? "active" : ""}" data-index="${index}">
                  ${escapeHTML(section.title)}
                </button>
              `).join("")}
            </div>

            <div id="assessmentSection"></div>

            <div class="psy-actions">
              <button type="button" class="btn-outline" id="prevSectionBtn">Previous</button>
              <button type="button" class="btn-outline" id="nextSectionBtn">Next</button>
              <button type="submit" class="btn-primary">Generate Report</button>
            </div>
          </form>
        </div>
      </section>
    `;

    document.querySelectorAll(".psy-tab").forEach(button => {
      button.addEventListener("click", () => {
        captureVisibleAnswers();
        activeSectionIndex = Number(button.dataset.index);
        renderActiveSection();
      });
    });

    document.getElementById("prevSectionBtn").addEventListener("click", () => {
      captureVisibleAnswers();
      activeSectionIndex = Math.max(0, activeSectionIndex - 1);
      renderActiveSection();
    });

    document.getElementById("nextSectionBtn").addEventListener("click", () => {
      captureVisibleAnswers();
      activeSectionIndex = Math.min(data.sections.length - 1, activeSectionIndex + 1);
      renderActiveSection();
    });

    document.getElementById("assessmentForm").addEventListener("submit", handleSubmit);

    renderActiveSection();
  }

  function renderActiveSection() {
    const section = assessmentData.sections[activeSectionIndex];
    const questions = assessmentData.questions.filter(question => question.section === section.id);

    document.querySelectorAll(".psy-tab").forEach((button, index) => {
      button.classList.toggle("active", index === activeSectionIndex);
      const sectionId = assessmentData.sections[index].id;
      const isComplete = assessmentData.questions
        .filter(question => question.section === sectionId)
        .every(question => Boolean(answers[question.id]));
      button.classList.toggle("complete", isComplete);
    });

    document.getElementById("assessmentSection").innerHTML = `
      <div class="section-note">
        <h2>${escapeHTML(section.title)}</h2>
        <p>${section.type === "ability" ? "Choose the correct answer." : "Choose what best describes you."}</p>
      </div>
      ${questions.map((question, index) => renderQuestion(question, index)).join("")}
    `;
  }

  function renderQuestion(question, index) {
    const options = question.type === "ability"
      ? question.options
      : assessmentData.test.scale.map(item => String(item.value));

    return `
      <article class="question-card">
        <div class="question-top">
          <div class="q-number">${index + 1}</div>
          <h3>${escapeHTML(question.text)}</h3>
        </div>
        <div class="${question.type === "ability" ? "option-row" : "scale-row"}">
          ${options.map(option => `
            <label class="${question.type === "ability" ? "choice-option" : "scale-option"}">
              <input type="radio" name="${question.id}" value="${escapeHTML(option)}" ${answers[question.id] === String(option) ? "checked" : ""}>
              <span>${escapeHTML(option)}</span>
            </label>
          `).join("")}
        </div>
      </article>
    `;
  }

  function captureVisibleAnswers() {
    if (!assessmentData) return;
    assessmentData.questions.forEach(question => {
      const selected = document.querySelector(`input[name="${question.id}"]:checked`);
      if (selected) answers[question.id] = selected.value;
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    captureVisibleAnswers();

    const missing = assessmentData.questions.filter(question => !answers[question.id]);

    if (missing.length > 0) {
      const firstMissing = assessmentData.sections.findIndex(section => missing[0].section === section.id);
      if (firstMissing >= 0) activeSectionIndex = firstMissing;
      renderActiveSection();
      alert("Please answer all questions before generating the report.");
      return;
    }

    const result = window.ScholynPsychometricCore.calculate(assessmentData, answers);

    window.ScholynPsychometricCore.save({
      student: {
        name: document.getElementById("studentName").value.trim(),
        classLevel: document.getElementById("studentClass").value.trim(),
        board: document.getElementById("studentBoard").value.trim(),
        school: document.getElementById("studentSchool").value.trim()
      },
      answers,
      result,
      generatedAt: new Date().toISOString()
    });

    window.location.href = "report.html";
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character]));
  }

  return { render };
})();
