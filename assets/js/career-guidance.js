(() => {
  "use strict";
  const stage = document.getElementById("student-stage");
  const advice = document.getElementById("stage-advice");
  const choices = {
    secondary: ["Compare streams and subject choices", "../pathways/#subjects"],
    senior: ["Explore careers and the subjects they need", "../discover/?type=Career"],
    graduate: ["Compare courses and admission routes", "../discover/?type=Course"],
    college: ["Build a skill for your next role", "../skills/?stage=18"]
  };

  function showAdvice() {
    advice.replaceChildren();
    const choice = choices[stage.value];
    if (!choice) return;
    const link = document.createElement("a");
    link.href = choice[1];
    link.textContent = choice[0] + " →";
    advice.append(link);
  }

  document.getElementById("stage-picker").hidden = false;
  stage.addEventListener("change", showAdvice);
  window.addEventListener("pageshow", showAdvice);
  showAdvice();
})();
