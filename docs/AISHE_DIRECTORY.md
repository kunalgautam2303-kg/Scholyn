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
- accreditation, rankings, placements or outcomes.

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
- `assets/js/aishe-search-worker.js` — off-main-thread index loading and capped search.
- `assets/js/aishe-registry-search.js` — registry-only UI, exact curated-duplicate suppression and official-source warnings.

Full state/category shards are not required by the production search page and are not downloaded by visitors.

## Search performance and safety controls

- The compact index is parsed and searched in a Web Worker.
- A blank query returns no registry rows.
- Search requires at least two characters.
- No more than 100 results are returned to the page.
- Exact curated Scholyn name-and-state matches are suppressed from AISHE results to avoid duplicate cards.
- AISHE-only cards do not link to fabricated Scholyn detail pages.
- Registry results link only to a safely normalized listed website, when available, and the official AISHE directory.
- AISHE-only IDs never enter the SEO manifest or sitemaps.

## Refresh workflow

```bash
npm run data:aishe:refresh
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

The regular build validates the committed compact snapshot but does not make network requests. This keeps deployment reproducible.

## Enrichment workflow

AISHE results become curated Scholyn records only through a separate official-source review that verifies the institution identity and required student-facing fields. Curated records remain authoritative and are never overwritten by registry-only data.
