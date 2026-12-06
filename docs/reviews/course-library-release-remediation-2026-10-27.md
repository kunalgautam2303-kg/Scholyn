# Scholyn PR #221 — release-blocker remediation, 27 October 2026

This report supersedes the 25 October release hold. Source investigation was performed on **26 October**; final build and browser verification continued on **27 October**. The starting validated commit was `cc6650e331894b926f0346650a52923cb9f6bb85`. The exact pushed release-review commit and its available GitHub CI results are published in the PR description.

**Final disposition: local production validation passed; the scoped public-release remediation is ready for reviewer approval, subject to normal PR review and any required GitHub CI.** No known unsupported-public-claim blocker remains. Source-access warnings, framework evidence gaps and protected-workflow limits remain explicitly disclosed. No merge, deployment, Firebase configuration change or real account/data change occurred.

## Evidence blockers resolved

1. **TANUVAS 2025–26 prospectus:** normal HTTPS GET returned 404 for the original exact-year prospectus and inspected variants. Search-reader text could not be authenticated against a retrievable matching PDF. It is retained only in research history. Unsupported historical marks, examination question count/duration and selection weighting were removed from public fields, FAQs, active citations and claim mappings. No other year's rules were substituted.
2. The Poultry Science guide now uses six independently read official TANUVAS sources for the exact qualification, department curriculum, listed duration, general veterinary-degree entry, public-institution ownership and appropriately dated research/facility evidence. The undated admissions page does **not** establish the 2025–26 or 2026–27 cycle's numerical requirements, dates, seats or examination format. This uncertainty remains explicit. A failed link is not treated as programme closure.
3. **Exact non-honours Food Nutrition and Dietetics:** removed unsupported ICAR recognition/admission/duration attribution. The Mangalore University semesters I–IV syllabus supports only its exact title and limited curriculum scope. Shree Devi's PCB/three-year example is explicitly a **private-provider example**, not a public-campus or national rule. Related MPUAT/TNAU honours awards are not substituted. Public-provider, full-curriculum, admission and professional-scope evidence gaps remain.

## Source-access classification

The original **31 unverified supporting URLs** were independently rechecked with normal TLS validation and actual response/document inspection:

| Outcome on 26 October | URLs | Meaning |
| --- | ---: | --- |
| Recovered and relevant content inspected | 10 | Earlier GEC/CET failures were transient network/access outcomes. |
| NCISM HTTP 409 challenge responses | 16 | Original documents were not served to unauthenticated GET; identical cookie/reload responses support an access-control classification. This is not proof of removal. |
| Expired certificates | 3 | Two ICAR URLs and the NCISM/CIHTS brochure endpoint failed normal certificate validation. TLS was not bypassed. |
| India Code response timeouts | 2 | No missing document or server-side 5xx status was established. |
| Confirmed missing documents among these 31 | **0** | TANUVAS is a separate, confirmed historical 404. |

The completed GEC, CET, BSRMS and 13 NIA programme reviews retain claim-level supporting evidence from inspected exact documents, recorded scopes and corroborating official/institution sources. Cached-PDF hashes were measured during this investigation; historical provenance derives from the recorded exact source URL and matching internal document identity, **not** an independent timestamp or digital signature.

The broader final active-citation audit covers **507 unique URLs**: **487 reachable, 16 access-control responses, two expired-certificate endpoints and two timeouts**. The newly failing NID admissions certificate is corroborated by the reachable official NID M.Des programme page for the published generic M.Des/DAT claims. The two unsupported ICAR associations and unavailable TANUVAS prospectus are outside the active supporting-source set.

**Remaining source-access warnings are noncritical to the scoped claim set.** Successful HTTP responses alone do not verify claims. An unavailable source without alternative evidence would still block any dependent public claim; it must be removed or qualified rather than promoted to a pass.

Structured evidence:

- [Claim-level investigation and remediation](course-library-source-remediation-2026-10-26.json)
- [507-URL availability audit, bound to final course-data SHA-256](course-library-official-link-audit-2026-10-26.json)

## Directory and registration fixes

- Six explicitly documented Delhi university aliases are consolidated for discovery only. Stable IDs, AISHE code, exact reviewed names, official website, state and country guard the mapping. No fuzzy-name or shared-domain merging occurs.
- The production optimizer replaces the full directory client with `curated-institution-search.js`. Browser QA caught that a static-link-only correction did not fix this path. The compact generated index now carries the six guarded alias mappings while retaining **all 15,683 source rows**.
- Compact search filters first, then consolidates matching aliases. A canonical card wins when both rows match; an alias-only query retains a matching card and opens the published canonical detail. This avoids legacy query IDs that the detail loader excludes as non-indexable. Distinct campuses, type/stream filters and pagination remain intact. All **804 existing rich detail URLs** remain generated; the static university discovery list contains **798** entries.
- Registration password controls have distinct accessible names, associated labels, `aria-controls` and decorative-eye hiding in deployed pages and maintained source mirrors. IDs, handlers, required/readonly conditions and form behavior are preserved. Authentication, invitation, OTP and membership logic is unchanged.

