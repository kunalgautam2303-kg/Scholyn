/**
 * Small public search catalogue generated from the EXACT pages approved by
 * SEO publication. Never enumerate internal university candidate data here.
 */
const TYPES = ['careers', 'courses', 'exams'];
const PREFIX = { careers: '/careers', courses: '/courses', exams: '/exams' };

export function buildPublicSearchIndex(collections) {
  const records = [];
  const seen = new Set();
  for (const type of TYPES) {
    for (const entity of collections[type] || []) {
      const slug = String(entity?.slug || '').trim();
      const name = String(entity?.title || '').trim();
      if (!/^[a-z0-9-]+$/.test(slug) || !name) continue;
      const href = `${PREFIX[type]}/${slug}/`;
      if (seen.has(href)) continue;
      seen.add(href);
      const domain = entity.domain && typeof entity.domain === 'object'
        ? entity.domain.name || entity.domain.id || ''
        : entity.domain || entity.category || '';
      records.push({
        kind: type === 'careers' ? 'Career' : type === 'courses' ? 'Course' : 'Exam',
        name,
        href,
        domainName: String(domain || ''),
        aliases: (Array.isArray(entity.aliases) ? entity.aliases : [])
          .filter(item => typeof item === 'string' && item.length < 100)
          .slice(0, 6)
      });
    }
  }
  return {
    schemaVersion: 1,
    source: 'published-seo-collections',
    records: records.sort((a,b) => a.name.localeCompare(b.name) || a.href.localeCompare(b.href))
  };
}
