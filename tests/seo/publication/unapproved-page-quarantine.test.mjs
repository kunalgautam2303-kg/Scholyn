import assert from 'node:assert/strict';
import test from 'node:test';

import {
  extractPageTitle,
  quarantineUnapprovedEntityHtml
} from '../../../scripts/scholyn-seo/unapproved-page-quarantine.mjs';

test('extracts the visible entity title from an existing generated page', () => {
  const html = '<html><head><title>Old title | Scholyn</title></head><body><h1>Data Science Engineer</h1></body></html>';
  assert.equal(extractPageTitle(html), 'Data Science Engineer');
});

test('replaces stale content with a claim-free noindex review notice', () => {
  const current = `<!doctype html><html><head><title>Data Science Engineer | Scholyn</title><meta name="robots" content="index,follow"><script type="application/ld+json">{"salary":"₹80 LPA"}</script></head><body><h1>Data Science Engineer</h1><p>Stale salary and eligibility claims.</p></body></html>`;
  const updated = quarantineUnapprovedEntityHtml(current, {
    hubHref: '/careers/',
    reason: 'Record failed quality validation.'
  });

  assert.match(updated, /<meta name="robots" content="noindex,follow">/);
  assert.match(updated, /<link rel="canonical" href="\/careers\/">/);
  assert.match(updated, /Quality review in progress/);
  assert.match(updated, /Data Science Engineer/);
  assert.doesNotMatch(updated, /₹80 LPA/);
  assert.doesNotMatch(updated, /Stale salary and eligibility claims/);
  assert.doesNotMatch(updated, /application\/ld\+json/);
});

test('keeps a verified internal collection hub for canonical and navigation links', () => {
  const updated = quarantineUnapprovedEntityHtml('<html><body><h1>Career guide</h1></body></html>', {
    hubHref: '/careers/'
  });

  assert.match(updated, /<link rel="canonical" href="\/careers\/">/);
  assert.match(updated, /href="\/careers\/">Return to the verified library/);
});

test('falls back to the homepage for an unsafe or unavailable hub URL', () => {
  const updated = quarantineUnapprovedEntityHtml('<html><body></body></html>', {
    fallbackTitle: 'Guide under review',
    hubHref: 'https://untrusted.example/'
  });

  assert.match(updated, /<h1>Guide under review<\/h1>/);
  assert.match(updated, /<link rel="canonical" href="\/">/);
  assert.match(updated, /href="\/">Return to the verified library/);
});
