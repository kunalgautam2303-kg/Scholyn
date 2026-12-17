// Every preview URL resolves to the same interactive library. Render a readable
// profile for clients without JS, using the very same records as the UI.
import fs from 'node:fs/promises';
import path from 'node:path';

const escape = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

function page(title, target, content = '', metadata = '') {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | Scholyn</title>${metadata}
<script>location.replace(${JSON.stringify(target).replaceAll('<','\\u003c')})</script>
</head><body><main><h1>${escape(title)}</h1>${content}
<p><a href="${escape(target)}">Open Colleges &amp; Universities</a></p></main></body></html>`;
}

export async function campusProfiles(root) {
  const read = async file => JSON.parse(await fs.readFile(path.join(root,file),'utf8'));
  const pages = new Map();
  const buckets = new Map();
  for (const r of await read('assets/directory-institutions.json')) {
    const file = 'universities/'+r.id+'/index.html';
    if (!/^[a-z0-9-]+$/.test(r.id) || pages.has(file)) throw Error('Invalid or repeated campus '+r.id);
    if (!buckets.has(r.bucket)) buckets.set(r.bucket,await read('universities/data/'+r.bucket+'.json'));
    const detail = buckets.get(r.bucket)[r.id];
    const url = 'https://scholyn.in/universities/'+r.id+'/';
    const data = {'@context':'https://schema.org','@type':'CollegeOrUniversity',
      name:r.name, url:r.officialWebsite, description:detail.overview,
      address:{'@type':'PostalAddress',addressLocality:r.city,addressRegion:r.state,addressCountry:'IN'}};
    const admissions = r.admissionsUrl === r.officialWebsite ? '' : ` · <a href="${escape(r.admissionsUrl)}">Admissions</a>`;
    const content = `<p>${escape(r.city)}, ${escape(r.state)}</p><p>${escape(detail.overview)}</p>
      <h2>Courses</h2><ul>${r.programmes.map(p=>'<li>'+escape(p)+'</li>').join('')}</ul>
      <a href="${escape(r.officialWebsite)}">Official website</a>${admissions}`;
    pages.set(file,page(r.name,'../#/universities/'+r.id,content,
      `<link rel="canonical" href="${url}"><meta name="description" content="${escape(detail.overview)}">
      <script type="application/ld+json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>`));
  }
  return pages;
}

export function legacyCampusPage(file, html) {
  const parts = file.split('/');
  const slug = parts.at(-2);
  const target = '../'.repeat(parts.length-1)+'universities/';
  const query = new URLSearchParams();
  if (parts[0]==='universities') query.set('id',slug);
  else if (/^[cus]-\d+$/i.test(slug)) {
    query.set('id','aishe-'+slug);
    const name = html.match(/<h1[^>]*>([^<]+)/i)?.[1].replaceAll('&amp;', '&').trim();
    if (name) query.set('q',name.slice(0,150));
  } else if (parts[1]==='state' && parts[2]!=='index.html') query.set('q',parts[2].replaceAll('-',' '));
  else if (parts[1]==='colleges') query.set('kind','College');
  else if (parts[1]==='universities') query.set('kind','University');
  else if (parts[1]==='standalone-institutions') query.set('kind','Institute');
  return page('Colleges & Universities',target+(query.size?'?'+query:''));
}
