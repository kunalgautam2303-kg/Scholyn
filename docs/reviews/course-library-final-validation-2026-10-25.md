# Scholyn PR #221 — final validation, 25 October 2026

**Production code/build validation passed. A clean release sign-off is withheld because official-source availability could not be fully verified.** No merge, Firebase deployment, production-setting change or real account/data change was performed.

This report supersedes the earlier release checkpoint. Validation started from `ddf7e456172f7d92cf7419a2ec72499eeb51b559` and includes the citation, evidence-boundary and Windows file-replacement fixes committed with this report. Application source was frozen during the final build, two-pass check and browser QA; subsequent additions are review documentation.

## Preserved content

- **229 original course records and public URLs**, with **226 consolidated discovery cards**.
- All **216** baseline framework profiles have individual research records: **173 programme-review records retained** and **43 explicitly partial/framework profiles**. The **three previous NIFT reviews** and **ten original authored guides** remain separate from that 216-profile count.
- The 43 partial profiles retain their missing-evidence disclosures. No facts or review promotions were invented to clear those gaps.
- Programme examples remain bounded to the named institution, qualification, curriculum and admission cycle; they do not establish universal national rules, employment guarantees or unrestricted professional-practice rights.
- The historical TANUVAS admission review remains a dated record, not a claim of successful fresh verification or unchanged 2026–27 conditions.

## Final automated validation

| Check | Actual result |
| --- | --- |
| Environment | Node.js 22.23.2; npm 10.9.8; Git Bash available to staging tests |
| Exact dependencies | Earlier `npm ci` passed; dependency manifests unchanged and root dependency tree empty |
| Official production command | `npm run production:build` **exit 0**; this repository has no `production` script |
| Full suite invoked by production build | **692 passed, 0 failed, 0 cancelled, 0 skipped** |
| Canonical two-pass output check | `npm run generated:idempotence` **exit 0**, deterministic output |
| Data/content/SEO/syntax/security | All checks in the complete production pipeline passed |
| Course publication integrity | **229 approved records, 229 generated pages and 229 course entities in the sitemap**, plus the hub |
| Local page integrity | Zero missing local links/assets, JSON parse errors, duplicate indexable titles, weak indexable descriptions or missing canonicals |
| Deployment artifact | **8,856 files, 598.4 MiB**, including successful public-institution and hosting-footprint validation |
| Diff review | No tracked deletions or Firebase/security configuration changes; whitespace check passed |

The final build log is `tmp/course-release-production-source-lock-fix.log`. The final generation log is `tmp/course-release-idempotence-source-lock-fix.log`. These local logs are intentionally ignored rather than published as application content.

## Fixes made during final validation

1. Replaced the unavailable AICTE handbook citation with the matching **2024–25 to 2026–27** handbook linked by Gujarat ACPC's official publication page. The source names its government-hosted copy and the relevant duration/eligibility tables; no programme admission facts were changed.
2. Replaced the broken shared IHM Chandigarh diploma page with the working official noticeboard. The noticeboard supports the named offering and contact context. Admission and curriculum mappings remain on the actual reviewed prospectus and NCHMCT schemes, rather than being inferred from a homepage.
3. Retained the unused IIT Bombay environmental curriculum comparator in research history, outside the DTU guide's supporting sources. A regression rejects using that excluded comparator as DTU curriculum evidence.
4. Made the unresolved historical TANUVAS prospectus outage visible in the Poultry Science guide. Its dated conditions were not replaced by an unrelated UG brochure, a different academic year's prospectus or generic admissions text.
5. Fixed intermittent Windows atomic-replacement failures without deleting or overwriting a locked destination. Identical content preserves the existing file and timestamp; Windows has a longer bounded retry window. A real Windows file-sharing lock lasting beyond the former retry window is tested, alongside unchanged-file and permanent-failure preservation checks.

No tests, validation gates, security settings or factual evidence requirements were disabled or relaxed.

## Fresh final-artifact browser QA

The browser used the successful **final production artifact**, served only on loopback at `127.0.0.1:5510`, after the last application/source changes.

