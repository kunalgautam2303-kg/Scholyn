/* Scholyn Career Library flow unification.
 * Keeps verified-data renderers intact while making navigation, auth return,
 * save persistence, comparison state, and career-to-course discovery coherent.
 */
"use strict";

(() => {
  const COMPARE_PARAM = "compare";
  const PENDING_SAVE_PARAM = "saveCareer";
  const compareKeys = new Set(readCompareKeys());

  const previousRenderCategories = typeof renderCategories === "function" ? renderCategories : null;
  const previousRenderCareers = typeof renderCareers === "function" ? renderCareers : null;

  if (previousRenderCategories) {
    renderCategories = function renderCategoriesWithFlowChoices(...args) {
      previousRenderCategories(...args);
      enhanceCareerCategories();
    };
  }

  if (previousRenderCareers) {
    renderCareers = function renderCareersWithUnifiedFlow(selectedDomainId = "", initialSearch = "") {
      const query = String(initialSearch || "").trim();
      if (selectedDomainId && query) {
        previousRenderCareers("", query);
        filterRenderedCardsToDomain(selectedDomainId, query);
      } else {
        previousRenderCareers(selectedDomainId, query);
      }
      annotateCareerCards();
      enhanceDomainCourseBridge();
      queueCompareHydration();
    };
  }

  if (typeof initializeLibrarySearch === "function") {
    initializeLibrarySearch = function initializeScopedCareerSearch(initialSearch = "") {
      const input = document.getElementById("careerSearch");
      const button = document.getElementById("careerSearchBtn");
      if (input) input.value = initialSearch;

      const run = value => {
        const query = String(value || "").trim();
        const selectedDomainId = typeof careerLibraryState !== "undefined" ? careerLibraryState.selectedDomainId : "";
        renderCareers(selectedDomainId, query);

        const url = new URL(window.location.href);
        if (selectedDomainId) url.searchParams.set("domain", selectedDomainId);
        else url.searchParams.delete("domain");
        if (query) url.searchParams.set("search", query);
        else url.searchParams.delete("search");
        window.history.replaceState({}, "", url.toString());
      };

      if (input) {
        input.addEventListener("input", () => run(input.value));
        input.addEventListener("keydown", event => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          run(input.value);
          document.querySelector(".featured-careers")?.scrollIntoView({ behavior: "smooth" });
        });
      }
      if (button && input) {
        button.addEventListener("click", () => {
          run(input.value);
          document.querySelector(".featured-careers")?.scrollIntoView({ behavior: "smooth" });
        });
      }
    };
  }

  document.addEventListener("change", event => {
    const input = event.target.closest?.("[data-compare-career]");
    if (!input) return;
    const key = String(input.dataset.compareCareer || "");
    if (!key) return;
    if (input.checked) {
      if (compareKeys.size >= 3 && !compareKeys.has(key)) return;
      compareKeys.add(key);
    } else {
      compareKeys.delete(key);
    }
    syncCompareUrl();
  });

  document.addEventListener("click", event => {
    if (event.target.closest?.("#clearCareerComparison")) {
      compareKeys.clear();
      syncCompareUrl();
    }
  });

  document.addEventListener("click", event => {
    const saveButton = event.target.closest?.("#saveCareerBtn");
    if (saveButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      saveCareerFromDetail(saveButton).catch(error => handleSaveError(saveButton, error));
      return;
    }

    const compareButton = event.target.closest?.("#compareCareerBtn")
      || [...document.querySelectorAll(".hero-buttons .btn-outline")].find(button => /compare/i.test(button.textContent || "") && button.contains(event.target));
    if (compareButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openComparisonFromDetail();
    }
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    enhanceCareerCategories();
    enhanceDomainCourseBridge();
    annotateCareerCards();
    queueCompareHydration();
    prepareDetailButtons();
    addCareerCourseLibraryButton().catch(error => console.warn("Career Course Library link could not be prepared", error));
    completePendingSave().catch(error => console.warn("Pending career save could not be completed", error));
  });

  function filterRenderedCardsToDomain(domainId, query) {
    const grid = document.getElementById("careerGrid");
    if (!grid) return;
    let count = 0;
    grid.querySelectorAll(".career-card").forEach(card => {
      const identity = getCardIdentity(card);
      if (identity.domainId !== domainId) card.remove();
      else count += 1;
    });

    const domain = typeof careerLibraryState !== "undefined"
      ? careerLibraryState.domains.find(item => item.id === domainId)
      : null;
    const title = document.querySelector(".featured-careers .section-title h2");
    const description = document.querySelector(".featured-careers .section-title p");
    if (title) title.textContent = domain ? `Search Results in ${domain.name}` : "Search Results";
    if (description) description.textContent = `${count} matching career profile${count === 1 ? "" : "s"} for “${query}”${domain ? ` in ${domain.name}` : ""}.`;
    if (!count && typeof renderEmpty === "function") renderEmpty("careerGrid", "No matching careers found in this domain.");
  }

  function annotateCareerCards() {
    document.querySelectorAll("#careerGrid .career-card").forEach(card => {
      const identity = getCardIdentity(card);
      if (!identity.domainId || !identity.careerId) return;
      card.dataset.domainId = identity.domainId;
      card.dataset.careerId = identity.careerId;

      const careerName = String(card.querySelector("h3")?.textContent || identity.careerId).trim();
      const profileHref = `/careers/${encodeURIComponent(identity.careerId)}/`;
      const heading = card.querySelector("h3");
      if (heading && !heading.querySelector("a")) {
        const titleLink = document.createElement("a");
        titleLink.href = profileHref;
        titleLink.textContent = careerName;
        titleLink.setAttribute("aria-label", `Read ${careerName} career details`);
        heading.replaceChildren(titleLink);
      }
      const profileLink = [...card.querySelectorAll("a")].find(link =>
        /view career/i.test(link.textContent || "") || /\/careers\/details\.html/.test(link.href));
      if (profileLink) {
        profileLink.href = profileHref;
        profileLink.setAttribute("aria-label", `Read ${careerName} career details`);
      }
      if (card.dataset.detailNavigationReady !== "true") {
        card.dataset.detailNavigationReady = "true";
        card.addEventListener("click", event => {
          if (event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
              event.metaKey || event.shiftKey || event.altKey ||
              event.target.closest?.("a, button, input, label, select, textarea, summary")) return;
          window.location.assign(profileHref);
        });
      }

      if (!card.querySelector(".career-course-route")) {
        const route = document.createElement("a");
        route.className = "career-course-route";
        route.href = courseLibraryUrl({
          domainId: identity.domainId,
          domainName: getDomainName(identity.domainId),
          careerId: identity.careerId,
          careerName
        });
        route.innerHTML = '<i class="bi bi-book"></i> Explore Courses';
        route.setAttribute("aria-label", `Explore course guides related to ${careerName}`);
        card.appendChild(route);
      }
    });
  }

  function getCardIdentity(card) {
    const link = card?.querySelector?.('a[href^="/careers/"]:not(.career-course-route), a[href*="details.html"]');
    if (!link) return { domainId: card?.dataset?.domainId || "", careerId: card?.dataset?.careerId || "" };
    try {
      const url = new URL(link.href, window.location.href);
      const canonical = /^\/careers\/([a-z0-9-]+)\/?$/i.exec(url.pathname);
      const careerId = canonical ? canonical[1] :
        (url.searchParams.get("career") || url.searchParams.get("id") || card?.dataset?.careerId || "");
      const records = typeof careerLibraryState !== "undefined" ? careerLibraryState.careers || [] : [];
      const preferredDomain = typeof CANONICAL_CAREER_DOMAINS !== "undefined"
        ? CANONICAL_CAREER_DOMAINS.get(careerId) : "";
      const fromState = records.find(item => item.id === careerId && preferredDomain && item.domainId === preferredDomain)
        || records.find(item => item.id === careerId &&
          (!careerLibraryState.selectedDomainId || item.domainId === careerLibraryState.selectedDomainId))
        || records.find(item => item.id === careerId);
      return {
        domainId: url.searchParams.get("domain") || card?.dataset?.domainId || fromState?.domainId || "",
        careerId
      };
    } catch {
      return { domainId: card?.dataset?.domainId || "", careerId: card?.dataset?.careerId || "" };
    }
  }

  function enhanceCareerCategories() {
    if (typeof careerLibraryState === "undefined") return;
    document.querySelectorAll("#categoryGrid .category-card").forEach(card => {
      const domainLink = card.querySelector('a[href*="domain="]');
      if (!domainLink) return;
      const identity = getDomainIdentity(domainLink);
      const domain = careerLibraryState.domains.find(item => item.id === identity.domainId);
      if (!domain) return;

      const label = card.querySelector(".category-count");
      if (label) label.innerHTML = `<i class="bi bi-person-workspace"></i> Explore ${escapeText(domain.name)} Careers`;
      domainLink.setAttribute("aria-label", `Explore ${domain.name} career roles`);

      if (card.querySelector(".domain-study-route")) return;
      const route = document.createElement("a");
      route.className = "design-study-route domain-study-route";
      route.href = courseLibraryUrl({ domainId: domain.id, domainName: domain.name });
      route.innerHTML = '<i class="bi bi-mortarboard"></i> Course Library';
      route.setAttribute("aria-label", `Explore ${domain.name} course guides`);
      route.addEventListener("click", event => event.stopPropagation());
      card.appendChild(route);
    });
  }

  function getDomainIdentity(link) {
    try {
      const url = new URL(link.href, window.location.href);
      return { domainId: url.searchParams.get("domain") || "" };
    } catch {
      return { domainId: "" };
    }
  }

  function enhanceDomainCourseBridge() {
    const selectedDomainId = typeof careerLibraryState !== "undefined" ? careerLibraryState.selectedDomainId : "";
    if (!selectedDomainId) return;
    const domain = careerLibraryState.domains.find(item => item.id === selectedDomainId);
    if (!domain) return;

    const container = document.querySelector(".featured-careers .container");
    if (!container) return;

    const existing = container.querySelector(".domain-flow-bridge, .design-flow-bridge");
    if (existing) existing.remove();

    const bridge = document.createElement("aside");
    bridge.className = "design-flow-bridge domain-flow-bridge";
    const href = courseLibraryUrl({ domainId: domain.id, domainName: domain.name });
    bridge.innerHTML = `<div><strong>${escapeText(domain.name)} Course Library</strong><span>This page lists career roles. Open the Course Library first to understand the relevant programmes, eligibility, subjects, entrance routes, careers and alternatives before comparing institutions.</span></div><a href="${escapeAttributeText(href)}">Explore Course Guides <i class="bi bi-arrow-right"></i></a>`;
    container.insertBefore(bridge, document.getElementById("careerGrid"));
  }

  function courseLibraryUrl(identity = {}) {
    // Guide-first routing: careers and domains must enter the Course Library
    // before students move on to institution discovery.
    const url = new URL("/courses/", window.location.origin);
    const domainId = String(identity.domainId || "");
    const domainName = String(identity.domainName || getDomainName(domainId) || "");
    const careerId = String(identity.careerId || "");
    const careerName = String(identity.careerName || "");

    if (domainId) url.searchParams.set("careerDomain", domainId);
    if (domainName) url.searchParams.set("domainName", domainName);
    if (careerId) url.searchParams.set("career", careerId);
    if (careerName) url.searchParams.set("careerName", careerName);
    url.searchParams.set("from", "career-library");
    return `${url.pathname}${url.search}`;
  }

  function designStudyAreaFromName(careerName) {
    const value = normalizeStudyTerm(careerName);
    if (!value) return "";
    if (/communication|graphic|brand|visual/.test(value)) return "communication-design";
    if (/fashion|apparel/.test(value)) return "fashion-design";
    if (/ui|ux|user experience|interface/.test(value)) return "ui-ux-design";
    if (/product|industrial/.test(value)) return "product-design";
    if (/interior|spatial/.test(value)) return "interior-design";
    if (/jewellery|jewelry/.test(value)) return "jewellery-design";
    if (/animation|animator|motion/.test(value)) return "animation-design";
    if (/interaction/.test(value)) return "interaction-design";
    if (/game/.test(value)) return "game-design";
    if (/textile/.test(value)) return "textile-design";
    if (/transport|automotive|mobility/.test(value)) return "transportation-design";
    return "";
  }

  function careerStudyQuery(careerName) {
    let query = String(careerName || "").trim();
    const replacements = [
      [/\bdesigners?\b/gi, "design"],
      [/\bengineers?\b/gi, "engineering"],
      [/\bdevelopers?\b/gi, "development"],
      [/\bscientists?\b/gi, "science"],
      [/\banalysts?\b/gi, "analytics"],
      [/\bmanagers?\b/gi, "management"],
      [/\barchitects?\b/gi, "architecture"],
      [/\beconomists?\b/gi, "economics"],
      [/\bpsychologists?\b/gi, "psychology"],
      [/\baccountants?\b/gi, "accounting"],
      [/\bactuar(y|ies)\b/gi, "actuarial science"],
      [/\bteachers?\b|\beducators?\b/gi, "education"],
      [/\bnurses?\b/gi, "nursing"],
      [/\bpharmacists?\b/gi, "pharmacy"],
      [/\btherapists?\b/gi, "therapy"],
      [/\bchefs?\b/gi, "culinary arts"],
      [/\banimators?\b/gi, "animation"],
      [/\bmarketers?\b/gi, "marketing"],
      [/\bstatisticians?\b/gi, "statistics"],
      [/\bmathematicians?\b/gi, "mathematics"]
    ];
    replacements.forEach(([pattern, value]) => { query = query.replace(pattern, value); });
    return query.replace(/\s+/g, " ").trim();
  }

  function normalizeStudyTerm(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function getDomainName(domainId) {
    if (typeof careerLibraryState === "undefined") return "";
    return careerLibraryState.domains.find(item => item.id === domainId)?.name || "";
  }

  function escapeText(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttributeText(value) {
    return escapeText(value).replace(/`/g, "&#096;");
  }

  function readCompareKeys() {
    const raw = new URLSearchParams(window.location.search).get(COMPARE_PARAM) || "";
    return raw.split(",").map(value => value.trim()).filter(value => /^[^:,]+:[^:,]+$/.test(value)).slice(0, 3);
  }

  function queueCompareHydration() {
    if (!compareKeys.size) return;
    window.requestAnimationFrame(() => {
      document.querySelectorAll("[data-compare-career]").forEach(input => {
        const key = String(input.dataset.compareCareer || "");
        if (compareKeys.has(key) && !input.checked) {
          input.checked = true;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    });
  }

  function syncCompareUrl() {
    const url = new URL(window.location.href);
    if (compareKeys.size) url.searchParams.set(COMPARE_PARAM, [...compareKeys].slice(0, 3).join(","));
    else url.searchParams.delete(COMPARE_PARAM);
    window.history.replaceState({}, "", url.toString());
  }

  function prepareDetailButtons() {
    const outlineButtons = [...document.querySelectorAll(".hero-buttons .btn-outline")];
    const shareButton = outlineButtons.find(button => /share/i.test(button.textContent || ""));
    const compareButton = outlineButtons.find(button => /compare/i.test(button.textContent || ""));
    if (shareButton && !shareButton.id) shareButton.id = "shareCareerBtn";
    if (compareButton && !compareButton.id) compareButton.id = "compareCareerBtn";
  }

  async function addCareerCourseLibraryButton() {
    const buttons = document.querySelector(".hero-buttons");
    if (!buttons || buttons.querySelector("#careerCourseLibraryBtn")) return;

    const identity = await waitForDetailIdentity();
    if (!identity.domainId || !identity.careerId) return;

    const link = document.createElement("a");
    link.id = "careerCourseLibraryBtn";
    link.className = "btn btn-outline";
    link.href = courseLibraryUrl({
      domainId: identity.domainId,
      domainName: identity.domainName,
      careerId: identity.careerId,
      careerName: identity.name
    });
    link.innerHTML = '<i class="bi bi-book"></i> Explore Course Guides';
    link.setAttribute("aria-label", `Explore course guides related to ${identity.name}`);
    buttons.appendChild(link);

    const studySection = document.getElementById("careerStudyRoutesSection");
    const title = studySection?.querySelector(".section-title h2");
    if (title) title.textContent = "Study Routes & Course Library";
  }

  async function saveCareerFromDetail(button, options = {}) {
    const identity = await waitForDetailIdentity();
    if (!identity.careerId || !identity.domainId) throw new Error("Career identity is unavailable.");
    button.disabled = true;
    button.innerHTML = '<i class="bi bi-arrow-repeat"></i> Saving…';

    const backend = await getBackend();
    const session = backend?.getCurrentSession ? await backend.getCurrentSession() : readLocalSession();
    if (!session) {
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.set(PENDING_SAVE_PARAM, "1");
      const next = `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`;
      window.location.href = `/auth/login.html?next=${encodeURIComponent(next)}`;
      return;
    }
    if (!backend?.saveCareer) throw new Error("Career saving is temporarily unavailable.");

    await backend.saveCareer({
      id: identity.careerId,
      name: identity.name,
      domainId: identity.domainId,
      domainName: identity.domainName,
      url: canonicalInteractiveUrl(identity),
      savedAt: new Date().toISOString()
    });

    button.disabled = false;
    button.innerHTML = '<i class="bi bi-bookmark-fill"></i> Saved';
    removePendingSaveParam();
    if (!options.silent) button.setAttribute("aria-label", `${identity.name} saved to your account`);
  }

  async function completePendingSave() {
    const params = new URLSearchParams(window.location.search);
    if (params.get(PENDING_SAVE_PARAM) !== "1") return;
    const button = document.getElementById("saveCareerBtn");
    if (!button) return;
    await saveCareerFromDetail(button, { silent: true });
  }

  function removePendingSaveParam() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(PENDING_SAVE_PARAM)) return;
    url.searchParams.delete(PENDING_SAVE_PARAM);
    window.history.replaceState({}, "", url.toString());
  }

  function handleSaveError(button, error) {
    console.error(error);
    button.disabled = false;
    button.innerHTML = '<i class="bi bi-exclamation-circle"></i> Try Save Again';
    button.setAttribute("aria-label", "Career could not be saved. Try again.");
  }

  function openComparisonFromDetail() {
    const params = new URLSearchParams(window.location.search);
    const domainId = params.get("domain") || "";
    const careerId = params.get("career") || params.get("id") || "";
    if (!domainId || !careerId) return;
    const key = `${domainId}:${careerId}`;
    const url = new URL("/careers/", window.location.origin);
    url.searchParams.set("domain", domainId);
    url.searchParams.set(COMPARE_PARAM, key);
    url.hash = "careerGrid";
    window.location.href = `${url.pathname}${url.search}${url.hash}`;
  }

  async function waitForDetailIdentity() {
    const params = new URLSearchParams(window.location.search);
    const domainId = params.get("domain") || "";
    const careerId = params.get("career") || params.get("id") || "";
    if (!domainId || !careerId) return { domainId, careerId, name: "", domainName: "" };

    for (let attempt = 0; attempt < 30; attempt += 1) {
      const name = String(document.getElementById("careerName")?.textContent || "").trim();
      const domainName = String(document.getElementById("careerDomain")?.textContent || "").trim();
      if (name && !/^loading/i.test(name)) return { domainId, careerId, name, domainName };
      await delay(100);
    }
    return { domainId, careerId, name: careerId, domainName: domainId };
  }

  function canonicalInteractiveUrl(identity) {
    const url = new URL("/careers/details.html", window.location.origin);
    url.searchParams.set("domain", identity.domainId);
    url.searchParams.set("career", identity.careerId);
    return url.href;
  }

  async function getBackend() {
    if (window.ScholynFirebase) return window.ScholynFirebase;
    if (typeof waitForScholynBackend === "function") return waitForScholynBackend();
    return new Promise(resolve => {
      const timeout = setTimeout(() => resolve(window.ScholynFirebase || null), 1200);
      window.addEventListener("scholyn-firebase-ready", () => {
        clearTimeout(timeout);
        resolve(window.ScholynFirebase || null);
      }, { once: true });
    });
  }

  function readLocalSession() {
    try { return JSON.parse(localStorage.getItem("scholynPrototypeSession") || "null"); }
    catch { return null; }
  }


  function delay(milliseconds) {
    return new Promise(resolve => setTimeout(resolve, milliseconds));
  }
})();
