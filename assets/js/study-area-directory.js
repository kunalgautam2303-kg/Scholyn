(() => {
  normalizeDirectoryNavigation();
  normalizeCollegeLibraryLanguage();

  const roots = [...document.querySelectorAll('[data-study-filters]')];
  if (!roots.length) return;
  for (const root of roots) setup(root);

  function normalizeDirectoryNavigation() {
    document.querySelectorAll('.desktop-nav a[href="/institutions/"], .desktop-nav a[href="/universities/"]').forEach(link => {
      link.href = '/universities/';
      link.textContent = 'College & University Library';
    });
  }

  function normalizeCollegeLibraryLanguage() {
    const pathname = window.location.pathname.replace(/\/+$/, '/');
    const hero = document.querySelector('.study-hero');
    if (!hero) return;

    const heroKicker = hero.querySelector('.study-kicker');
    const heroTitle = hero.querySelector('h1');
    const heroCopy = hero.querySelector('p');

    if (pathname === '/careers/design/') {
      if (heroKicker) heroKicker.textContent = 'Design College Library';
      if (heroTitle) heroTitle.textContent = 'Design Courses & College Library';
      if (heroCopy) heroCopy.textContent = 'Choose a design course or specialisation, then explore institutions whose verified programme titles match that study area. Scholyn keeps each institution’s exact programme name visible.';
      const sectionKicker = document.querySelector('.study-section .study-section__head .study-kicker');
      if (sectionKicker) sectionKicker.textContent = 'Choose a course or specialisation';
      return;
    }

    if (!pathname.startsWith('/careers/design/')) return;

    const studyAreaName = String(heroTitle?.textContent || '').replace(/\s+College Library$/i, '').trim();
    if (!studyAreaName) return;

    if (heroKicker) heroKicker.textContent = 'Design College Library';
    if (heroTitle) heroTitle.textContent = `${studyAreaName} College Library`;

    const institutionSection = document.getElementById('institutions')
      || [...document.querySelectorAll('.study-section')].find(section => /Where can I study this\?/i.test(section.textContent || ''));
    const institutionKicker = institutionSection?.querySelector('.study-kicker');
    const institutionTitle = institutionSection?.querySelector('h2');
    if (institutionKicker) institutionKicker.textContent = 'College Library';
    if (institutionTitle) institutionTitle.textContent = `${studyAreaName} colleges & related programmes`;
  }

  function setup(root) {
    const container = root.closest('.study-shell') || document;
    const cards = [...container.querySelectorAll('[data-study-card]')];
    const count = container.querySelector('[data-result-count]');
    const empty = container.querySelector('[data-study-empty]');
    const more = container.querySelector('[data-study-more]');
    const inputs = [...root.querySelectorAll('[data-filter]')];
    let visibleLimit = 24;
    for (const input of inputs) input.addEventListener(input.tagName === 'INPUT' ? 'input' : 'change', () => { visibleLimit = 24; render(); });
    more?.addEventListener('click', () => { visibleLimit += 24; render(); });
    render();

    function render() {
      const filters = Object.fromEntries(inputs.map(input => [input.dataset.filter, normalize(input.value)]));
      const matched = cards.filter(card => {
        const haystack = `${card.dataset.name || ''} ${card.dataset.programmes || ''} ${normalize(card.dataset.city)} ${normalize(card.dataset.state)} ${normalize(card.dataset.management)} ${normalize(card.dataset.category)} ${normalize(card.dataset.type)}`;
        if (filters.search && !haystack.includes(filters.search)) return false;
        for (const key of ['state', 'city', 'management', 'category', 'type']) {
          if (filters[key] && normalize(card.dataset[key]) !== filters[key]) return false;
        }
        for (const key of ['level', 'duration', 'exam', 'mode']) {
          if (filters[key] && !split(card.dataset[key]).some(value => normalize(value) === filters[key])) return false;
        }
        return true;
      });
      const sort = filters.sort || 'relevance';
      matched.sort((a, b) => sort === 'name'
        ? (a.dataset.name || '').localeCompare(b.dataset.name || '')
        : sort === 'state'
          ? normalize(a.dataset.state).localeCompare(normalize(b.dataset.state)) || (a.dataset.name || '').localeCompare(b.dataset.name || '')
          : Number(b.dataset.completeness || 0) - Number(a.dataset.completeness || 0) || Number(a.dataset.index || 0) - Number(b.dataset.index || 0));
      cards.forEach(card => { card.hidden = true; card.style.order = ''; });
      matched.slice(0, visibleLimit).forEach((card, index) => { card.hidden = false; card.style.order = String(index); });
      if (count) count.textContent = new Intl.NumberFormat('en-IN').format(matched.length);
      if (empty) empty.hidden = matched.length !== 0;
      if (more) {
        more.hidden = matched.length <= visibleLimit;
        more.textContent = `Show ${Math.min(24, Math.max(0, matched.length - visibleLimit))} more`;
      }
    }
  }
  function split(value) { return String(value || '').split('|').map(item => item.trim()).filter(Boolean); }
  function normalize(value) { return String(value || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
})();
