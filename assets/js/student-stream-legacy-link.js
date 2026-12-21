"use strict";

(() => {
  function openStreamGuide() {
    const query = new URLSearchParams(location.search);
    const fragment = new URLSearchParams(location.hash.slice(1));
    if ((query.get("guide") || fragment.get("guide")) === "choose-after-class-10") {
      location.replace(new URL("./stream-guide.html", location.href).href);
    }
  }
  openStreamGuide();
  window.addEventListener("hashchange", openStreamGuide);
})();
