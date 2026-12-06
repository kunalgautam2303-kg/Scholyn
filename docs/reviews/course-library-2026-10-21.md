# Course library review — 21 October 2026

The original review compared the production manifest and GitHub main at `358fee6d5450e7c0c6dcc4d15055c610b5dd9813`. The reported problems were present in that deployed implementation, rather than an unmerged change alone. The validation below concerns PR #221; it does not update or certify a new production deployment.

## Confirmed defects and fixes

- Career category links intentionally offer a separate Course Library action. The destination previously ignored `careerDomain`, showing all courses. It now filters published titles to related study areas, explains that these are broader options rather than mandatory qualifications, and provides a link back to career roles. Unknown domains show no matches rather than silently displaying all courses.
- The page generator's editorial pass treated any `<header>` as existing site navigation. A page-title header therefore suppressed the real site header. Shell detection now uses the explicit shell marker and remains idempotent.
- The course hub lacked search, area and level filters. Accessible controls, result counts, a clear action and an empty state now operate on the server-rendered cards.
- B.Tech Agricultural Engineering, Biotechnology and Food Technology each appeared under two degree-name spellings. The hub consolidates these three pairs, retaining all detail URLs.
- Course-specific styles increase legibility and use spaced cards with responsive columns. Framework summaries are visibly identified on detail pages.

## Content audit

All 229 source and expansion records were loaded and rendered. 219 records use the shared expansion template, with repeated subject, eligibility, duration and career guidance. This is a structural audit, not an independent verification of 229 curricula or admission rules. These profiles should not be represented as fully enriched counselor guides.

Follow-up on the draft branch: three NIFT B.Des examples (Fashion Design, Textile Design and Accessory Design) now have individually sourced overview, subjects, practical considerations, alternatives and counseling questions. Their source pages document NIFT programmes; their admissions information is expressly limited to NIFT. The other **216 template-expansion profiles remain framework-only**. The presence of an officially reviewed NIFT example does not establish all other universities' syllabi or subject eligibility.

