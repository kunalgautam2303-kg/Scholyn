# Institution Data Model

Scholyn institution data should use two source layers plus one generated public
layer:

```text
Level 1: Institution Directory
Level 2: Institution Detailed Data
Level 3: Generated Public Pages
```

The current canonical data under `data/institutions/`, `data/registry/`,
`data/staging/`, and `data/generated/` remains authoritative until the migration
is completed and validated.

## Level 1: Directory

Target path:

```text
content/institutions/directory/
```

This is the lightweight searchable layer for all institutions. It should contain
only enough information for search, filtering, cards, and routing:

```json
{
  "id": "aishe-u-0098",
  "name": "Delhi Technological University",
  "slug": "delhi-technological-university",
  "type": "University",
  "city": "Delhi",
  "state": "Delhi",
  "ownership": "Government",
  "streams": ["Engineering", "Management", "Design"],
  "shortDescription": "State university located in Delhi.",
  "officialWebsite": "https://example.edu/",
  "detailStatus": "enriched"
}
```

Directory records should be sharded into files of roughly 300 to 500
institutions each. Normal editable JSON files should stay comfortably below
1 MB where practical.

## Level 2: Details

Target path:

```text
content/institutions/details/{state}/{institution-slug}/
```

Only researched and official-source-enriched institutions should receive detail
folders. Do not create tens of thousands of mostly empty detailed folders.

An enriched institution can be split by claim domain:

```text
profile.json
courses.json
fees.json
admissions.json
placements.json
rankings.json
scholarships.json
facilities.json
evidence.json
```

This lets one official-source update touch one small file instead of rewriting a
large national dataset.

The first R7 detail migration batch should be planned from
`data/generated/institutions/publication-index.json`, not from the full
directory. The default guard caps the first batch at 500 enriched institutions
and leaves the remaining publication-index records deferred until the plan is
reviewed:

```bash
npm run repo:r7:details
```

The current target schemas cover `profile`, `courses`, `fees`, `admissions`,
`placements`, `rankings`, `scholarships`, `facilities`, and `evidence`.

## Registries And Evidence

Target registry path:

```text
content/institutions/registries/
```

Registry data, including AISHE, UGC, AICTE, NMC, COA, and other regulators, is
identity evidence. Registry identity alone does not verify programmes,
admissions, fees, accreditation, rankings, placements, salaries, or outcomes.

Target evidence path:

```text
content/institutions/evidence/
```

Evidence must point to official regulator, government, university, or
institution-owned sources. Aggregators do not replace unavailable official
evidence.

## Generated Public Layer

Generated pages and public indexes are build outputs. They belong in `_site/`
for deployment and, where committed compatibility is still required, in the
existing generated locations until the migration has a validated replacement.

Public page behavior remains governed by current publication gates:

- incomplete or unsupported claims stay missing;
- source-limited records are not promoted into verified public claims;
- indexable institution profiles require official programme/course evidence;
- public URLs and canonical URLs do not change during the repository migration.
