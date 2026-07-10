# AISHE Higher Education Institution Directory

Scholyn imports the public Higher Education Institution Directory maintained by the Department of Higher Education, Ministry of Education, Government of India.

## Data semantics

The AISHE website currently identifies 2024 as its latest closed survey value, while its final-report page still lists AISHE 2021–22 as the latest final report. The public directory is a live registry and can change between requests.

For that reason, Scholyn labels imported records as:

- **AISHE registry-only**;
- `reviewStatus: registry-only`;
- not independently verified for courses, fees, admissions, accreditation or placements;
- not automatically indexable as a fully researched institution page.

An AISHE directory entry is evidence that a code and basic institution record are present in the public directory. It is not, by itself, a promise that every field is current or that a programme has a separate professional approval.

## Current snapshot

Snapshot retrieved 9 July 2026:

| Category | Imported list records |
|---|---:|
| Universities / university-level institutions | 1,420 |
| Colleges | 53,615 |
| Standalone institutions | 16,806 |
| Degree-linked university + college entries | 55,035 |
| All directory entries | 71,841 |

The public AISHE count-summary endpoint reported 52,300 colleges during the same import, while the list endpoint returned 53,615. Both values are preserved in `data/aishe/manifest.json`; the importer never silently forces one endpoint to match the other.

The user-supplied 2023–24 snapshot of 1,289 universities, 48,246 colleges and 15,221 standalone institutions is retained in the manifest as comparison metadata. It is not presented as the current live directory total.

## Files

- `data/aishe/manifest.json`: source, retrieval date, schema, totals, discrepancies and shard list;
- `data/aishe/search-index.json`: compact nationwide search index;
- `data/aishe/{category}/{state}.json`: full state/category shards;
- `data/aishe/coverage-report.json`: human-readable audit summary.

AISHE codes are stable Scholyn registry IDs:

- `U-…` for universities or university-level institutions;
- `C-…` for colleges;
- `S-…` for standalone institutions.

## Refresh and validation

```bash
npm run data:aishe
npm run data:aishe:validate
npm run build
```

The importer uses the official directory API and the operating system certificate store. It:

1. reads the latest closed survey value;
2. requests all three directory categories;
3. normalizes websites and basic fields;
4. rejects duplicate AISHE codes;
5. writes a compact search index and state/category shards;
6. records any discrepancy with the supplied snapshot and with AISHE’s count-summary endpoint.

The regular build validates the committed snapshot but does not refresh it from the network. This keeps deployments reproducible.

## Product behavior

The University & College Directory loads the compact index, merges exact single-match AISHE identities into existing Scholyn-curated records, and retains unmatched records as registry-only profiles. Users can:

- search by AISHE code, name, district, state, management or affiliating university;
- filter universities, colleges and standalone institutions;
- open a basic detail view;
- follow the website stored in AISHE when one exists;
- see explicit warnings where course, fee, admission, approval and placement evidence is absent.

The state/category shards are available for future course-level enrichment without forcing every visitor to download all full records.
