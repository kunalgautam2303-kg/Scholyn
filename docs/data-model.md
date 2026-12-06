# Scholyn Data Model

This document describes how Scholyn data is organized today and how it will map
to the target repository architecture.

## Current Authoritative Data Roots

The current production layout remains authoritative until a migration phase has
been completed and proven equivalent.

```text
data/registry/aishe/
data/staging/institutions/
data/institutions/
data/generated/institutions/
data/archive/institution-batches/
data/careers.json
data/exams.json
data/study-abroad.json
```

`data/institutions/` contains canonical reviewed institution domains joined by
stable `institutionId` foreign keys. Registry-only AISHE data never overwrites
reviewed Scholyn claims.

`data/generated/` contains deterministic indexes and deployment joins. These are
generated output, not human-edited factual source.

## Target Content Roots

The migration target is:

```text
content/careers/
content/exams/
content/institutions/
content/study-abroad/
content/shared/
```

The target content layer should contain human-reviewed facts and evidence only.
Temporary audits, generated reports, validation output and deployment artifacts
belong in `.artifacts/` or `_site/`, not in `content/`.

## Institution Model

Institution data has its own detailed model in
`docs/institution-data-model.md`. The target shape is:

```text
content/institutions/directory/
content/institutions/details/
content/institutions/registries/
content/institutions/evidence/
content/institutions/schemas/
```

The directory layer is lightweight and searchable. The detail layer is enriched
and section-specific. Generated public pages stay outside the source data layer.

## Migration Rule

Do not move a data source just because the target folder exists. Move one domain
only after:

1. A loader or compatibility entry point preserves existing callers.
2. Existing npm commands still work.
3. Data validation passes for that domain.
4. Public-surface snapshots and generated-output checks show no unexpected URL,
   canonical, sitemap or count drift.

Useful references:

- `docs/INSTITUTION_DATA_ARCHITECTURE.md`
- `docs/institution-data-model.md`
- `docs/AISHE_DIRECTORY.md`
- `docs/repository-migration-status.md`
