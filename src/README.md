# Source Application Code

This directory is the target home for human-edited Scholyn application code.

Production code still lives in the legacy static layout during the migration.
Do not move live HTML, JavaScript, CSS, or Firebase code here until the relevant
subsystem has a compatibility plan and validation coverage.

Target areas:

- `pages/`
- `components/`
- `features/`
- `firebase/`
- `lib/`
- `styles/`


## Active ownership and removed duplicates

The source-root public routes and assets remain authoritative during the
compatibility migration. The previously materialized HTML, JS and CSS
snapshots that had no remaining callers are retired, not public source.

Only the referenced 46 parity copies in
`tools/shared/application-mirror-policy.mjs` remain. Genuine application
modules and the original root implementations are unchanged. Do not
recreate removed copies: `npm run repo:r9` checks approved copy ownership and
`npm run repo:r9:write` verifies without duplicating code again.
