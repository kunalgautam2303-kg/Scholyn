# Repository Migration Status

Last updated: 21 August 2026

## Release vehicle

The non-destructive Scholyn repository migration is now represented by PR #143:

```text
refactor/repository-architecture -> main
```

PR #143 also contains the Phase 4 product-scale release work. The branch is the active protected release candidate; it is not considered complete merely because GitHub reports it as mergeable.

The canonical generated-output synchronization pass completed on the evidence-truth/test-repair head. Final protected checks are rerun on the synchronized state before merge.

## Migration objective

The repository is being reorganized without changing supported public URLs or weakening production, security, data, SEO or evidence controls.

Target ownership lanes:

```text
src/        human-edited application source and compatibility/source mirrors
content/    human-reviewed factual content
public/     static public assets
config/     configuration ownership lanes
tools/      engineering/data/SEO/validation/migration/release tooling
tests/      domain-organized automated tests
docs/       architecture/product/deployment/migration documentation
.artifacts/ ignored generated QA/validation evidence
_site/      generated deployable production artifact
.github/    CI/CD and repository governance
```

## Current architecture state

The migration has established:

- `src/`, `content/`, `public/`, `config/`, `tools/`, categorized `tests/` and `docs/` lanes;
- central shared path/config helpers under `tools/shared/`;
- institution compatibility loaders under `src/lib/data-loading/institutions/`;
- sharded institution directory content under `content/institutions/directory/`;
- sectioned institution detail content under `content/institutions/details/`;
- institution schemas, evidence and registry ownership lanes;
- mirrored tooling and categorized test architecture while legacy compatibility entry points remain where still required;
- GitHub governance templates and release/validation workflows;
- generated/local QA cleanup policy so build evidence does not become ordinary source history.

The migration remains deliberately compatibility-first. Legacy runtime/data/script paths are not removed until parity and production behavior are proven.

## Runtime validation boundary

Files named `*.source.html` under `src/` are non-deployable source/parity mirrors. They must not be treated as public runtime routes by `site:validate`; actual runtime HTML and the generated `_site` production artifact remain fully validated.

This distinction prevents false missing-link and duplicate-title failures without weakening validation of the deployable site.

## Institution data model

Current and migration ownership layers are:

```text
data/registry/aishe/                  audited AISHE identity snapshot
data/staging/institutions/            candidates, review queues and reports
data/institutions/                    canonical reviewed runtime data
data/generated/institutions/          deterministic generated indexes
data/archive/institution-batches/     legacy provenance
content/institutions/directory/       sharded identity directory
content/institutions/details/         per-institution sectioned details
content/institutions/registries/      regulator/registry ownership lane
content/institutions/evidence/        evidence ownership lane
content/institutions/schemas/         content contracts
```

The AISHE registry contains 71,841 deterministic identities.

## National enrichment correction

The release candidate now separates:

1. identity established;
2. official-domain candidate available;
3. curated/reviewed;
4. source-limited;
5. genuinely deep official-source enriched.

Baseline registry coverage can no longer masquerade as deep enrichment. A permanent AISHE profile, a candidate official domain, source-navigation links or placeholder text do not satisfy the deep state.

Deep records require substantive reviewed current primary evidence. The validator and automated tests enforce a non-zero continuing deep-review queue whenever the evidence does not support nationwide deep completion.

## Publication and SEO behavior

The intended publication contract is:

- weak/incomplete career and exam records remain excluded by semantic publication gates;
- internal course candidates are not public by default;
- institution pages require evidence sufficient for the claims they publish;
- empty sitemap categories are omitted;
- approved high-quality pages retain canonical and sitemap coverage;
- unapproved/weak pages remain excluded or `noindex`.

The release gate must verify that strict publication controls are excluding weak pages intentionally rather than accidentally deindexing valid established pages.

## Validation commands

Repository and release validation includes, at minimum:

```text
npm run repo:architecture
npm run data:aishe:validate
npm run data:validate
npm run data:institutions:check
npm run data:phase1:validate
npm run data:study-abroad:validate
npm run seo:crawl
npm run seo:validate
npm run phase4:validate
npm run site:validate
npm run site:syntax
npm test
npm run generated:idempotence
npm run production:build
```

The protected GitHub checks for PR #143 are:

```text
Scholyn Security Validation
Scholyn Data Validation
Scholyn SEO Build Check
Site quality checks
Synchronize generated output on pull requests
Deploy to Firebase Hosting on PR
```

## Release gate

PR #143 may merge only when the final documentation-inclusive head passes every required workflow and generated output is synchronized.

After merge:

```text
exact merged main SHA
-> read-only generated-output verification
-> npm run production:build
-> stamp _site/deployment-manifest.json
-> deploy Firestore rules + Hosting
-> verify live deployment-manifest SHA
-> verify home, libraries, auth and protected dashboards
-> verify Career Assessment/report and Product Scale Operations
-> verify representative institution profiles
-> verify robots and non-empty sitemaps
-> run Phase 4 and whole-site live smoke checks
```

Only then is the repository migration and Phase 4 production release complete.

## Restore principle

The migration remains non-destructive and must preserve recoverability until production verification is complete. No generated-output, evidence, security, SEO or public-route guard should be weakened merely to obtain a green check.
