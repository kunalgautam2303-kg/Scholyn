# AISHE Higher Education Institution Registry Search and Phase 1 Profiles

Scholyn uses the public Higher Education Institution Directory maintained by the Department of Higher Education, Ministry of Education, Government of India as a separate national identity and discovery layer.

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

For that reason, every Phase 1 page is labelled as an **AISHE registry identity profile** and contains explicit decision safeguards. It must not imitate or replace a reviewed Scholyn institution profile.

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

- `data/registry/aishe/search-manifest.json` — source, counts, schema, discrepancies and search/performance controls.
- `data/registry/aishe/search-index.json` — compact nationwide search rows.
- `data/registry/aishe/coverage-report.json` — readable snapshot audit.
- `data/staging/institutions/official-website-status-index.json` — one compact website-status row per AISHE identity.
- `data/staging/institutions/official-website-verification-summary.json` — website candidate, missing, invalid and blocked-link totals with operations previews.
- `data/phase1-institution-catalog-policy.json` — Phase 1 merge precedence, sorting, clean-URL and publication controls.
- `data/national-institution-enrichment-policy.json` — evidence-safe baseline and deep-review publication contract for all identities.
- `data/generated/institutions/national-enrichment-index.json` — compact 71,841-row enrichment ledger generated during the protected build.
- `data/generated/institutions/national-enrichment-summary.json` — nationwide coverage, evidence-tier, website-state and review-shard totals.
- `assets/js/aishe-search-worker.js` — off-main-thread index and website-status loading with capped search.
- `assets/js/aishe-registry-search.js` — search UI and routing to clean registry profiles.
- `scripts/validate-phase1-institution-source.mjs` — validates all 71,841 codes, categories, website statuses and curated precedence.
- `scripts/build-phase1-institution-site.mjs` — generates the complete production directory artifact.
- `scripts/validate-phase1-institution-site.mjs` — validates every expected identity page and sitemap URL.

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

The browser displays usable links as **AISHE-listed website candidate**, not **Institution website**. A link becomes a verified Scholyn institution website only after reviewed identity and host-ownership checks.

## Phase 1 page architecture

The production build generates one permanent clean profile for every AISHE code:

```text
/institutions/universities/u-0001/
/institutions/colleges/c-0001/
/institutions/standalone-institutions/s-0001/
```

The exact code determines identity and prevents slug collisions. The national catalogue is sorted by:

1. normalized institution name;
2. state or union territory;
3. category;
4. AISHE code.

The build also generates:

- `/institutions/` national hub;
- category hubs;
- state and union-territory hubs;
- paginated listings capped at 250 identities per page;
- institution sitemap shards capped at 25,000 URLs;
- a deployment coverage report.

Generated Phase 1 files remain in `_site` and are not committed to Git.

## Curated-data precedence and duplicate control

Phase 1 never overwrites the existing College, University and Institute Library.

Merge precedence is:

1. reviewed institution-owned and official-authority enrichment;
2. curated Scholyn canonical record;
3. professional-regulator or official directory identity;
4. AISHE registry identity.

Matching uses exact AISHE code first. A unique exact normalized institution-name and state match is the fallback. Empty registry values never erase populated curated values.

Where an approved clean Scholyn page already exists, the AISHE identity profile yields canonical precedence to that page and remains available for identity routing without creating a duplicate indexed canonical page.

## Search performance and safety controls

- The compact index is parsed and searched in a Web Worker.
- A blank query returns no registry rows.
- Search requires at least two characters.
- No more than 100 results are returned to the page.
- Existing Scholyn records are marked rather than hidden.
- Search cards link only to clean Phase 1 registry profile URLs, not query-string detail pages.
- Authority, aggregator, social, generic hosted-platform and invalid links are not exposed as institution website candidates.
- Phase 1 profiles enter dedicated institution sitemap shards only after full production-artifact validation.

## Refresh and build workflow

```bash
npm run data:aishe:refresh
npm run data:aishe:websites
npm run data:phase1:validate
npm run build
npm run production:build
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

The Phase 1 production workflow:

1. validates exactly 71,841 unique identities and one website status per identity;
2. preserves and indexes existing curated records for precedence matching;
3. sorts the full catalogue deterministically;
4. assembles a clean `_site` artifact;
5. generates all entity pages and directory hubs;
6. generates dedicated sitemap shards and updates the root sitemap index;
7. validates every expected path, sitemap total, canonical tag and decision safeguard;
8. deploys only after the protected pull-request checks pass and the guarded merge reaches `main`.

The regular build validates the committed compact snapshot but does not make AISHE network requests. This keeps deployment reproducible.

## Nationwide enrichment contract

Every AISHE identity is baseline-enriched during the protected build. Baseline completion requires a permanent profile plus registry metadata completeness, source traceability, website state, evidence tier, review state, deterministic work shard and next action. The validator rejects missing or duplicate identities and requires exactly 71,841 ledger rows.

The 71,841 identities are divided into 144 deterministic deep-review shards of at most 500 records. The generated baseline currently contains 32 exact AISHE-linked deep official-source-enriched records, 35 curated-reviewed records, 374 curated source-limited records, 60,874 website candidates pending ownership review and 10,526 registry-identity-only records. This makes the remaining 71,809 deep official-source reviews measurable without treating pending website candidates or missing values as verified facts.

Baseline enrichment never auto-publishes programmes, admissions, fees, scholarships, approvals, accreditation, rankings, placements, salaries or outcomes. Those fields still require current institution-owned or official-authority evidence. The existing UI design is unchanged.

## Enrichment workflow

A Phase 1 identity becomes a fully curated Scholyn record only through separate official-source review:

1. confirm the canonical identity, state, district and institution type;
2. verify that the website is institution-owned and current;
3. verify programme pages, admission routes, fee sources, scholarships, accreditation, facilities and contact details;
4. omit unsupported intake, cut-off, ranking, placement and outcome claims;
5. set last-review and next-review dates;
6. merge the reviewed record through an institution override pack;
7. regenerate duplicate-identity, coverage, AISHE queue, SEO, crawl and site checks.

Curated records remain authoritative and are never overwritten by registry-only data.
