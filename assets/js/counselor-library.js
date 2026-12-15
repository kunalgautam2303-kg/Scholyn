"use strict";

document.addEventListener("DOMContentLoaded", initCounselorLibrary);

async function initCounselorLibrary() {
    const modulesHost = document.getElementById("modules");
    const navHost = document.getElementById("moduleNav");
    const refsHost = document.getElementById("referenceGrid");
    if (!modulesHost) return;

    const [library, links] = await Promise.all([
        loadJson("../data/counselor-library.json"),
        loadJson("../data/counselor-library-links.json")
    ]);

    const modules = library.modules || [];
    navHost.innerHTML = modules.map(module => `<a href="#module-${module.number}">${module.number}. ${escapeHtml(module.title)}</a>`).join("");

    modulesHost.innerHTML = modules.map(module => `
        <article class="module-card" id="module-${module.number}">
            <span class="module-label">Module ${module.number}</span>
            <h2>${escapeHtml(module.title)}</h2>
            <p>${escapeHtml(module.summary)}</p>
            <div class="topic-list">
                ${(module.topics || []).map(topic => `<div class="topic-card"><p>${escapeHtml(topic)}</p></div>`).join("")}
            </div>
        </article>
    `).join("");

    if (/^#module-[IVX]+$/.test(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    refsHost.innerHTML = (links.sections || []).map(section => `
        <div class="reference-box">
            <h3>${escapeHtml(section.title)}</h3>
            ${(section.links || []).map(link => `<a href="${escapeAttr(link.url)}" target="_blank" rel="noopener">${escapeHtml(link.label)}</a>`).join("")}
        </div>
    `).join("");
}

async function loadJson(path) {
    try {
        const response = await fetch(path);
        if (!response.ok) throw new Error(`Unable to load ${path}`);
        return await response.json();
    } catch (error) {
        console.error(error);
        return {};
    }
}

function escapeHtml(value) {
    return String(value || "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
}
