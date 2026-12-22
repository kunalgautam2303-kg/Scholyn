# Scholyn core ownership map

This map describes the active repository, not an aspirational rewrite. A
pure structural change must preserve all public routes, factual records,
Firebase project/rules, browser storage contracts and published bytes.

| Area | Authoritative location today | Direction |
| --- | --- | --- |
| Public pages and browser code | Root route folders, `assets/` | Move into `src/` incrementally with deterministic materialization at the old public URL. Never edit two copies. |
| Reviewed library content | Active loaders and documented `content/` and `data/` sources | Move only with record, ID, evidence and foreign-key parity. |
| Static media | `assets/` | Migrate to `public/` after resolving references and verifying the deployed file paths. |
| Engineering commands | Five relocated tools listed below; remaining active scripts stay in `scripts/` | `tools/` is the target; thin compatibility entries are not implementations. |
| Tests | Root `tests/*.test.mjs` via `tools/tests/run-node-tests.mjs` | Categorized entries import the original suites; do not execute both roots and category aliases together. |
| Firebase configuration | Root `firebase.json` and `firestore.rules` | Preserve exact public behavior; Firebase rule/data releases are independent. |
| Deployment | Protected `main` -> GitHub Actions -> Firebase Hosting | Only after reviewed approval. Development preview is separate. |
| Production build | `_site/` | Generated, ignored, never edit by hand. |
| Local reports | `.artifacts/`, `.seo/`, `.deployment/` | Generated, not source. |
| Archive | `data/archive/` | Keep evidence/provenance until every dependency is accounted for. |

## First consolidation pass

The baseline tree at PR #39's base contained 11,067 tracked files, including
1,632 provenance/archive files. The pre-migration R3 inventory reported 36
divergent tool mirrors. Those mirrors were not a reliable second source tree.

This pass promotes the site validator, JavaScript syntax validator,
Study Abroad validator, Phase 4 validator, and Node test runner into their
canonical `tools/` lanes. The original `scripts/` entry points forward
unchanged arguments/exit behavior. The five npm command names remain stable.
The updated base (PR #42) already excludes the internal `tools/` tree and other
build-only inputs. This pass preserves its Hosting whitelist unchanged and
adds a guard that verifies no tool files are present in either artifact and
thoroughly compares the complete public path set.
The ownership registry is `tools/shared/core-tool-ownership.mjs`.

81 existing duplicate/stale tool implementations now forward to their active
legacy scripts. Two special existing mirrors (the guarded AISHE CLI and Python
extractor) are retained for language/entry-point parity review. No previously
active implementation is discarded. 114 existing categorized test paths now
import their authoritative root suite; the current runner executes root tests
once and continues to exclude browser-only suites. The historic mirror-writing
commands now verify ownership instead of regenerating duplicate implementations.

## Application mirror retirement

The audited main tree at `b93e8b36139926b5a0534f43bab32882ecb7c78b` held 1,027
legacy HTML snapshots and 104 mapped JS/CSS mirror files. We identified
exactly 46 copies referenced by tests/workflows and preserved them. Eight
referenced stale copies were synchronized from their current authoritative
runtime files, never the reverse.

Removed 1,004 unused HTML snapshots (including 526 orphan snapshots of
routes no longer present in the source web root) and 81 unused mapped JS/CSS
copies. The removed bytes are recoverable from the immutable baseline Git
revision; no original runtime page, asset, content record, archive or
Firebase file was removed. The Hosting whitelist already excluded the
entire source-mirror tree before this change.

The explicit retained/retired ownership policy is
`tools/shared/application-mirror-policy.mjs`. The R9 inventory rejects
recreated snapshots or stale retained copies; the historical mirror write
command is now a verification-only compatibility check. New source
authoring lanes still require a reviewed materialization plan.

## Safety gates

- `npm run repo:r3` and `npm run repo:r4` validate compatibility routes and detect divergent code.
- `npm run repo:r3:write`/`repo:r4:write` are non-overwriting compatibility checks.
- `npm run repo:surface -- --strict-content --compare BASELINE.json` includes newly added hubs, source configuration fingerprints, canonical URLs, sitemap contents and public HTML/data fingerprints. Use the same improved snapshot tool for both sides.
- Compare built path sets and public core bytes with a clean GitHub base checkout.
- Run production build, browser smoke and tests before requesting a separate release approval.

## Remaining lanes

1. Move domain-specific tools only as coherent modules with correct relative
   imports, then switch callers to the canonical target and retire the alias
   only after compatibility has been proven.
2. Migrate the remaining actual runtime application modules into `src/` only
   with a deterministic materializer and public path/byte parity. The unused
   snapshots have been removed; referenced compatibility copies remain until their callers move.
3. Consolidate content and assets by identity and verified source ownership.
   Archive evidence is not dead data. A generated page may still be necessary
   for GitHub Pages or a bookmarked link; no bulk removals until source,
   production, preview, canonical and sitemap parity pass.
4. Remove redundant compatibility paths last, only after the approved
   dependency inventory finds no caller. Git history at the baseline is the
   restore point. No force pushes, branch deletion or changes to Firebase.

Every phase should be a separate reviewed PR. Do not combine architecture work
with content, visual design, authentication or database changes.
