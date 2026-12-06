"use strict";

window.ScholynAssessmentCloud = { save };
window.addEventListener("scholyn-auth-ready", () => window.ScholynAnalytics?.track?.("assessment_opened", "assessment"), { once: true });

async function save(payload) {
  const backend = await waitForAssessmentBackend();
  if (!backend?.getDashboardStore || !backend?.saveDashboardStore) return false;
  const result = payload?.result || {};
  const latestAssessment = {
    generatedAt: String(payload?.generatedAt || new Date().toISOString()),
    confidence: String(result?.confidence?.level || "Assessment saved").slice(0, 80),
    confidenceScore: Number(result?.confidence?.score || 0),
    summary: String(result?.summary || "").slice(0, 1200),
    topInterest: String(result?.ranked?.interests?.[0]?.name || "").slice(0, 120),
    topAptitude: String(result?.ranked?.aptitude?.[0]?.name || "").slice(0, 120),
    topOrientation: String(result?.ranked?.orientation?.[0]?.name || "").slice(0, 120),
    topPersonality: String(result?.ranked?.personality?.[0]?.name || "").slice(0, 120),
    topEq: String(result?.ranked?.eq?.[0]?.name || "").slice(0, 120),
    careerDirections: (Array.isArray(result?.careers) ? result.careers : []).slice(0, 12).map(value => String(value).slice(0, 120)),
    streams: (Array.isArray(result?.streams) ? result.streams : []).slice(0, 5).map(item => ({ stream: String(item?.stream || "").slice(0, 120), matchScore: Number(item?.matchScore || 0) }))
  };

  try {
    const current = await backend.getDashboardStore().catch(() => null);
    const store = current && typeof current === "object" ? { ...current } : {};
    const phase4 = store.phase4 && typeof store.phase4 === "object" ? { ...store.phase4 } : {};
    const recommendations = Array.isArray(phase4.recommendations) ? [...phase4.recommendations] : [];
    for (const title of latestAssessment.careerDirections) {
      const id = `assessment:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      if (!recommendations.some(item => item?.id === id)) recommendations.push({ id, title, source: "Career Assessment", createdAt: latestAssessment.generatedAt });
    }
    store.phase4 = {
      milestones: Array.isArray(phase4.milestones) ? phase4.milestones.slice(0, 100) : [],
      comparisons: Array.isArray(phase4.comparisons) ? phase4.comparisons.slice(0, 50) : [],
      recommendations: recommendations.slice(0, 100),
      latestAssessment,
      updatedAt: new Date().toISOString()
    };
    await backend.saveDashboardStore(store);
    window.ScholynAnalytics?.track?.("assessment_completed", "assessment");
    return true;
  } catch (error) {
    console.warn("Assessment remains available locally but could not be synced to Student Workspace", error);
    return false;
  }
}

function waitForAssessmentBackend() {
  if (window.ScholynFirebase) return Promise.resolve(window.ScholynFirebase);
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(window.ScholynFirebase || null), 8000);
    window.addEventListener("scholyn-firebase-ready", () => { clearTimeout(timer); resolve(window.ScholynFirebase || null); }, { once: true });
  });
}
