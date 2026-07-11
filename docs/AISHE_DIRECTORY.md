# AISHE Higher Education Institution Registry Search

Scholyn uses the public Higher Education Institution Directory maintained by the Department of Higher Education, Ministry of Education, Government of India as a separate national identity-search layer.

Official source: `https://dashboard.aishe.gov.in/hedirectory/`

## What an AISHE record means

An AISHE directory entry is evidence that an institution code and basic identity record were present in the public directory when the snapshot was retrieved. It is not, by itself, proof of:

- current courses or programme continuity;
- current UGC or professional-regulator recognition;
- approved intake;
- admission eligibility or counselling rules;
- fees or scholarships;
- accreditation, rankings, placements or outcomes;
- institution ownership of the website value listed in the directory.

For that reason, AISHE-only results are labelled **registry-only**, are not converted into Scholyn entity pages, and are excluded from sitemaps.

## Current compact snapshot

Retrieved: 9 July 2026

| Category | List-endpoint records |
|---|---:|
| Universities / university-level institutions | 1,420 |
| Colleges | 53,615 |
| Standalone institutions | 16,806 |
| Degree-linked university + college records | 55,035 |
| Total directory records | 71,841 |

The AISHE count-summary endpoint reported 52,300 colleges during the same retrieval while the list endpoint returned 53,615. Scholyn preserves both figures and the discrepancy; it does not silently force one endpoint to match the other.

The earlier supplied AISHE 2023–24 comparison snapshot—1,289 universities, 48,246 colleges and 15,221 standalone institutions—is retained as comparison metadata, not presented as the current live-directory total.

## Production files

- `data/aishe/search-manifest.json` — source, counts, schema, discrepancies and publication/performance controls.
- `data/aishe/search-index.json` — compact nationwide search rows.
- `data/aishe/coverage-report.json` — readable snapshot audit.
- `data/aishe/official-website-status-index.json` — one compact website-status row per AISHE identity.
- `data/aishe/official-website-verification-summary.json` — website candidate, missing, invalid and blocked-link totals with operations previews.
- `assets/js/aishe-search-worker.js` — off-main-thread index and website-status loading with capped search.
- `assets/js/aishe-registry-search.js` — registry-only UI, exact curated-duplicate suppression and source warnings.

Full state/category shards are not required by the production search page and are not downloaded by visitors.

## Current website-verification totals

| Status group | Identities |
|---|---:|
| Safe website candidates | 61,302 |
| Single-host candidates | 47,426 |
| Shared-host candidates | 13,876 |
| Missing website values | 9,486 |
| Authority links | 24 |
| Aggregator links | 8 |
| Social links | 27 |
| Generic hosted-platform links | 588 |
| Invalid URLs | 406 |
| Total unsafe or invalid values | 1,053 |

Safe candidates still require independent identity and ownership verification. They are not counted as fully enriched institution profiles.

## Website verification statuses

Every one of the 71,841 AISHE identities receives exactly one deterministic status during the protected build:

- `candidate-single-host` — one identity uses the host in the current snapshot; independent institution ownership verification is still required.
- `candidate-shared-host` — multiple identities use the host; campus, group or affiliation ownership requires manual review.
- `missing` — no website value is listed.
- `invalid-url` — the listed value cannot be normalized to a safe HTTP or HTTPS URL.
- `blocked-authority` — the link points to a government directory, regulator or authority rather than an institution-owned site.
- `blocked-aggregator` — the link points to an aggregator or encyclopedia and is not used as evidence.
- `blocked-social` — the link points to a social or media platform and is not used as evidence.
- `blocked-platform` — the link points to a generic email, search or hosted-page platform and cannot establish institution ownership.

The browser displays usable links as **AISHE-listed website**, not **Institution website**. A link becomes a verified Scholyn institution website only after reviewed identity and host-ownership checks.

## Search performance and safety controls

- The compact index is parsed and searched in a Web Worker.
- A blank query returns no registry rows.
- Search requires at least two characters.
- No more than 100 results are returned to the page.
- Exact curated Scholyn name-and-state matches are suppressed from AISHE results to avoid duplicate cards.
- AISHE-only cards do not link to fabricated Scholyn detail pages.
- Authority, aggregator, social, generic hosted-platform and invalid links are not exposed as institution website candidates.
- AISHE-only IDs never enter the SEO manifest or sitemaps.

## Refresh and build workflow

```bash
npm run data:aishe:refresh
npm run data:aishe:websites
npm run build
```

The refresh workflow:

1. reads the latest closed survey value from the official service;
2. requests universities, colleges and standalone institutions from official AISHE endpoints;
3. normalizes websites and basic identity fields;
4. rejects duplicate AISHE codes;
5. writes the compact search index and local audit shards;
6. records list/count and historical-snapshot discrepancies;
7. promotes a compact production manifest;
8. validates the full compact index before release.

The website-status workflow:

1. reads all compact AISHE rows in source order;
2. safely normalizes HTTP and HTTPS candidates;
3. blocks authority, aggregator, social and generic hosted-platform hosts from institution-link presentation;
4. detects hosts shared by multiple identities;
5. writes one status row per identity plus an operations summary;
6. validates count coverage, identity order, status totals and link safety;
7. stages both generated outputs for protected synchronization.

The regular build validates the committed compact snapshot but does not make AISHE network requests. This keeps deployment reproducible.

## Enrichment workflow

AISHE results become curated Scholyn records only through separate official-source review:

1. confirm the canonical identity, state, district and institution type;
2. verify that the website is institution-owned and current;
3. verify programme pages, admission routes, fee sources, scholarships, accreditation, facilities and contact details;
4. omit unsupported intake, cut-off, ranking, placement and outcome claims;
5. set last-review and next-review dates;
6. merge the reviewed record through an institution override pack;
7. regenerate duplicate-identity, coverage, AISHE queue, SEO, crawl and site checks.

Curated records remain authoritative and are never overwritten by registry-only data.
