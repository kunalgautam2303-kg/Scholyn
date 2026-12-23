/** Publication backstop for generated HTML that predates the retirement.
 * The old URLs remain harmless bookmark redirects; no navigation should advertise them.
 * Do not remove references to ordinary exams, historical results, or counsellor training.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

export function isRetiredAssessmentLink(href, file = 'index.html') {
  try {
    const url = new URL(href.replaceAll('&amp;', '&'), 'https://scholyn.in/' + file);
    if (url.origin !== 'https://scholyn.in') return false;
    const route = url.pathname.replace(/^\/Scholyn(?=\/)/i, '');
    const retired = value => /^\/(?:career-assessment|assessment)(?:\/|$)/i.test(value);
    if (retired(route)) return true;
    if (/^\/schools\/?(?:index\.html)?$/.test(route) && url.searchParams.get('from') === 'assessment') return true;
    const next = url.searchParams.get('next');
    if (/^\/auth\/login\.html$/.test(route) && next) {
      const destination = new URL(next, url.origin);
      return destination.origin === url.origin && retired(destination.pathname.replace(/^\/Scholyn(?=\/)/i, ''));
    }
  } catch { /* not a supported navigation URL */ }
  return false;
}

export function removeRetiredAssessmentLinks(html, file = 'index.html') {
  return html.replace(/<a\b[^>]*\bhref\s*=\s*(["'])([^"']*)\1[^>]*>[\s\S]*?<\/a>/gi,
    (anchor, _quote, href) => isRetiredAssessmentLink(href, file) ? '' : anchor);
}

export async function retireAssessmentLinksInArtifact(root) {
  let cleaned = 0;
  async function walk(dir) {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(target);
      else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
        const html = await fs.readFile(target, 'utf8');
        const next = removeRetiredAssessmentLinks(html, path.relative(root, target).split(path.sep).join('/'));
        if (html !== next) { await fs.writeFile(target, next); cleaned++; }
      }
    }
  }
  await walk(root);
  return cleaned;
}