- **458/458 course-route checks passed:** all 229 URLs at desktop **1440 × 900** and mobile **390 × 844**. Checks covered exact heading/canonical, fourteen question sections, loaded institution-index states, source-link rendering, image loading and horizontal overflow. The three consolidated alternate routes were checked separately.
- **1,988/1,988 search/filter cases passed:** 994 per viewport, including all 45 study-area/study-level combinations, empty results, every discovery-card title and combinations with its study area and level. Deep-link initialization and clear-filter persistence through reload also passed. This is a defined current-catalogue matrix, not a claim to test every possible arbitrary search string.
- **38 public-page/interface checks passed.** The final artifact was checked across homepage, Career Library, Course Library, Examination Library, university and government-institution directories, Study Abroad, Questions, Comparisons, registration roles and login/registration pages.
- Actuarial Sciences navigation produced the three expected career roles, then the relevant Economics guide, and keyboard return restored the same roles. No unrelated Engineering courses were shown in that context.
- NEET search, combined Delhi university filters, FAQ search/disclosure, named Waterloo search/directory context and comparison selection worked. The repaired supporting citations and historical-source warning were inspected in the final HTML.
- Login required fields/password visibility, student school-code/mobile/email requirements, read-only verified school name, counselor invitation UI, school registration UI and unauthenticated assessment redirection were checked. **No form, OTP, invitation, membership or account request was submitted.**
- No console errors or warnings were captured during the final browser run, including the Career Library flow; the previous `getCareerSummary` error was not observed.

Local browser JSON and screenshots are retained under `C:\Users\Administrator\Documents\CareerGuide\tmp\browser-qa-final-2026-10-25\`, particularly the `*-repaired` evidence files. Earlier observations, timed-out batches and pre-repair artifacts are not counted as final passes.

## Official-source availability: unresolved release gate

Every current supporting-source URL was matched to completed read-only HTTP checks. Unresolved requests were additionally checked with the normal Windows HTTPS client; certificate validation and access controls were preserved.

| Final source-link outcome | Unique URLs |
| --- | ---: |
| Successful HTTP response | **476** |
| Confirmed unavailable, HTTP 404 | **1** |
| Network/TLS/timeout verification incomplete | **15** |
| Other HTTP errors, including provider-side 409 responses | **16** |
| **Total current supporting-source URLs** | **508** |

The confirmed missing document is the exact **TANUVAS 2025–26 postgraduate prospectus** used for the dated M.V.Sc. Poultry Science admission example. The recorded official URL returns 404 through standard GET checks. An accessible exact official replacement or authentic matching cached PDF could not be found. The generic admissions page cannot substantiate that prospectus's specific undergraduate-pattern marks and entrance provisions. Its previous page-level research is retained as historical evidence and the fresh-verification limitation is public; programme closure is not inferred.

The other **31 URLs remain unverified, not falsely declared broken or passed**. Successful HTTP responses establish link availability, not an independent fresh re-review of every factual claim. The live audit covers guide supporting citations; legacy institution-panel associations remain subject to their separately stated programme-name-only scope and repository record/source validations.

See [the complete official-link audit](course-library-official-link-audit-2026-10-25.json) for affected URLs, courses and request outcomes. Its course-data SHA-256 is `ef38f76472872e00de9530b134be7e982fd5acb8d1345590eb21b500654fcdcc`, confirmed equal to the final generated course dataset.

## Other limits and disposition

- **Authenticated student, counselor, school and assessment workflows remain unverified:** no dedicated test accounts were available, as confirmed by the user. Public UI checks do not establish live subscription, OTP, membership, payment or dashboard behavior.
- The existing University Directory renders repeated institution names/legacy-curated entries under combined filters. Some registration password-visibility buttons also lack accessible names. These pre-existing limitations were recorded; unrelated identity/content or authentication changes were not made to conceal them.
- The repository defines GitHub workflows, but available check/status/run readers returned no CI results for the previously pushed head. That is **unverified CI**, not a CI pass. The exact final pushed head must be reported with its available results in the PR.
- **Release sign-off remains on hold** pending reliable resolution of the historical TANUVAS citation and the remaining source-access verification. The 43 declared framework evidence gaps and protected-workflow limitations must remain disclosed.
- PR #221 remains for review. **Do not merge or deploy from this report.** No automatic production action was taken.
