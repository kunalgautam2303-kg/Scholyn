# Scholyn · 90-day delivery log

15 December 2026 to 14 March 2027 · GitHub preview only

[Home](https://kunalgautam2303-kg.github.io/Scholyn/) · [Architecture search](https://kunalgautam2303-kg.github.io/Scholyn/discover/?q=architecture) · [Planner](https://kunalgautam2303-kg.github.io/Scholyn/pathways/) · [School walkthrough](https://kunalgautam2303-kg.github.io/Scholyn/schools/)

## Decision

The development preview is ready for a walkthrough with fictional records. Production remains blocked. Neither the school demonstration nor the calculator authorises access to a real student's record. No pilot bookings, letters, interviews or school approvals are recorded here.

| Period | Owner by function | Available to review | Outstanding evidence |
| --- | --- | --- | --- |
| 15–21 Dec | Engineering and editorial | Homepage repair, URL map, repeatable discovery build and [review queue](course-review-queue.csv) | Assign named reviewers, reconcile 53 overdue profiles and check branding |
| 22 Dec–13 Jan | Design and research | Mobile search, illustrated tour, planner, print brief and class queue | First 60 interviews, including student task timings |
| 14–28 Jan | Founder and content lead | [Source retrieval checks](course-source-checks.csv), one scoped 2026 subject example and pilot scorecard | Remaining 60 interviews, fees, device access, family comprehension and demand |
| 29 Jan–12 Feb | Engineering and design | Shared results and guide view, planner, cost and aid links, generator and dashboard updates | Review every legacy route at the project prefix, deepen programme coverage, resolve publication tests |
| 13–27 Feb | School and product team | Four simulated roles, permission withdrawal, attendance, feedback and export, existing signed-in case form extended | Real tenant isolation tests, signed-in cross-role handoff, consent, retention and incident rehearsal |
| 28 Feb–14 Mar | Founder and specialist reviewers | Walkthrough scripts, test commands and rollback baseline | Three school rehearsals and explicit school, privacy, security, accessibility and release sign-off |

## Route and data map

| Surface | Inputs and flow | Boundary |
| --- | --- | --- |
| Home → discover | Typed terms and selected filter appear in the URL. Suggestions use the public JSON catalogue. | Do not type personal information in search. It can enter browser history and server logs. |
| Discover → guide | A listed public path is matched against the catalogue. The reader fetches its static page and renders selected text and source links. | Only the current indexed set. Directory entries do not prove admission, affiliation or current fees. |
| Course → pathways | A public course slug preselects the programme. Up to three costs, subjects, meeting and backup stay in the page. | No personal account or remote saving. Print and downloaded files remain on the device. Clear the form and remove downloads in a lab. |
| Schools | In-memory fictional case list, aggregate CSV, print and pilot proposal. | Reload to discard changes. Role controls simulate views only. Institution registration opens the main site explicitly. |
| Sign-in and dashboards | Existing Firebase session, school memberships, invitations and entitlements. Student gets planner links, counsellor gets source review and feedback in the existing outcome field, school gets counts and sample report, admin gets review queue. | GitHub Pages disables the production client. No new database grants. Existing sign-in persistence remains. Use anonymous tools for shared computers. |
| Editorial | Publication reports, exam policy, sitemap membership, local guide files and counsellor modules feed discovery. | A due date is not verification. Source retrieval alone cannot advance dates. |

## Run the walkthrough

1. On a phone, try “I like designing buildings”. Search for architecture. Open Architect, then check B.Arch. Compare NATA and JEE Paper 2. Ask which authority decides the admission rule.
2. Select GGSIPU, B.Arch, 2026, 10+2. Select Mathematics, Physics and an accepted additional subject. Remove Mathematics. Switch to 2027. The unsupported year must say “Needs verification”. Check the [institution notice](https://www.ipu.ac.in/adm2026/adm2026br/br280126ug.pdf#page=31) against [Council of Architecture §5.2](https://www.nata.in/assets/pdf/Final-NATA-BROCHURE-2026.pdf#page=12). Only this example has a coded subject rule. No marks-based admission decision.
3. Enter fictional tuition of ₹10,000 and annual living costs of ₹7,000 for five years. Expect ₹85,000 before aid. Leave another cost blank. It must remain unknown. Choose a backup, switch to Hindi and print to PDF. Ask the family to identify the assumptions and next question.
4. Open For schools. Choose Student A, simulate permission and record attendance. Try preparing a brief before reviewing a source. Correct it, schedule a meeting and inspect the principal's export. Withdraw permission, recheck totals and reset. Use the admin checklist to discuss what evidence is actually required.

## Fieldwork kit

For each of two waves across Jaipur and Delhi NCR, aim to recruit 25 students, 15 parents, 10 counsellors and 10 principals. That gives 120 conversations. Vary device access, language and school type. Confirm approved participation arrangements before involving children. Use an authorised facilitator and fictional records. Avoid names, grades, phone numbers, screenshots of real cases and private notes in GitHub.

| Audience | Prompt | Record as aggregate |
| --- | --- | --- |
| Student | Find one course, its source and what to do next, without help. Can you use a phone during school hours? | Completed within 120 seconds, first wrong turn, access in Classes 9–10 |
| Parent | Open the summary, explain a requirement, the cost and what is missing. | Correct within 90 seconds and language used |
| Counsellor | Demonstrate an anonymised guidance task using the current approach and the walkthrough. | Minutes before and after, missing evidence and repeated work |
| Principal | Show a blank reporting form. Which decision does it inform? Who approves a pilot and its budget? | Decision maker, price objections and actual signed letters counted separately |

Proposed commercial test only. Discuss a 60–90 day pilot for Classes 10 and 12, up to 300 students, ₹15,000 plus applicable taxes credited toward an annual plan on conversion. Do not publish this as a confirmed offer or accept payment without approval.

Run `node scripts/pilot-scorecard.mjs` with the empty example first. For actual fieldwork, pass an approved local anonymous JSON file outside this repository using the keys in [pilot-counts.example.json](pilot-counts.example.json). Leave unmeasured counts null. Count unique participants and do not count the demonstration. Review 8 of 10 student successes, 15 of 20 parent successes and 8 of 20 principal letters. At 4–7 letters, resolve objections and repeat. Below 4, test a smaller offer if cost is the main objection. The script uses at least half of 20 meetings as its working definition of a widespread price objection. Where more than 35% lack phone access, rehearse supervised labs. During a pilot aim for 70% completion among invited students, 50% brief generation among active students and zero critical errors. Compare staff time and renewal interest separately.

### Three rehearsals to schedule

- School A uses a shared lab, anonymous access, English print and device clean-up.
- School B uses a small Android phone, Hindi print, interrupted connectivity and recovery.
- School C tests staff invitation, denied cross-school access, permission withdrawal, a missing source and aggregate export with fictional accounts in an isolated test project.

Stop on incorrect eligibility guidance, exposure across schools, inaccessible critical steps or lost withdrawal requests. Before a pilot, review agreements, age transitions, data minimisation, retention, handling of downloaded briefs, incident escalation, language quality and the cost of account recovery. Keep chatbots, placement sales, overseas application processing, marketplace features and platform replacement outside this trial.

## Reproduce and release

- Generate with `node scripts/build-discovery.mjs` after the canonical content build. Review the JSON and CSV diff. Confirm each course appears in exactly one disposition. The retrieval sheet is a dated manual triage snapshot, separate from the generated queue.
- Run `node --test tests/guidance-pilot.test.mjs tests/public-editorial-integrity.test.mjs`, `npm run site:validate` and `npm run security:production`. The GitHub visual workflow exercises the eight scenes, reduced motion, reversible travel, mobile layouts, search, cost, Hindi and the school queue.
- Run `npm run production:build` in a disposable clean checkout. It generates many files. The current freshness gate leaves 176 of 229 courses in the generated sitemap. Resolve each overdue claim against its primary source, including the cycle and programme scope, then regenerate all related outputs. Do not edit timestamps solely to change the count.
- Recheck both root and project paths and confirm GitHub Pages matches the intended commit. A successful preview deployment alone does not clear the release gate.
- Roll back on the development branch by reverting the relevant commits in reverse order through a reviewed revert PR. The pre-change baseline is `3caa6a05fbd8971b7caf6223cc6386616253d4a3`. Preserve unrelated subsequent changes. Repeat preview checks. Do not change the production branch, Firebase, Hostinger or DNS during preview review.

## Engineering checks on 15 December

| Round | Evidence | Status |
| --- | --- | --- |
| 1 · Code and publication | Homepage editorial checks 10/10, pilot checks 4/4. The same discovery build produced identical hashes. Two further editorial passes changed zero files. The production build stopped at library integrity. The generated-tree regression run before adding the pilot checks had 695 passes, 57 skips and 3 failures in sitemap count, search volume and course card count. | Production blocked |
| 2 · Workflows | 77 targeted tests passed. Browser cases covered architecture, an economics course, missing results, a failed catalogue request, subject changes, unsupported years, costs, print, class filtering, withdrawal, report and proposal download. | Preview passed |
| 3 · Layout and motion | Chromium covered 27 viewport configurations from 320 to 3840 pixels, including short landscape screens. Tested tour reversal, plane, cloud layer, graduate, skip and reduced motion. Checked the planner and school pages at six widths. | Preview passed |
| 4 · Access and performance | Automated accessibility checks and keyboard smoke tests, fictional role fixtures and production security script. Local mobile Lighthouse using the preview flag scored 91 performance and 100 accessibility. Public Lighthouse could not validate the proxy certificate. No physical screen reader, real accounts, school-to-school access certification or legal review. | Partial |
| 5 · Release | GitHub visual run [49509226251](https://github.com/kunalgautam2303-kg/Scholyn/actions/runs/49509226251) and Pages [49509224114](https://github.com/kunalgautam2303-kg/Scholyn/actions/runs/49509224114) passed on 95450eb. Recheck after every push. | Preview only |
