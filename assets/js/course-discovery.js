(() => {
  const root = document.getElementById('courseDiscovery');
  if (!root) return;

  const search = document.getElementById('courseDiscoverySearch');
  const level = document.getElementById('courseDiscoveryLevel');
  const area = document.getElementById('courseDiscoveryArea');
  const grid = document.getElementById('courseDiscoveryGrid');
  const count = document.getElementById('courseDiscoveryCount');
  const more = document.getElementById('courseDiscoveryMore');
  const nf = new Intl.NumberFormat('en-IN');
  let courses = [];
  let limit = 48;

  fetch('/data/generated/courses/discovery-index.json', { credentials: 'same-origin' })
    .then(response => {
      if (!response.ok) throw new Error('Course directory unavailable');
      return response.json();
    })
    .then(data => {
      courses = Array.isArray(data.courses) ? data.courses : [];
      fillSelect(level, courses.map(item => item.level));
      fillSelect(area, courses.map(item => item.area));
      render();
    })
    .catch(() => {
      grid.innerHTML = '<p class="course-discovery-empty">The wider course directory could not be loaded right now. The reviewed course guides above are still available.</p>';
      count.textContent = '—';
    });

  [search, level, area].forEach(element => {
    element?.addEventListener(element === search ? 'input' : 'change', () => {
      limit = 48;
      render();
    });
  });

  more?.addEventListener('click', () => {
    limit += 72;
    render();
  });

  function fillSelect(select, values) {
    [...new Set(values.filter(Boolean))].sort().forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.append(option);
    });
  }

  function render() {
    const query = String(search?.value || '').trim().toLowerCase();
    const filtered = courses.filter(item =>
      (!query || item.name.toLowerCase().includes(query)) &&
      (!level?.value || item.level === level.value) &&
      (!area?.value || item.area === area.value)
    );

    count.textContent = nf.format(filtered.length);
    grid.replaceChildren();

    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.className = 'course-discovery-empty';
      empty.textContent = 'No course names match these filters.';
      grid.append(empty);
    } else {
      filtered.slice(0, limit).forEach(item => {
        const card = document.createElement('article');
        card.className = 'course-discovery-row';

        const title = document.createElement('h3');
        title.textContent = item.name;

        const meta = document.createElement('div');
        meta.className = 'course-discovery-meta';
        [item.level, item.area].forEach(value => {
          const badge = document.createElement('span');
          badge.textContent = value;
          meta.append(badge);
        });

        const evidence = document.createElement('p');
        evidence.textContent =
          `Observed across ${nf.format(item.verifiedWebsiteCount)} verified institution website${item.verifiedWebsiteCount === 1 ? '' : 's'} (${nf.format(item.institutionCount)} institution record${item.institutionCount === 1 ? '' : 's'}).`;

        card.append(title, meta, evidence);
        grid.append(card);
      });
    }

    more.hidden = filtered.length <= limit;
    if (!more.hidden) {
      more.textContent = `Show more courses (${nf.format(filtered.length - limit)} remaining)`;
    }
  }
})();