## Preserved content

- **229 course identities and URLs**, with **226 consolidated discovery cards**.
- **176 programme reviews**: 173 supplemental reviews plus the three previous NIFT examples.
- **43 explicitly incomplete framework profiles**, with their specific evidence gaps intact; no status promotions.
- Ten original authored guides remain outside the 216-profile review backlog.
- Only the TANUVAS and exact non-honours nutrition research records changed. Baseline course identity/slug SHA-256 remains `4e1e3c7a290fb4aef5f4c277c355f1aacd48846e309eea556d40bd9040f1b9a6`.

## Final validation results

| Check | Final-source result |
| --- | --- |
| Environment and dependencies | Node.js 22.23.2, npm 10.9.8; exact dependency manifests unchanged; root dependency tree empty. Earlier `npm ci` passed. |
| Official production command | `npm run production:build` **exit 0**. This repository has no `production` script. |
| Full automated suite | **731 passed, 0 failed, 0 cancelled, 0 skipped**. |
| Production/content/security/source structure | All integrated gates passed, including canonical data, source boundaries, publication/SEO, local-link integrity, JavaScript syntax and production security. |
| Two-pass canonical generation | `npm run generated:idempotence` **exit 0**, deterministic across both complete generation runs. |
| Final course URLs | **458/458 browser checks:** all 229 URLs at desktop 1440 × 900 and mobile 390 × 844. |
| Final search/filter matrix | **1,988/1,988 cases:** 994 per viewport, including all 45 area/level combinations with blank/unmatched queries and all 226 card titles in four filter contexts. |
| Public pages and controls | **30/30 page checks and 38/38 targeted flows** passed. |
| Browser console | **Zero captured warnings or errors** across final sessions, including the Career Library flow. The former `getCareerSummary` error was not observed. |
| Artifact integrity | **8,857 actual files**, including the optimization report; hosting-footprint validation passed. Every artifact file retained the same SHA-256 during QA. All 229 course HTML files and the corrected directory/registration assets match final generated source. |
| Preserved university URLs | All **804** rich university detail pages exist in the final artifact; no tracked deletions. |

Final browser checks used the completed production artifact on a fresh localhost origin (`127.0.0.1:5511`) to avoid stale cached index/assets. Course checks covered exact heading/canonical, fourteen required sections, loaded institution-index states, source links, evidence-gap disclosures, images and horizontal overflow. The three consolidated alternate course routes remain accessible.

Targeted flows covered six unique Delhi central-university cards on desktop/mobile; all six canonical detail destinations; JMI/JNU alias navigation; independent keyboard password visibility for all three registration roles; login required fields; role links; unauthenticated assessment redirection; NEET search; FAQ search/disclosure; and named Waterloo search, directory context and comparison selection. Career → Course → Career navigation retained Actuarial Sciences and its three expected roles without unrelated Engineering results. TANUVAS uncertainty and the nutrition framework/private-provider distinction were inspected in final rendered HTML.

The artifact-manifest SHA-256 is `b82a3869a76b56f566436c7178eeb6bf77f46f040996fadbb8942e3fa9de5276`. The active citation audit matches final `data/courses.json` SHA-256 `f85afeb27463821be0fafa14f1b08eb05fde78ea4312a338c1c8e46a2ab00930`.

Local logs are retained as `tmp/release-production-final-compact-2026-10-27.log` and `tmp/release-idempotence-final-compact-2026-10-27.log`. Final browser JSON/screenshots are under `C:\Users\Administrator\Documents\CareerGuide\tmp\browser-qa-release-221-final-2026-10-27\`. Earlier artifacts, the static-only directory attempt and the raw-query pilot oracle are excluded from final pass totals. Transient browser-control delays on large detail pages were followed by fresh DOM checks before recording success.

Generated differences were reviewed: expected evidence text/citations, generated nutrition guidance, six compact-index alias annotations, sitemap review dates and related-guide link ordering. No Firebase/security configuration change, source-record deletion, test removal or validation-gate relaxation was made.

## Limits and approval conditions

- Public login and registration interfaces are in scope. **Authenticated student, counselor, school, subscription, OTP, payment, membership and assessment workflows remain unverified** because dedicated test accounts were unavailable. No real records or form submissions were made.
- The 43 framework guides remain intentionally incomplete; their visible boundaries are part of the release condition, not missing facts to fabricate.
- The directory retains broader source-limited institution records and enrichment queues. Six proven display aliases were corrected; this is not a claim that every national institution record has complete current programme, fee or placement evidence.
- The repository defines GitHub workflows. Empty available check/status/run results mean **CI unverified**, not CI passed or workflows absent. The exact final-head result is recorded in the PR description; normal reviewer and required-check policy still applies.
- Production remains unchanged. PR #221 must be reviewed separately; this work neither merges it nor deploys it.
