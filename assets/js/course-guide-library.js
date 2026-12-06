/* Match published course titles, never silently fall back to an unrelated catalogue. */
export const normalise = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
const families = [
  ['actuarial-sciences maths-statistics economics', /actuar|statistics|mathematics|economics/],
  ['allied-medicine', /nursing|pharm|physio|optometry|occupational|radiolog|radiotherap|dialysis|cardiac|health|medical laboratory|neuroscience|physician assistant|nutrition|dietetics|operation theatre|anaesthesia|anesthesia|emergency.*trauma/],
  ['animation-graphics applied-arts design', /design|fashion|textile|accessory|knitwear|leather|animation|fine art|applied art/],
  ['architecture geography', /architect|planning|geography|geolog|environment/],
  ['aviation', /aviation|aeronaut|aerospace/],
  ['cabin-crew hotel-management hospitality-tourism culinary-arts', /aviation|hospitality|hotel|tourism|culinary|food production|food.*beverage|bakery|confectionery|patisserie|front office|housekeeping|accommodation operations/],
  ['civil-services international-relations humanities-social-sciences', /political|public administration|history|economics|sociology|geography|arts|language/],
  ['commerce-accounts finance-banking finance', /commerce|account|finance|economics|management/],
  ['computer-application-it computer-applications-it ethical-hacking cybersecurity-ethical-hacking', /cyber|computer|information technology|software/],
  ['data-science-artificial-intelligence ai-data-science', /data science|artificial intelligence|statistics|computer/],
  ['defense defence-public-services engineering', /tech|engineering|aeronaut|naval|computer science|architecture/],
  ['distribution-logistics entrepreneurship management marketing-advertising', /logistics|supply chain|management|business|commerce|marketing/],
  ['education-training education', /education|teaching|b ed/],
  ['film-making media', /film|cinema|animation|communication|media|journalism/],
  ['food-agriculture agriculture-environment', /agricultur|food|dairy|horticultur|forestr|fisher|veterinary|environment/],
  ['language', /language|english|hindi|linguistic|literature/],
  ['law', /law|llb|ll b|legal/],
  ['life-science-environment', /biolog|biotech|life science|environment|botany|zoology|forestr/],
  ['medicine', /^(?:md|ms)\b|mbbs|medicine|surgery|nursing|dental|bds|mds|pharm|health|ayurved|homoe|unani|siddha/],
  ['performing-arts', /performing|music|dance|theatre|drama/],
  ['psychology', /psychology/],
  ['pure-sciences-research', /science|physics|chemistry|mathematics|biology/],
  ['sports', /sport|physical education|physiotherapy/],
  ['vocational-skills', /diploma|certificate|vocational/]
];
export function matchesCareerDomain(title, domain) {
  if (!domain) return true;
  const rule = families.find(([ids]) => ids.split(' ').includes(domain))?.[1];
  return Boolean(rule && rule.test(normalise(title)));
}
export function matchesCourse(card, { query = '', area = '', level = '', domain = '' } = {}) {
  const text = normalise(card.search || card.title);
  return normalise(query).split(' ').filter(Boolean).every(word => text.includes(word))
    && (!area || card.area === area) && (!level || card.level === level)
    && matchesCareerDomain(card.title, domain);
}
if (typeof document !== 'undefined') {
  const root = document.querySelector('.course-library-page');
  if (root) initialise(root);
  const detail = document.querySelector('.course-guide-page');
  if (detail) showCareerReturn(detail);
}
// Recover same-origin navigation context when old/cached career links omit
// query parameters. Never infer it from an external referral or another page.
export function resolveCareerReturn(search = '', referrer = '', origin = '') {
  const params = new URLSearchParams(search);
  let slug = params.get('fromCareer') || '';
  let name = params.get('fromCareerName') || '';
  if (!/^[a-z0-9-]+$/.test(slug) && referrer && origin) {
    slug = '';
    try {
      const previous = new URL(referrer);
      if (previous.origin === new URL(origin).origin) {
        const career = /^\/careers\/([a-z0-9-]+)\/$/.exec(previous.pathname);
        if (career) slug = career[1];
        else if (previous.pathname === '/courses/') {
          slug = previous.searchParams.get('career') || '';
          name = previous.searchParams.get('careerName') || '';
        }
      }
    } catch {
      // A missing or malformed referrer is not a verified career origin.
    }
  }
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const title = slug.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  return { slug, name: String(name).trim().slice(0, 120) || title };
}
function showCareerReturn(detail) {
  const context = resolveCareerReturn(location.search, document.referrer, location.origin);
  if (!context) return;
  const { slug, name: currentName } = context;
  const wrapper = document.createElement('p');
  wrapper.className = 'seo-muted career-return-link';
  const link = document.createElement('a');
  link.href = '/careers/' + encodeURIComponent(slug) + '/';
  link.textContent = currentName ? 'Back to ' + currentName + ' career profile' : 'Back to selected career';
  wrapper.appendChild(link);
  const heading = detail.querySelector('h1');
  if (heading) heading.insertAdjacentElement('afterend', wrapper);
}
function initialise(root) {
  const search = root.querySelector('#courseGuideSearch');
  const area = root.querySelector('#courseGuideArea');
  const level = root.querySelector('#courseGuideLevel');
  const count = root.querySelector('#courseGuideCount');
  const context = root.querySelector('#courseLibraryContext');
  const empty = root.querySelector('#courseGuideEmpty');
  const sections = [...root.querySelectorAll('[data-course-domain]')];
  const cards = sections.flatMap(section => [...section.querySelectorAll('[data-course-title]')].map(element => ({
    element, title: element.dataset.courseTitle, search: element.dataset.courseSearch,
    level: element.dataset.courseLevel, area: section.dataset.courseDomain
  })));
  const params = new URLSearchParams(location.search);
  let domain = params.get('careerDomain') || '';
  const sourceDomain = domain;
  const domainName = params.get('domainName') || domain.replaceAll('-', ' ');
  const careerName = params.get('careerName') || '';
  const careerSlug = params.get('career') || '';
  const sourceCareer = /^[a-z0-9-]+$/.test(careerSlug) ? careerSlug : '';
  if (sourceCareer) {
    cards.forEach(card => {
      const href = new URL(card.element.href, location.origin);
      href.searchParams.set('fromCareer', sourceCareer);
      if (careerName) href.searchParams.set('fromCareerName', careerName);
      card.element.href = href.pathname + href.search;
    });
  }
  search.value = params.get('q') || '';
  sections.forEach(section => {
    const option = document.createElement('option');
    option.value = section.dataset.courseDomain;
    option.textContent = section.querySelector('h2').textContent;
    area.append(option);
  });
  area.value = params.get('area') || '';
  level.value = params.get('level') || '';
  function render(updateUrl = true) {
    let visible = 0;
    cards.forEach(card => {
      card.element.hidden = !matchesCourse(card, { query: search.value, area: area.value, level: level.value, domain });
      if (!card.element.hidden) visible++;
    });
    sections.forEach(section => { section.hidden = ![...section.querySelectorAll('[data-course-title]')].some(card => !card.hidden); });
    count.textContent = `${visible} of ${cards.length} published course guides`;
    empty.hidden = visible > 0;
    context.hidden = !sourceDomain;
    if (sourceDomain) {
      context.replaceChildren();
      const note = document.createElement('span');
      note.textContent = domain
        ? `Study areas related to ${domainName}${careerName ? ` · Career: ${careerName}` : ''}. These are broader course options, not a required qualification for this career. `
        : 'Showing all course guides. ';
      const back = document.createElement('a');
      if (sourceCareer) {
        back.href = '/careers/' + encodeURIComponent(sourceCareer) + '/';
        back.textContent = careerName ? 'Back to ' + careerName + ' profile' : 'Back to selected career';
      } else {
        const url = new URL('/careers/', location.origin);
        url.searchParams.set('domain', sourceDomain);
        back.href = url.pathname + url.search;
        back.textContent = 'Back to career roles';
      }
      context.append(note, back);
    }
    if (updateUrl) {
      const url = new URL(location.href);
      for (const [key, value] of [['q', search.value], ['area', area.value], ['level', level.value]]) {
        if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
      }
      if (!domain) for (const key of ['careerDomain', 'domainName', 'career', 'careerName', 'from']) url.searchParams.delete(key);
      history.replaceState({}, '', url.pathname + url.search);
    }
  }
  search.addEventListener('input', () => render());
  area.addEventListener('change', () => render());
  level.addEventListener('change', () => render());
  root.querySelector('#courseGuideReset').addEventListener('click', () => {
    domain = ''; search.value = ''; area.value = ''; level.value = ''; render(); search.focus();
  });
  render(false);
}
