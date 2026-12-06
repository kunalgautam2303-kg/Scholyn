"use strict";

window.ScholynPsychometricCore = (() => {
  const STORE_KEY = "scholynPsychometricReport.v2";

  function calculate(data, answers) {
    const raw = {};
    const missing = [];
    const reverseCount = { total: 0, high: 0 };

    (data.sections || []).forEach(section => raw[section.id] = {});

    (data.questions || []).forEach(question => {
      const section = raw[question.section] || (raw[question.section] = {});
      const item = section[question.key] || (section[question.key] = { score: 0, max: 0, answered: 0 });
      const answer = answers[question.id];

      if (!answer) missing.push(question.id);

      if (question.type === "ability") {
        item.score += answer === question.answer ? 5 : 0;
        item.max += 5;
        item.answered += answer ? 1 : 0;
        return;
      }

      let value = Number(answer || 0);
      if (question.reverse) {
        reverseCount.total += 1;
        if (value >= 4) reverseCount.high += 1;
        value = value ? 6 - value : 0;
      }
      item.score += value;
      item.max += 5;
      item.answered += answer ? 1 : 0;
    });

    const ranked = {};
    Object.keys(raw).forEach(sectionId => {
      ranked[sectionId] = Object.entries(raw[sectionId]).map(([key, item]) => {
        const dimension = data.dimensions?.[sectionId]?.[key] || {};
        const percent = item.max ? Math.round(item.score / item.max * 100) : 0;
        return { key, percent, answered: item.answered, name: dimension.name || key, summary: dimension.summary || "", careers: dimension.careers || [] };
      }).sort((a, b) => b.percent - a.percent);
    });

    const topKeys = Object.values(ranked).flatMap(items => items.slice(0, 3).map(item => item.key));
    const streams = (data.streamRules || []).map(rule => ({
      ...rule,
      matchScore: (rule.keys || []).filter(key => topKeys.includes(key)).length
    })).filter(rule => rule.matchScore > 0).sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);

    const careers = [...new Set([
      ...(ranked.interests || []).slice(0, 5).flatMap(item => item.careers || []),
      ...(ranked.orientation || []).slice(0, 2).flatMap(item => item.careers || [])
    ])].slice(0, 16);

    const confidence = getConfidence(ranked, missing, reverseCount, data.questions || []);

    return { ranked, streams, careers, confidence, missing, summary: buildSummary(ranked, confidence) };
  }

  function getConfidence(ranked, missing, reverseCount, questions) {
    const totalQuestions = questions.length || 1;
    const completion = Math.round(((totalQuestions - missing.length) / totalQuestions) * 100);
    const flatnessPenalty = Object.values(ranked).filter(items => {
      if (!items || items.length < 2) return false;
      return Math.abs(items[0].percent - items[1].percent) < 8;
    }).length;
    const reverseRisk = reverseCount.total ? reverseCount.high / reverseCount.total : 0;

    let score = completion;
    if (flatnessPenalty >= 3) score -= 15;
    if (reverseRisk > 0.45) score -= 15;
    if (missing.length > 0) score -= 20;
    score = Math.max(0, Math.min(100, score));

    const level = score >= 80 ? "High" : score >= 60 ? "Moderate" : "Review Recommended";
    return { level, score, completion, flatnessPenalty, reverseRisk: Math.round(reverseRisk * 100) };
  }

  function buildSummary(ranked, confidence) {
    const orientation = ranked.orientation?.[0]?.name || "not clear yet";
    const interest = ranked.interests?.[0]?.name || "not clear yet";
    const personality = ranked.personality?.[0]?.name || "not clear yet";
    const aptitude = ranked.aptitude?.[0]?.name || "not clear yet";
    const eq = ranked.eq?.[0]?.name || "not clear yet";
    return `The strongest work-style pattern is ${orientation}. The strongest career-interest area is ${interest}. Supporting indicators include ${personality} in personality, ${aptitude} in aptitude and ${eq} in emotional skills. Confidence level: ${confidence.level}.`;
  }

  function save(payload) { localStorage.setItem(STORE_KEY, JSON.stringify(payload)); }
  function read() { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch { return null; } }
  return { calculate, save, read, STORE_KEY };
})();
