"use strict";

const academyState = { data: null, modules: [], topics: [] };

document.addEventListener("DOMContentLoaded", initAcademy);

async function initAcademy() {
    try {
        const response = await fetch("../data/counselor-academy.json", { cache: "no-store" });
        if (!response.ok) throw new Error("Counselor learning data could not be loaded.");
        academyState.data = await response.json();
        academyState.modules = academyState.data.modules || [];
        academyState.topics = academyState.modules.flatMap(module => (module.topics || []).map(topic => ({ ...topic, moduleId: module.id, moduleTitle: module.title, moduleNumber: module.number })));

        if (document.getElementById("academyGrid")) renderAcademyIndex();
        if (document.getElementById("academyDetail")) renderAcademyDetail();
    } catch (error) {
        console.error(error);
        renderAcademyError(error.message || "Could not load Career Counselor Workspace learning resources.");
    }
}

function renderAcademyIndex() {
    renderAcademyStats();
    renderModules(academyState.modules);
    bindAcademyFilters();
}

function renderAcademyStats() {
    setText("academyModuleCount", academyState.modules.length);
    setText("academyTopicCount", academyState.topics.length);
    setText("academyReferenceCount", academyState.topics.reduce((total, topic) => total + ((topic.references || []).length), 0));
    setText("academyLevelCount", new Set(academyState.modules.map(module => module.level)).size);
}

function bindAcademyFilters() {
    const search = document.getElementById("academySearch");
    const level = document.getElementById("academyLevelFilter");
    const topicType = document.getElementById("academyTypeFilter");
    const levels = Array.from(new Set(academyState.modules.map(module => module.level).filter(Boolean))).sort();
    const types = Array.from(new Set(academyState.topics.map(topic => topic.type).filter(Boolean))).sort();
    populateSelect(level, levels, "All levels");
    populateSelect(topicType, types, "All topic types");
    [search, level, topicType].forEach(input => input && input.addEventListener("input", applyFilters));
}

function applyFilters() {
    const query = normalize(document.getElementById("academySearch")?.value || "");
    const level = document.getElementById("academyLevelFilter")?.value || "";
    const type = document.getElementById("academyTypeFilter")?.value || "";
    const filtered = academyState.modules.map(module => {
        const moduleMatches = !query || normalize([module.title, module.summary, module.level].join(" ")).includes(query);
        const topics = (module.topics || []).filter(topic => {
            const topicMatches = !query || normalize([topic.title, topic.summary, topic.type, ...(topic.keyPoints || [])].join(" ")).includes(query);
            const typeMatches = !type || topic.type === type;
            return topicMatches && typeMatches;
        });
        return { ...module, topics: moduleMatches && !type ? module.topics : topics };
    }).filter(module => (!level || module.level === level) && (module.topics || []).length);
    renderModules(filtered);
}

function renderModules(modules) {
    const grid = document.getElementById("academyGrid");
    if (!grid) return;
    if (!modules.length) {
        grid.innerHTML = `<div class="academy-empty">No counselor learning module found. Try another search or filter.</div>`;
        return;
    }
    grid.innerHTML = modules.map(module => `
        <article class="academy-module">
            <div class="academy-module-top"><div class="academy-number">${escapeHTML(module.number)}</div><span class="academy-level">${escapeHTML(module.level)}</span></div>
            <h3>${escapeHTML(module.title)}</h3>
            <p>${escapeHTML(module.summary)}</p>
            <div class="academy-meta"><span>${escapeHTML(module.duration)}</span><span>${(module.topics || []).length} topics</span></div>
            <div class="academy-topic-list">
                ${(module.topics || []).map(topic => `<a class="academy-topic-link" href="topic.html?id=${encodeURIComponent(topic.id)}"><span>${escapeHTML(topic.title)}</span><i class="bi bi-arrow-right"></i></a>`).join("")}
            </div>
        </article>
    `).join("");
}

function renderAcademyDetail() {
    const params = new URLSearchParams(location.search);
    const id = params.get("id") || academyState.topics[0]?.id;
    const topic = academyState.topics.find(item => item.id === id);
    const target = document.getElementById("academyDetail");
    if (!target) return;
    if (!topic) {
        target.innerHTML = `<div class="academy-empty">Topic not found. <a href="index.html">Back to Counselor Workspace</a></div>`;
        return;
    }
    document.title = `${topic.title} | Scholyn Career Counselor Workspace`;
    target.innerHTML = `
        <section class="academy-detail-hero"><div class="container academy-detail-grid"><div class="academy-detail-title"><span>Module ${escapeHTML(topic.moduleNumber)} · ${escapeHTML(topic.moduleTitle)}</span><h1>${escapeHTML(topic.title)}</h1><p>${escapeHTML(topic.summary)}</p><div class="academy-actions"><a class="btn-primary" href="index.html">Back to Counselor Workspace</a><a class="btn-outline" href="#references">References</a></div></div><aside class="academy-detail-card"><h3>Topic Snapshot</h3><p><strong>Level:</strong> ${escapeHTML(topic.level)}</p><p><strong>Type:</strong> ${escapeHTML(topic.type)}</p><p><strong>Reading time:</strong> ${escapeHTML(topic.readingTime)}</p><p><strong>Use:</strong> ${escapeHTML(topic.counselorUse || "Use in counselor training and student guidance.")}</p></aside></div></section>
        <section class="academy-content"><div class="container"><div class="academy-section"><h2>What this topic covers</h2><p>${escapeHTML(topic.summary)}</p></div><div class="academy-section"><h2>Key Learning Points</h2><div class="academy-point-grid">${(topic.keyPoints || []).map(point => `<article class="academy-point">${escapeHTML(point)}</article>`).join("")}</div></div><div class="academy-section"><h2>How Counselors Can Use This</h2><p>${escapeHTML(topic.counselorUse || "Use this topic as part of Scholyn counselor training and school guidance delivery.")}</p></div><div id="references" class="academy-section"><h2>References and Official Links</h2>${renderReferences(topic.references || [])}</div></div></section>
    `;
}

function renderReferences(references) {
    if (!references.length) return `<p>References will be added as the module is expanded.</p>`;
    return `<div class="academy-ref-grid">${references.map(ref => `<a class="academy-ref" href="${escapeAttr(ref.url)}" target="_blank" rel="noopener">${escapeHTML(ref.label)} <i class="bi bi-box-arrow-up-right"></i></a>`).join("")}</div>`;
}

function populateSelect(select, values, label) {
    if (!select) return;
    select.innerHTML = `<option value="">${escapeHTML(label)}</option>` + values.map(value => `<option value="${escapeAttr(value)}">${escapeHTML(value)}</option>`).join("");
}

function setText(id, value) { const target = document.getElementById(id); if (target) target.textContent = value; }
function normalize(value) { return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
function escapeHTML(value) { return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
function escapeAttr(value) { return escapeHTML(value); }
function renderAcademyError(message) { const target = document.getElementById("academyGrid") || document.getElementById("academyDetail"); if (target) target.innerHTML = `<div class="academy-empty">${escapeHTML(message)}</div>`; }