The expanded guides retain the existing 229 course records and URLs; they do not imply that the other 216 guides have completed an individual evidence review. Reviewed design example sources: [NIFT Fashion Design](https://nift.ac.in/index.php/academics/programmes/undergraduate/fashion-design), [NIFT Textile Design](https://nift.ac.in/new-delhi/academics/programmes/undergraduate/textile-design), [NIFT Fashion and Lifestyle Accessory](https://www.nift.ac.in/panchkula/academics/programmes/undergraduate/fashion-and-lifestyle-accessory) and the [NIFT 2026 admissions prospectus](https://nift.ac.in/sites/default/files/2026-08/Admission-Prospectus-2026.pdf). The former `/inline-files/` prospectus URL returned 404; the replacement is the PDF linked by [NIFT's official 2026 prospectus page](https://nift.ac.in/node/4818), and its PDF response and relevant programme text were checked. Admission-year details still require the current official notice.

The Biotechnology screenshot also exposes a scope problem: its shared ICAR framework does not establish every B.Tech Biotechnology route. An example of a distinct public-institution programme is IIT Delhi's Biochemical Engineering and Biotechnology curriculum: https://curriculum.iitd.ac.in/view_program.php?program_code=BB1 . This example must not be used as universal eligibility for every biotechnology degree.

Before claiming school readiness, replace template summaries with individually sourced curriculum, subject requirements, practical workload, named career routes and alternatives. Verify the exact qualification and institution, preserve current-source dates, and distinguish undergraduate options from postgraduate qualifications. Domain filtering here is an editorial discovery aid, not a verified career-to-qualification requirement graph.

## Validation on Windows

The PR branch was validated from `7272a95835a82ae3e7d69a69e1bbec520038332c` in a separate temporary Git worktree, preserving the existing VS Code checkout and its local files. The checkout used LF files, Node.js 22.23.2, npm 10.9.8 and Git Bash on PATH for the shell-based tests. `npm ci` completed with zero reported vulnerabilities.

- All 22 focused tests passed, with zero failures or skips: `course-guide-navigation`, `course-coverage-200`, `reviewed-course-specificity`, `phase2-course-library` and `course-candidate-registry`.
- The complete suite invoked by the production build passed: **645 passed, 0 failed, 0 skipped**.
- A separate final `npm test` run with the ignored SEO manifest temporarily absent also passed: **645 passed, 0 failed, 0 skipped**. The manifest was restored afterwards. This exercises the real fresh-checkout publication fallback, not only synthetic robots-tag examples.
- `npm run production:build` passed, including generation, content/data/SEO/crawl/security/JavaScript validation, the full test suite, institution generation and final artifact validation. There is no `production` package script; `production:build` is the repository's production build entry point.
- Site validation checked 2,146 HTML files and 6,444 JSON files: zero missing local links/assets, JSON errors, duplicate indexable titles, weak indexable descriptions or missing indexable canonicals. JavaScript syntax validation passed for 676 files.
- The final `_site` artifact passed government/public institution and free-hosting footprint validation: 8,816 files, 590.3 MiB.
- `npm run generated:idempotence` passed. Two complete canonical generation runs produced identical staged path lists and SHA-256 checksums.
- An HTTP audit of the final artifact returned 200 for all 229 course URLs and eight public entry points: homepage, careers, courses, universities, institutions, examinations, study abroad and FAQs.
- An artifact-content audit checked all 229 guides for the 13 question-section anchors and object-safe output. It confirmed three NIFT examples, all 216 framework notices and retention of the three historical duplicate URLs.

### Failures investigated

- The initial fresh-checkout suite passed 643 of 644 tests. Its only failure was a manifest-free test fallback that counted every course directory as an indexable SEO page. The retained legacy `bba` and `btech-computer-science` routes are explicitly `noindex,follow`; repository policy quarantines these routes rather than deleting them. The fallback now inspects the robots directive. It still requires indexable pages to exist, rejects internal candidates from those pages, and checks every sitemap. A regression test covers both indexable and noindex markup, including uppercase directives.
- The three NIFT profiles linked to an unavailable prospectus path. The source constant and a new regression test now use the verified official replacement. No broader eligibility or curriculum claims were introduced by this repair.

### Browser results

Browser testing used the local generated site and the final `_site` artifact, not production. Desktop viewport: 1440 x 1000. Mobile viewports: 390 x 844 and 320 x 720. These are responsive viewport checks, not physical-device or cross-browser certification.

- Search, combined area/level filters, URL persistence after reload, empty results, literal `<script>` search input and clear/reset worked.
- All eight area filters selected only their matching sections: engineering 45, medical 122, management 4, humanities 8, commerce 3, law 2, design 11 and emerging fields 31.
- Level counts were undergraduate 105, postgraduate 104, doctoral 4 and diploma/certificate 13. The unfiltered hub showed **226 cards from 229 records**.
- Career Library to Course Library navigation worked for Actuarial Sciences and Design. The context explained broader study options rather than mandatory qualifications; unknown domains produced no matches. Reset restored the complete catalogue, and the original-career back link remained keyboard-accessible.
- All three NIFT detail pages, related-guide navigation, a framework detail notice, question-section anchors and the mobile menu were exercised. Desktop/mobile screenshots and layout bounds showed no horizontal overflow or overlapping controls.
- The homepage, Career Library, Examination Library, University Directory and Study Abroad section loaded in the browser. The University Directory finished loading its 15,683 public-institution index. No browser console errors or warnings were captured.
- Authenticated student, counselor and school workflows were not browser-tested. Authentication/security unit tests ran as part of the full suite.

### Generated output review

- Canonical regeneration changed 1,030 HTML pages: the 230 course hub/detail pages plus 800 non-course pages. Removing only the newly restored shared header from each non-course page reproduced its original contents exactly.
- All 229 course IDs and URLs remain. Only the three intended NIFT records changed in `data/courses.json`; the other 226 data records were unchanged. Course sitemap dates and the library-integrity generation date changed as expected.
- There were no tracked file deletions or Firebase, security-rule, package or lockfile changes. Existing local work was not used as build input or discarded.
- An additional `git diff --check` reports whitespace-only lines from the existing shared-header template's empty optional institution-link slot on non-course pages. These are non-functional canonical-generator formatting warnings, not test/build validation failures; generated files were not hand-edited to hide them. The manually changed source/test files pass their whitespace check.
- No merge or Firebase deployment was performed. A passing build does not independently verify every institution programme association or the remaining framework curricula. Existing data-review queues, including 148 courses without exact verified institution matches, remain explicit rather than being filled with inferred facts.

## Next content batches and publishing requirements

- Review the remaining 216 generated framework profiles by qualification family: regulated healthcare, engineering, agriculture, humanities/commerce, design, and diploma/professional routes. Avoid broad automatic replacement of the template with more unsupported claims.
- Each completed individual review needs a named public-institution or regulator programme source, date, scope of evidence, actual curriculum/practical subjects, eligibility (with institution/admission-year caveat), appropriate career routes and alternatives. Distinguish undergraduate, postgraduate and professional-entry pathways.
- Keep generic framework notices visible where evidence is not specific. Do not describe the Course Library as fully school-ready until substantive programme reviews and interactive/authenticated QA are complete.
- Release sequence: run focused tests, full `npm test`, `npm run production:build`, inspect generated output and visual/browser behaviour, then review and merge. No merge or production deploy may follow solely from the earlier five tests.
