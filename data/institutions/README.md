# Canonical reviewed institution data

This directory is the only editable source for reviewed Scholyn institution claims. Each data domain has one canonical JSON file and every non-identity record joins to `institutions.json` through `institutionId`.

`verification.json` records evidence at dataset and record level. Verification of an institution website does not verify its programmes, admissions, fees, accreditation, rankings, placements or other changing claims.

Do not add AISHE registry-only identities here. Put pending imports and review work in `data/staging/institutions/`, keep audited registry snapshots in `data/registry/`, and regenerate deployment joins in `data/generated/institutions/`.

Run:

```bash
npm run data:institutions:validate
npm run data:institutions:generate
npm run data:institutions:check
```
