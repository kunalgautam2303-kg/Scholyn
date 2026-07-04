"use strict";
window.ScholynPsychometricCore = {
  key: "scholynPsychometricReport.v2",
  save(payload) {
    localStorage.setItem(this.key, JSON.stringify(payload));
  },
  read() {
    try {
      return JSON.parse(localStorage.getItem(this.key) || "null");
    } catch (error) {
      return null;
    }
  }
};
