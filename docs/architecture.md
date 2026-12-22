# Scholyn Repository Architecture

Scholyn is migrating toward a clearer repository architecture without changing the
public website, Firebase behavior, authentication rules, SEO URLs, or deployment
contract during the move.

The target repository categories are:

```text
Application code       -> src/
Human-reviewed content -> content/
Static public assets   -> public/
Engineering tools      -> tools/
Tests                  -> tests/
Configuration          -> config/
Documentation          -> docs/
Local QA artifacts     -> .artifacts/
Production build       -> _site/
GitHub automation      -> .github/
```

See [the current ownership map](core-structure.md) for the actual canonical implementation and compatibility entries.

The current production layout remains authoritative until each subsystem has
been migrated and proven equivalent. Legacy roots such as `assets/`, `data/`,
`scripts/`, top-level HTML pages, and generated SEO outputs must not be removed
or rewritten as part of the initial architecture scaffolding.

## Public URL Invariant

Repository paths and public URLs are separate concerns. A file moving into
`src/`, `content/`, or `tools/` must not change existing public URLs such as:

```text
/
/careers/
/exams/
/universities/
/institutions/
/study-abroad/
/assessment/
/student/dashboard.html
/school/dashboard.html
/counselor/dashboard.html
/dashboard/
```

Canonical URLs, sitemaps, Firebase routes, robots rules, and live verification
must continue to match the existing release contract.

## Target Top-Level Responsibilities

`src/` is for human-edited application code. It will eventually hold page
controllers, reusable components, domain features, Firebase client modules,
shared libraries, and styles.

`content/` is for human-reviewed factual content. It is not a dumping ground for
generated reports, temporary audits, caches, or deployment output.

`tools/` is for build, data, SEO, validation, migration, and release automation.
Existing npm commands must remain stable even when scripts move internally.

`config/` is for environment-neutral configuration for Firebase, SEO, routing,
validation, security, and deployment defaults. Secrets stay in external secret
stores, not in this repository.

`public/` is for direct static assets such as icons, brand images, fonts,
manifests, and files intentionally served as-is.

`.artifacts/` is for local or CI-produced reports. It is ignored by Git.

Repository validation starts with `npm run repo:architecture` for scaffold and
policy checks, phase-specific `repo:r*` guards for each migration lane, and
`npm run repo:surface` for public URL, canonical, sitemap, Firebase, and public
JSON/data-count snapshots. The current phase evidence is recorded in
`docs/repository-migration-status.md`.

## Migration Principle

Every migration step follows this sequence:

```text
move or scaffold
preserve behavior
validate
compare generated output when relevant
commit one subsystem
move to the next subsystem
```

Do not mix repository movement with product features, route changes, visual
redesigns, SEO policy changes, or factual data enrichment.
