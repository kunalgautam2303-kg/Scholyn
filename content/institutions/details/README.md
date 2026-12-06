# Institution Details

Target location for enriched institution detail folders.

Only institutions with reviewed official-source detail data should have folders
here. Do not create empty detail folders for every AISHE identity.

The current R7 details guard plans and validates the capped publication-index
detail batch:

```bash
npm run repo:r7:details
```

By default it writes only `.artifacts/validation/r7-institution-details-plan.json`.
Explicit `--write` mode materializes the planned detail files and refuses to run
when target detail JSON already exists.

The write path is guarded by:

```bash
npm run repo:r7:details:write-fixture
```
