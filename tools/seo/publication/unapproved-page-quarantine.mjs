export function quarantineUnapprovedEntityHtml(currentHtml, options = {}) {
  const reason = String(options.reason || 'This record has not passed Scholyn publication quality gates.').trim();
  const hubHref = safeInternalHref(options.hubHref || '/');
  const fallbackTitle = String(options.fallbackTitle || 'Guide under review').trim();
  const title = extractPageTitle(currentHtml) || fallbackTitle;
  const description = `${title} is temporarily unavailable while Scholyn reviews its source quality and role-specific accuracy.`;

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} under review | Scholyn</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="noindex,follow">
  <link rel="canonical" href="${escapeHtml(hubHref)}">
  <link rel="stylesheet" href="/assets/css/variables.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <!-- Scholyn quality quarantine: ${escapeHtml(reason)} -->
  <style>.review-page{max-width:760px;margin:0 auto;padding:64px 20px;font-family:Poppins,system-ui,sans-serif;color:#0f172a;line-height:1.65}.review-card{border:1px solid #e2e8f0;border-radius:20px;padding:28px;background:#fff}.review-kicker{font-weight:700;color:#9a3412}.review-action{display:inline-flex;margin-top:12px;padding:10px 16px;border-radius:999px;background:#0f172a;color:#fff;text-decoration:none}</style>
</head>
<body>
  <main class="review-page">
    <article class="review-card">
      <p class="review-kicker">Quality review in progress</p>
      <h1>${escapeHtml(title)}</h1>
      <p>This page is temporarily withheld because its content has not passed Scholyn's current source, specificity, freshness, or structure checks.</p>
      <p>Do not rely on an older cached version for eligibility, entrance exams, fees, salary, recognition, placements, deadlines, or career outcomes.</p>
      <a class="review-action" href="${escapeHtml(hubHref)}">Return to the verified library</a>
    </article>
  </main>
</body>
</html>`;
}

export function extractPageTitle(html) {
  const heading = String(html || '').match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const documentTitle = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return decodeBasicEntities(stripTags(heading || documentTitle || ''))
    .replace(/\s*\|\s*Scholyn\s*$/i, '')
    .trim();
}

function safeInternalHref(value) {
  const href = String(value || '/').trim();
  return /^\/[a-z0-9/_-]*$/i.test(href) ? href : '/';
}

function stripTags(value) {
  return String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
}

function decodeBasicEntities(value) {
  return String(value || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
