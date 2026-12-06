# Institution Data Loaders

Target home for institution directory, detail and evidence loaders.

Current production loaders remain under `scripts/` until application migration
and parity checks are complete.

Available migration-safe entry points:

- `loadInstitutionDirectory()`
- `getInstitutionDirectoryRecord(id)`
- `loadInstitution(id)`
- `loadInstitutionDetails(id)`
- `loadInstitutionProfile(id)`
- `loadInstitutionCourses(id)`
- `loadInstitutionFees(id)`

These functions prefer `content/institutions/directory/` and
`content/institutions/details/` when reviewed source shards exist, then fall
back to the current canonical `data/institutions/` layer. Do not wire them into
public page generation until generated-output parity has been captured.

For migration validation, `loadInstitutionDirectory({ source: 'content' })`
forces the target content layer and `loadInstitutionDirectory({ source:
'legacy' })` forces the current canonical layer. The default source is `auto`.
