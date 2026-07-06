"use strict";

const FAQ_DATA_PATH = location.pathname.includes("/faq/") ? "../data/faqs.json" : "data/faqs.json";

const categoryLabels = {
  all: "All FAQs",
  career: "Career",
  exam: "Exams",
  college: "Colleges",
  university: "Universities",
  course: "Courses",
  platform: "Scholyn"
};

document.addEventListener("DOMContentLoaded", async () => {
  const data = await loadFaqs();
  if (document.getElementById("faqGrid")) initFaqIndex(data.faqs || []);
  if (document.getElementById("answerTitle")) initAnswerPage(data.faqs || []);
});

async function loadFaqs() {
  const response = await fetch(FAQ_DATA_PATH);
  if (!response.ok) throw new Error("Unable to load FAQs");
  return response.json();
}

function initFaqIndex(faqs) {
  const grid = document.getElementById("faqGrid");
  const search = document.getElementById("faqSearch");
  const count = document.getElementById("faqCount");
  const empty = document.getElementById("faqEmpty");
  const filters = [...document.querySelectorAll("[data-faq-filter]")];
  let active = "all";

  function render() {
    const term = (search?.value || "").trim().toLowerCase();
    const filtered = faqs.filter(item => {
      const inCategory = active === "all" || item.category === active;
      const haystack = `${item.question} ${item.answer} ${item.category}`.toLowerCase();
      return inCategory && (!term || haystack.includes(term));
    });

    if (count) count.textContent = String(filtered.length);
    if (empty) empty.classList.toggle("active", filtered.length === 0);
    grid.innerHTML = filtered.map(item => faqCard(item)).join("");
  }

  filters.forEach(button => {
    button.addEventListener("click", () => {
      active = button.dataset.faqFilter || "all";
      filters.forEach(item => item.classList.toggle("active", item === button));
      render();
    });
  });

  if (search) search.addEventListener("input", render);
  render();
  injectFaqSchema(faqs.slice(0, 30));
}

function faqCard(item) {
  const links = (item.links || []).map(link => `<a href="..${link.startsWith("/") ? link : `/${link}`}">Open resource <i class="bi bi-arrow-right"></i></a>`).join("");
  return `<details class="faq-card" id="${escapeAttr(item.id)}">
    <summary>${escapeHTML(item.question)} <i class="bi bi-chevron-down"></i></summary>
    <div class="faq-answer">
      <p>${escapeHTML(item.answer)}</p>
      <div class="faq-links"><a href="answer.html?id=${encodeURIComponent(item.id)}">Dedicated answer page <i class="bi bi-arrow-right"></i></a>${links}</div>
    </div>
  </details>`;
}

function initAnswerPage(faqs) {
  const params = new URLSearchParams(location.search);
  const id = params.get("id") || "choose-career-after-class-10";
  const faq = faqs.find(item => item.id === id) || faqs[0];
  if (!faq) return;

  setText("answerCategory", categoryLabels[faq.category] || faq.category);
  setText("answerTitle", faq.question);
  setText("answerBody", faq.answer);
  document.title = `${faq.question} | Scholyn FAQ`;
  setMeta("description", `${faq.answer.slice(0, 145)}...`);
  setCanonical(`https://scholyn.in/faq/answer.html?id=${encodeURIComponent(faq.id)}`);
  injectFaqSchema([faq]);

  const links = document.getElementById("answerLinks");
  if (links) {
    links.innerHTML = (faq.links || []).map(link => `<a class="btn-outline" href="..${link.startsWith("/") ? link : `/${link}`}">Open related resource</a>`).join("");
  }

  const related = document.getElementById("relatedFaqs");
  if (related) {
    related.innerHTML = faqs.filter(item => item.category === faq.category && item.id !== faq.id).slice(0, 6)
      .map(item => `<a class="related-card" href="answer.html?id=${encodeURIComponent(item.id)}">${escapeHTML(item.question)}</a>`).join("");
  }
}

function injectFaqSchema(faqs) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(item => ({
      "@type": "Question",
      "name": item.question,
      "acceptedAnswer": { "@type": "Answer", "text": item.answer }
    }))
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.appendChild(script);
}

function setText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value || "";
}

function setMeta(name, value) {
  let node = document.head.querySelector(`meta[name="${name}"]`);
  if (!node) {
    node = document.createElement("meta");
    node.name = name;
    document.head.appendChild(node);
  }
  node.content = value;
}

function setCanonical(href) {
  let node = document.head.querySelector('link[rel="canonical"]');
  if (!node) {
    node = document.createElement("link");
    node.rel = "canonical";
    document.head.appendChild(node);
  }
  node.href = href;
}

function escapeHTML(value) {
  return String(value || "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" }[char]));
}

function escapeAttr(value) {
  return escapeHTML(value).replace(/\s+/g, "-");
}
