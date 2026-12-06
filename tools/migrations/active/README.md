# Active Migration Tools

Target home for current migration helpers that are still relevant to active
work.

Current helpers:

- `plan-r7-institution-directory.mjs` performs the R7 dry-run plan for sharding
  the current institution directory into `content/institutions/directory/`
  without writing those shards. The plan disambiguates duplicate future content
  slugs with institution-id suffixes and preserves current publication-index
  slugs.

  Default use:

  ```bash
  npm run repo:r7
  ```

  Write mode is explicit and should be used only after approval:

  ```bash
  npm run repo:r7 -- --write
  ```

  Write mode refuses to run if `content/institutions/directory/` already
  contains JSON files. Once content shards exist, the dry-run report compares
  them against the current legacy canonical directory and fails on parity drift.

  The write path is covered on an ignored fixture tree by:

  ```bash
  npm run repo:r7:write-fixture
  ```

- `plan-r7-institution-details.mjs` performs the R7 dry-run plan for the first
  capped batch of enriched institution detail folders under
  `content/institutions/details/`. It uses publication-index records as the
  eligible set and defaults to 500 planned institutions.

  Default use:

  ```bash
  npm run repo:r7:details
  ```

  Write mode is explicit and should be used only after the fixture validator
  passes:

  ```bash
  npm run repo:r7:details -- --write
  ```

  Write mode refuses to run if `content/institutions/details/` already contains
  JSON files. Once target details exist, the dry-run report compares them
  against the current details plan and fails on parity drift.

  The batch size can be changed for planning only:

  ```bash
  $env:SCHOLYN_R7_DETAILS_LIMIT = "750"
  npm run repo:r7:details
  ```

  The write path is covered on an ignored fixture tree by:

  ```bash
  npm run repo:r7:details:write-fixture
  ```
