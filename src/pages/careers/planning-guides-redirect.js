"use strict";

(function redirectLegacyPlanningGuideHash() {
  const hash = window.location.hash.replace("#", "").trim();
  if (!hash) return;

  const guideMap = {
    "stream-after-10": "choose-after-class-10",
    "class-10": "choose-after-class-10",
    "after-12": "plan-after-class-12",
    "class-12": "plan-after-class-12",
    "compare-careers": "compare-careers",
    "career-comparison": "compare-careers",
    "exam-planning": "entrance-exam-planning",
    "entrance-exam-planning": "entrance-exam-planning"
  };

  const guideId = guideMap[hash];
  if (guideId) window.location.replace(`guide.html?guide=${encodeURIComponent(guideId)}`);
})();
