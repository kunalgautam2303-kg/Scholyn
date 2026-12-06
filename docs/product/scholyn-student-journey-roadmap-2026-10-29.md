# Scholyn Product Roadmap — career-to-decision journey
**Product audit:** 29 October 2026  
**Audience:** students in Classes 9–12, parents, school counselors, admissions teams  
**Release target:** presentation on 30 October 2026  
**Scope:** public student discovery and the Career → Course → Exam → Public Institution → Action journey

## 1. Executive product diagnosis

Scholyn has a large content catalogue but a fragmented decision path. A student should not need to search again after selecting a career. The key value proposition is a *guided decision*, not the number of pages.

**Observed in the connected GitHub main branch before this fix:**

| Surface | Observed count and significance |
| --- | --- |
| Career domains | 39 official categories in `data/careers.json` |
| Career browse cards | 376 distinct `View Career` URLs in `careers/index.html` |
| Career detail directories | 377 directory entries, including the hub; all 376 card destinations exist in the tracked tree |
| Courses | 229 approved records/pages; 226 visible discovery cards due to three consolidated duplicate names |
| Examinations | 150 exam detail directories |
| Institution detail profiles | 804 rich university profiles recorded in recent validated release QA; directory includes a larger source registry that must not be presented as 804 individually verified programmes |
| Legacy `data/decision-relationships.json` | 391 career records, **only 10 courses**, 150 exams, 139 career-course links |
| Course evidence status | 176 programme-reviewed examples, 43 explicitly framework-only guides; regulated entry and university requirements may be institution- and admission-cycle-specific |

**Critical gap:** the legacy relationship graph's ten-course scope cannot represent the 229-course library. It must not be used as a proof of cross-library coverage, nor to assert that a qualification is mandatory for a career.

### Confirmed UX defects in source

- Whole Career Library cards were not navigable: only the small `View Career` anchor opened the individual role.
- Homepage autocomplete used the legacy `/careers/details.html?domain=...&career=...` route; submitting an exact role name from the search bar sent students to a general search page.
- The unified career-card enhancement read only legacy `details.html` URLs. With canonical `/careers/{slug}/` cards, it could not consistently identify domain/role, add a course bridge or annotate the CTA.
- Career SEO detail pages had substantial role-specific content but lacked an obvious *decision-to-next-step* row. Course and exam pages also lacked a consistent adjacent journey action.
- An internal content-count / automated-test success is not a substitute for verifying that the **same named card** opens the **same named detailed profile** and continues into applicable programme research.

## 2. The required journey

```mermaid
flowchart LR
  A[Student's question] --> B{Known career?}
  B -->|Yes| C[Selected Career Profile]
  B -->|No| D[Assessment or Career Domains]
  D --> C
  C --> E[Verified course routes or scoped course discovery]
  E --> F[Specific Course Guide]
  F --> G[Relevant public entrance exams]
  F --> H[Programme-bearing public institutions]
  G --> H
  H --> I[Admission checklist and student plan]
  F --> C
  G --> C
```

**Every selected entity keeps its identity:** tap `Graphic Designer` → `/careers/graphic-designer/` rather than `/careers/?search=designer`; if another destination is unavailable, display an honest state with a clear next action instead of silently resetting search.

## 3. P0: presentation release, 29–30 October

| Workstream | Owner discipline | Definition of done |
| --- | --- | --- |
| Career card navigation | Frontend | Clicking main card/title/`View Career` opens that exact canonical career page; compare and course CTAs still work; keyboard focus is usable |
| Homepage exact search | Frontend | One unambiguous exact career match opens `/careers/{slug}/`; ambiguous or fuzzy searches still show results |
| Source/runtime mirror parity | Build | Source mirrors and published assets match after canonical generation |
| Career-specific next steps | Content + frontend | Detail begins with the named role, actual education path, a visible route to courses/exams/institutions, and explicit uncertainty when there is no verified exact qualification match |
| Course and exam next steps | Frontend | Each detail provides clear paths onward and back to role exploration, without implying unverified admissions eligibility |
| Public URL audit | QA | Every public Career Library card destination exists, no duplicates, and role title matches the detail h1; all 229 course detail pages and 150 exam routes remain present |
| Full regression + build | QA/engineering | `npm test`, `npm run production:build`, `npm run generated:idempotence`, `npm run generated:assert-clean` all pass; generated changes have no unexplained deletions |
| Actual browser QA | QA | Desktop 1440×900 and mobile 390×844: homepage → career area → exact role → course guide → exam → university; search, back navigation, empty/unknown state, menu, no console errors |
| Safe release | Release manager | Review diff, merge exact approved commit, official Node 22 Windows Firebase deployment script, live manifest matches new main; rerun key live smoke flows without relying on a stale cache |

**Important:** Source commits alone are not production readiness. Do not mark this P0 completed or deployed until the build, tests, browser QA and manifest are confirmed.

## 4. P1: seven-day connection architecture

Build a canonical, versioned **student pathway graph** from the *current published* Career, Course, Exam and Institution entities (not the legacy ten-course index):

`career_id → course_id → exam_id → institution_programme_id`

