"use strict";

(function () {
  const origin = "https://scholyn.in";
  const path = location.pathname;
  const params = new URLSearchParams(location.search);

  function upsertMeta(selector, attrs) {
    let node = document.head.querySelector(selector);
    if (!node) {
      node = document.createElement("meta");
      document.head.appendChild(node);
    }
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  }

  function upsertLink(rel, href) {
    let node = document.head.querySelector(`link[rel="${rel}"]`);
    if (!node) {
      node = document.createElement("link");
      node.rel = rel;
      document.head.appendChild(node);
    }
    node.href = href;
  }

  function clean(value) {
    return String(value || "").trim().replace(/\s+/g, " ");
  }

  function titleCase(slug) {
    return clean(slug).split("-").filter(Boolean).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  }

  function setSeo(title, description, canonical) {
    document.title = title;
    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[name="robots"]', { name: "robots", content: "index,follow,max-image-preview:large,max-snippet:-1" });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
    upsertMeta('meta[property="og:type"]', { property: "og:type", content: "website" });
    upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: "Scholyn" });
    upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonical });
    upsertLink("canonical", canonical);
  }

  if (path.endsWith("/careers/details.html")) {
    const career = titleCase(params.get("career") || params.get("id"));
    const domain = titleCase(params.get("domain"));
    if (career) {
      setSeo(
        `${career}: Eligibility, Salary, Skills & Scope | Scholyn`,
        `Explore ${career} career information on Scholyn, including eligibility, education pathway, required skills, salary, entrance exams, opportunities and future scope${domain ? ` in ${domain}` : ""}.`,
        `${origin}/careers/details.html?domain=${encodeURIComponent(params.get("domain") || "")}&career=${encodeURIComponent(params.get("career") || params.get("id") || "")}`
      );
    }
  } else if (path.endsWith("/careers/exam.html")) {
    const exam = titleCase(params.get("exam") || params.get("id"));
    if (exam) {
      setSeo(
        `${exam}: Eligibility, Pattern, Syllabus & Dates | Scholyn`,
        `Explore ${exam} entrance exam information on Scholyn, including eligibility, exam pattern, syllabus, preparation guidance and related study pathways.`,
        `${origin}/careers/exam.html?exam=${encodeURIComponent(params.get("exam") || params.get("id") || "")}`
      );
    }
  } else if (path.endsWith("/universities/details.html")) {
    const institution = titleCase(params.get("university") || params.get("college") || params.get("id"));
    if (institution) {
      setSeo(
        `${institution}: Courses, Admissions & College Information | Scholyn`,
        `Explore ${institution} on Scholyn, including courses, admissions, eligibility and institution information for students.`,
        `${origin}/universities/details.html?id=${encodeURIComponent(params.get("university") || params.get("college") || params.get("id") || "")}`
      );
    }
  }
})();
