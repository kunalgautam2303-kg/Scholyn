# Institution data architecture

Scholyn uses one canonical source per reviewed data domain while preserving separate registry, staging, generated and archive responsibilities.

```text
data/
├── institutions/          canonical reviewed identities and claims
├── registry/              audited AISHE source snapshots
├── staging/               pending review, conflicts and work queues
├── generated/             deterministic build output; never hand-edited
└── archive/               retired legacy batches retained for audit
```

## Canonical contract

`data/institutions/institutions.json` owns canonical reviewed identities. Programmes, admissions, fees, placements, accreditation, rankings, facilities, contacts, scholarships, hostels and social links each have one domain file. Every domain record has a stable `id` and an `institutionId` foreign key.

`data/institutions/verification.json` links evidence to a dataset and one or more stable record IDs. A verified changing claim requires an official source and `lastVerified`. Website verification never implies that another domain is verified.

Registry-only AISHE facts cannot populate or overwrite reviewed canonical claims. Runtime loaders join canonical domain files exclusively through `institutionId`. The Phase 1 registry profiles remain a separate identity-only publication type.

## Migration guarantees

The 108 retired batch files remain in `data/archive/institution-batches/`. The migration records:

- SHA-256 provenance for every source batch;
- an immutable legacy-ID-to-canonical-ID map;
- every conflicting legacy value and its explicit resolution;
- exact output parity with the protected pre-migration master.

The completed migration preserves 1,645 source rows as 1,558 canonical identities: 1,417 public and 141 internal-only. It records 288 explicit conflicts with zero unresolved conflicts. This is a structural migration, not new institution enrichment.

## Required gates

```bash
npm run data:institutions:validate
npm run data:institutions:generate
npm run data:institutions:check
npm run build
npm run production:build
```

The validators reject missing or duplicate stable IDs, unknown foreign keys, duplicate canonical AISHE IDs, verified claims without official sources, changing verified claims without `lastVerified`, unresolved migration conflicts, missing assets, stale or manually changed generated indexes, and retired-layer runtime access.

Deep official-source review remains pending for 71,809 AISHE identities. No registry identity, website candidate or migration row may be promoted as a reviewed programme, admission, fee, approval, ranking, placement or outcome claim without domain-specific evidence.
