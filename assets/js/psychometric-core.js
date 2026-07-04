"use strict";

window.ScholynPsychometricCore = (() => {
  const STORE_KEY = "scholynPsychometricReport.v2";

  function calculate(data, answers) {
    const raw = {};

    (data.sections || []).forEach(section => {
      raw[section.id] = {};
    });

    (data.questions || []).forEach(question => {
      const section = raw[question.section] || (raw[question.section] = {});
      const item = section[question.key] || (section[question.key] = { score: 0, max: 0 });

      if (question.type === "ability") {
        item.score += answers[question.id] === question.answer ? 5 : 0;
        item.max += 5;
      } else {
        item.score += Number(answers[question.id] || 0);
        item.max += 5;
      }
    });

    const ranked = {};

    Object.keys(raw).forEach(sectionId => {
      ranked[sectionId] = Object.entries(raw[sectionId])
        .map(([key, item]) => {
          const dimension = data.dimensions?.[sectionId]?.[key] || {};
          const percent = item.max ? Math.round((item.score / item.max) * 100) : 0;
          return {
            key,
            percent,
            name: dimension.name || key,
            summary: dimension.summary || "",
            careers: dimension.careers || []
          };
        })
        .sort((a, b) => b.percent - a.percent);
    });

    const topKeys = Object.values(ranked)
      .flatMap(items => items.slice(0, 3).map(item => item.key));

    const streams = (data.streamRules || [])
      .map(rule => ({
        ...rule,
        matchScore: (rule.keys || []).filter(key => topKeys.includes(key)).length
      }))
      .filter(rule => rule.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 5);

    const careers = [
      ...new Set([
        ...(ranked.interests || []).slice(0, 3).flatMap(item => item.careers || []),
        ...(ranked.orientation || []).slice(0, 2).flatMap(item => item.careers || [])
      ])
    ].slice(0, 14);

    const summary = buildSummary(ranked);

    return {
      ranked,
      streams,
      careers,
      summary
    };
  }

  function buildSummary(ranked) {
    const orientation = ranked.orientation?.[0]?.name || "not clear yet";
    const interest = ranked.interests?.[0]?.name || "not clear yet";
    const personality = ranked.personality?.[0]?.name || "not clear yet";
    const aptitude = ranked.aptitude?.[0]?.name || "not clear yet";
    const eq = ranked.eq?.[0]?.name || "not clear yet";

    return `The student's strongest work-style pattern is ${orientation}. The strongest career-interest area is ${interest}. Supporting indicators include ${personality} in personality, ${aptitude} in aptitude and ${eq} in emotional skills.`;
  }

  function save(payload) {
    localStorage.setItem(STORE_KEY, JSON.stringify(payload));
  }

  function read() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    } catch {
      return null;
    }
  }

  return {
    calculate,
    save,
    read,
    STORE_KEY
  };
})();