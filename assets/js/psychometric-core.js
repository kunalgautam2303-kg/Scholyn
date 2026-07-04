"use strict";
window.ScholynPsychometricCore = {
  key: "scholynPsychometricReport.v2",
  calculate(data, answers) {
    const raw = {};
    (data.sections || []).forEach(section => raw[section.id] = {});
    (data.questions || []).forEach(question => {
      const section = raw[question.section] || (raw[question.section] = {});
      const item = section[question.key] || (section[question.key] = { score: 0, max: 0 });
      const answer = answers[question.id];
      item.score += question.type === "ability" ? (answer === question.answer ? 5 : 0) : Number(answer || 0);
      item.max += 5;
    });
    const ranked = {};
    Object.keys(raw).forEach(sectionId => {
      ranked[sectionId] = Object.entries(raw[sectionId]).map(([key, item]) => {
        const dimension = data.dimensions?.[sectionId]?.[key] || {};
        return { key, percent: item.max ? Math.round(item.score / item.max * 100) : 0, ...dimension };
      }).sort((a, b) => b.percent - a.percent);
    });
    return { ranked };
  },
  save(payload) { localStorage.setItem(this.key, JSON.stringify(payload)); },
  read() {
    try { return JSON.parse(localStorage.getItem(this.key) || "null"); }
    catch (error) { return null; }
  }
};
