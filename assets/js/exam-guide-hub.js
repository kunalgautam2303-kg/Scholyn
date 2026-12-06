/* Homepage /exams/?search=... routes to the same public Exam hub. */
"use strict";
(() => {
  const input = document.getElementById('examGuideSearch');
  if (!input) return;
  const list = document.querySelector('.seo-list-grid[aria-label="Exams"]');
  const count = document.getElementById('examGuideCount');
  const empty = document.getElementById('examGuideEmpty');
  const cards = [...(list?.querySelectorAll('.seo-list-card') || [])];
  if (!list || !count || !empty) return;
  const normalize = value => String(value || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
  const render = (updateUrl = true) => {
    const query = normalize(input.value);
    let visible = 0;
    for (const card of cards) {
      card.hidden = Boolean(query) && !normalize(card.textContent).includes(query);
      if (!card.hidden) visible++;
    }
    count.textContent = `${visible} of ${cards.length} published exam guides`;
    empty.hidden = visible > 0;
    if (updateUrl) {
      const next = new URL(location.href);
      if (input.value.trim()) next.searchParams.set('search', input.value.trim());
      else next.searchParams.delete('search');
      history.replaceState({}, '', next.pathname + next.search);
    }
  };
  const value = new URLSearchParams(location.search).get('search') || '';
  input.value = value;
  input.addEventListener('input', () => render());
  render(false);
})();
