"use strict";

document.addEventListener("DOMContentLoaded", async () => {
  const data = await loadAssessmentData();

  if (document.getElementById("psychometricTest") && window.ScholynPsychometricUI) {
    window.ScholynPsychometricUI.render(data);
  }

  if (document.getElementById("psychometricReport") && window.ScholynPsychometricReport) {
    window.ScholynPsychometricReport.render(data);
  }
});

async function loadAssessmentData() {
  const response = await fetch("../data/psychometric-test.json", { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Unable to load psychometric assessment data.");
  }

  return response.json();
}