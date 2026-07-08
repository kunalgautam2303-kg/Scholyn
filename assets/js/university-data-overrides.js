"use strict";

(function legacyUniversityDataOverridesDisabled() {
    window.ScholynUniversityDataOverrides = {
        status: "disabled",
        reason: "The live university directory now reads the generated master data file directly from data/universities.json. Override interception was disabled to prevent slow or blocked detail-page loading."
    };
})();