An edge must record `relationshipType`, `sourceId/sourceUrl`, `claimScope`, `reviewedAt`, `admissionYear` if relevant, `status` (verified, candidate, unavailable), and `editorialOwner`. Use deterministic *exact and explicit* links first. Never fill graph holes using name similarity as confirmed professional eligibility.

- **Career → Course**: distinguish mandatory professional degree/licensing routes from typical subject backgrounds and optional adjacent degrees; display `Programme verification needed` when no exact match exists.
- **Course → Career**: make specific qualifying careers clickable where validated; distinguish entry role from roles requiring postgraduate training/registration.
- **Course → Exam**: classify public exam, merit, institutional, scholarship and recruitment routes; show current cycle only from current authoritative sources.
- **Exam → Course/Institution**: return to actual qualifying courses and participating public institutions; do not infer a university accepts an exam from the university's general page.
- **Institution → Course/Exam**: distinguish university entity, affiliated college, teaching campus and exact programme offering.
- Generate bidirectional relationships and publish a coverage report after every build. Keep SEO canonical URLs stable.
- Prioritise 20 high-intent journeys for end-to-end product QA: engineering/CSE, MBBS, nursing, BDS, B.Pharm, physiotherapy, B.Arch, BCA, BBA, B.Com, design (fashion/product/communication/UI/UX), law, psychology, economics, actuarial sciences, animation, agriculture, hotel management and career counseling.

**Acceptance:** 100% of *published cards* have functioning entity destinations. Exact route coverage must be reported as a fraction, not claimed 100% unless independently evidenced. No dead-end page: where a verified graph edge is absent, a labelled scoped discovery route must remain.

## 5. P2: 30-day trust and quality work

- Complete the 43 framework-only course profiles by verifying exact qualification, campus, relevant syllabus, training, eligibility, regulation, admission cycle and named realistic role outcomes. Keep the existing warning until evidence exists.
- Revisit 19 externally inaccessible source URLs, categorise challenge/TLS/timeouts separately from genuinely removed resources; never bypass access controls or present a stale year as current.
- Review duplicated career slugs and cross-domain ownership; the 391 legacy career nodes and 376 current browse links must reconcile in the new graph.
- Strengthen homepage autocomplete across entity types with typed results; never route an exact career to a generic page.
- Add student-stage guidance after Class 10/11/12/graduation, actionable checklist, shortlist/compare and source citation at the decision point.
- Improve mobile first: readable cards, visible action, consistent section navigation, empty states, large touch targets.
- Establish safe dedicated sandbox accounts and QA for student, school, counselor, assessment, OTP and permissions; *do not* use real student records.

## 6. P3: 60–90 days, product moat and sustainable growth

- Counselor-reviewed decision trees combining interests, school subjects, alternatives and actual eligibility evidence.
- School counselor workflows: curated student shortlists, parent-friendly comparisons, source-dated counseling notes and actionable follow-up plans.
- Source monitoring/review queue with alerting for expired admission notices and changed eligibility.
- Analytics: `search_submitted`, `career_card_opened`, `career_profile_viewed`, `course_route_opened`, `exam_guide_opened`, `institution_detail_opened`, `plan_saved`; privacy-conscious aggregation, consent and child data protections.
- Completion metrics: click-through career-to-detail rate; career-to-course engagement; percentage of validated career-course edges; no-result rate; time to first meaningful detail; bounce/loopbacks; official source review freshness.
- Commercial product focus: free, useful public discovery; optional counselor/school value should be built on trust and demonstrated outcomes, not artificial access barriers or unsupported career claims.

## 7. Product manager's launch acceptance checklist

- [ ] A user can choose a career by name and see **that role**, without another search.
- [ ] A domain card opens relevant roles; a role card opens the specific profile.
- [ ] A role's study options are labelled exact-evidence or broader discovery.
- [ ] Every Course Guide offers careers, admissions, and institution next steps.
- [ ] Exams and institution links use current official evidence or disclose the gap.
- [ ] Every public card and canonical URL is checked against generated output and live Hosting.
- [ ] Full tests/build/idempotence pass on the final tree; browser flows pass at two viewports.
- [ ] Existing authentication, data, rules, SEO and production content preserved.
- [ ] Live manifest equals GitHub main after release.
- [ ] The demo is delivered through a fresh browser session with cache-revalidated university search.

## 8. Demo script

1. Homepage → `What could I become?` → Design career area.
2. Select **Graphic Designer** and verify the heading says **Graphic Designer**, not generic `Career Guide`.
3. Examine fit, Class 11–12 subjects, real work, education and skills.
4. Use **Explore related study areas** / a sourced course link → examine eligibility, subjects, actual training and admission caveats.
5. Open the related exam page and government/public institution search; explain programme/campus verification.
6. Show Engineering and Healthcare roles as a second non-design example.
7. Explain the 43 framework guides as transparent ongoing research, not a hidden completeness claim.

**Status of this roadmap:** product requirements and source audit documented. The code branch includes an initial P0 fix. Do not interpret this document as passed build, successful browser QA or live deployment.
