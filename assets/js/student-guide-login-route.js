"use strict";

// This dedicated sign-in has one return destination and uses the existing
// verified-session and email/password handlers.
(() => {
  const url = new URL(location.href);
  const guide = new URL("../careers/stream-guide.html", url);
  if (url.searchParams.get("next") === guide.href) return;
  url.searchParams.set("next", guide.href);
  history.replaceState(history.state, "", url.href);
})();
