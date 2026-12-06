# Course Library release checkpoint — 25 October 2026

Current validation results supersede this earlier checkpoint: [final validation report](course-library-final-validation-2026-10-25.md).

This checkpoint saves the complete current Course Library work to PR #221 at the user's request. It is not merge or deployment approval. The production website and Firebase configuration have not been changed.

## Content and changes saved

- All 229 original course identities and public slugs are retained, with 226 consolidated discovery cards.
- All 216 baseline framework profiles now have individual official-source research records: 173 programme-reviewed examples and 43 profiles with explicit unresolved evidence gaps. The three original NIFT examples and ten original authored guides remain separate from that 216-profile research count.
- Each new completed review has a named public-institution example, bounded programme/cohort evidence, claim-to-source mappings, school and counselor guidance, and twelve course-specific FAQs. A programme review does not establish universal national admission rules, current vacancies, placements or unrestricted professional practice rights.
- The remaining 43 profiles retain framework status. Their individual missing evidence and checked sources are recorded in `data/generated/courses/evidence-audit.json` and the source records under `content/courses/reviews/`.
- Discovery fixes cover relevant career-family matching, medical/allied-health and hospitality categories, study-level filtering and scoped evidence labels. Detail pages display practical learning, evidence scope and missing evidence.
- Public-institution programme-name associations are distinguished from verified ownership of the actual teaching campus. Existing institution associations are preserved.
- Scoped responsive typography, spacing, overflow and evidence presentation changes are included.
- Browser QA also found missing Study Abroad university names and lost directory context. Both maintained JavaScript copies use the actual `officialName` field and preserve the chosen university and country in directory links; regression tests cover those fixes.
- Generator fixes preserve existing document line endings and deterministic public-page polish. The evidence audit is included in tracked generated-output staging.

## Checks actually performed

- Node.js 22.23.2 and npm 10.9.8 were verified. Exact dependency installation previously passed; the root dependency tree is empty.
- The final complete `npm test` run passed with **687/687 tests, zero failed, zero cancelled and zero skipped**. Git Bash was available in that process's PATH, so both staging fixtures executed. An earlier 685-test run with two environment skips is retained only as historical progress.
- The final focused Course Library/evidence/coverage/navigation/institution/Study Abroad set passed **67/67, zero failed and zero skipped** on 25 October.
- The most recent full production build failed at library integrity: 229 approved course records but only 227 course sitemap entries. The two omitted pharmacy guides had substantive future-scope text containing the phrase "not verified", which the existing placeholder detector treated as an incomplete section. Their wording now preserves the same uncertainty without that placeholder phrase. A new regression checks all 229 courses through the existing SEO quality gate and confirms that genuinely pending future-scope copy remains rejected. The quality gate was not relaxed.
- Canonical `npm run generate` completed successfully, followed by a refresh of the final course/question/comparison pages and SEO output after the wording fix. Library integrity and strict Phase 2 content validation then passed: all 229 course entities are in the sitemap, in addition to the Course Library hub.
- JavaScript syntax validation passed for 978 files, and `security:production` passed with CSP, activation and dashboard-mirror checks intact.
- Earlier intermediate built-artifact browser QA covered all 229 course URLs on mobile, 226 discovery cards, search/filter combinations, Career Library navigation, homepage, examinations, directory and public registration/login UI. The final rebuilt artifact still needs a fresh desktop/mobile run; earlier results are not final-artifact sign-off.
- No tracked file deletions or Firebase/security configuration changes were found during the source review. Local caches, downloaded source PDFs, logs and `_site` are ignored and are not intended GitHub content.

## Pending before merge or release

1. Obtain and reconcile the specific missing evidence for the 43 framework profiles if they are to be promoted. Do not mark them programme-reviewed without it. Some official historical links now fail or contradict other current sources; those limitations remain disclosed.
2. Run the full `npm run production:build`, including the complete data, SEO, syntax, production-security and integrated test validations, on the final saved tree. The standalone full test suite has passed; the earlier failed production build is not production sign-off.
3. Complete the two-pass canonical generated-output/idempotence check without concurrent content edits.
4. Repeat desktop/mobile browser QA on the final production artifact, including all course routes, filters, navigation, official links, major public sections and registration/login UI.
5. Authenticated student, counselor, school and assessment workflows remain unverified: the user confirmed there are no dedicated test accounts and requested public/login UI checks only.
6. Inspect CI on the pushed commit and resolve actionable failures before marking PR #221 ready for approval.
7. Present the consolidated readiness report and obtain the user's single explicit approval before merging or deploying. After approval only, use the official Windows deployment script for `scholyn-49ea2` and verify the exact live commit.

The chronological `course-release-progress.md` contains earlier, dated research counts and independent second-check counts. This checkpoint and the generated evidence audit supersede those older snapshots for current coverage totals.
