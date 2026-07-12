# Scholyn Project Context

Scholyn is a career, exam, course, college, university, institute and counselling guidance platform for students, schools, school counsellors and administrators. It is not an LMS or a university website.

## Vision

Scholyn converts fragmented official education information into searchable, mobile-first and source-transparent guidance. Public pages must distinguish verified facts, source-limited discovery information and internal editorial candidates.

## Access model

Public without login:

- Careers and career detail pages
- Entrance exams
- Approved courses
- College, university and institute discovery
- Approved public SEO pages

Login required:

- Career planning tools and saved plans
- Counsellor guidance
- Student workspace
- School dashboard
- School counsellor workspace
- Personalised recommendations

Active roles are Admin, School, School Counsellor and Student. University login is outside the current product scope.

## Institution data architecture

```text
official regulator, government, university and institution sources
↓
data/institution-overrides*.json
↓
scripts/build-universities-master.mjs
↓
data/universities.json
↓
curated directory and approved institution pages
```

Current generated institution state:

- source rows: 1,640
- canonical curated identities: 1,558
- public records: 1,417
- internal-only records: 141
- duplicate source IDs merged: 80
- reviewed official-page enrichments: 40

Source rows may exceed canonical identities because later specialist and enrichment rows update existing canonical records. One canonical public identity must be preserved per institution.

## National AISHE identity and website architecture

```text
AISHE Higher Education Institution Directory
↓
data/aishe/search-index.json
↓
71,841 registry identities
↓
scripts/build-aishe-official-website-status.mjs
↓
data/aishe/official-website-status-index.json
+ data/aishe/official-website-verification-summary.json
↓
manual institution-owned website verification
↓
reviewed enrichment batches
```

Current national website-status counts:

- safe candidates: 61,302
- single-host candidates: 47,426
- shared-host candidates: 13,876
- missing values: 9,486
- quarantined unsafe or invalid values: 1,053

An AISHE-listed URL is a verification candidate only. It must not be called a verified official institution website until identity, ownership, institution naming, location and page context are independently checked. AISHE-only records never create entity pages or sitemap entries.

## Institution enrichment standard

Reviewed institution packs may add only facts supported by current institution-owned or authority sources, including:

- official website and source labels
- current programme names or programme families
- admission routes and official prospectus links
- fee-source links without copying unreviewed numeric values
- scholarship sources
- accreditation, statutory-recognition or professional-approval sources
- facilities and contacts
- last-review and next-review dates

Do not publish estimated or inferred intake, seats, fees, cut-offs, rankings, placement rates, salaries, bonds, stipends or outcomes.

Current national official-page packs cover:

1. SPA Bhopal, Ahmedabad University, Ashoka University and AIIMS Mangalagiri.
2. Adichunchanagiri University, AIIMS Madurai, ASBM University and Atal Medical and Research University.
3. Assam Science and Technology University, ATLAS SkillTech University and Bikash Bharati Law College.
4. BML Munjal University.
5. Cotton University and Damodaram Sanjivayya National Law University.
6. Delhi Technological University and Dayananda Sagar University.
7. Binod Bihari Mahto Koyalanchal University and Cluster University Srinagar.
8. Dharmashastra National Law University and Dr. B. R. Ambedkar National Law University.
9. Dhanalakshmi Srinivasan University.
10. FLAME University.
11. Galgotias University.
12. Gati Shakti Vishwavidyalaya.
13. LNCT University.
14. Madhusudan Law University.
15. Gujarat Biotechnology University.
16. Gujarat Maritime University.
17. Guru Gobind Singh Indraprastha University.
18. Himachal Pradesh National Law University.
19. Indian Institute of Management Ahmedabad.
20. Mahatma Gandhi University, Nalgonda.

Active source exceptions:

- AIIMS Rajkot: institution-owned website timed out during review.
- Delhi Pharmaceutical Sciences and Research University: complete institution-owned evidence package was unavailable.
- Cooch Behar Panchanan Barma University: current dedicated scholarship source was not located.
- Dr. Rajendra Prasad National Law University: current dedicated scholarship or student-aid source was not located.
- Dr. YSR Architecture and Fine Arts University: complete current institution-owned evidence package was not retrievable.
- Gati Shakti Vishwavidyalaya: volatile placement and outcome claims were intentionally excluded from the durable record.
- LNCT University: volatile ranking, placement, offer and salary claims were intentionally excluded from the durable record.
- Madhusudan Law University: current homepage notices and older dedicated indexes remain distinct; no current numeric claim is inferred from older material.
- Madhav University: complete current institution-owned evidence package was not reliably retrievable.
- Gujarat Biotechnology University: general scholarship evidence remains limited to institution-published fellowship and support routes.
- Gujarat Maritime University: no dedicated current scholarship-entitlement page was located; no entitlement is inferred.
- Guru Gobind Singh Indraprastha University: placements and outcomes remain source-limited and excluded from durable publication until current official verification.
- Himachal Pradesh National Law University: official admission, programme, fee-source, scholarship, recognition, facility and contact routes are retained without copying volatile numeric or outcome claims.
- Maharashtra National Law University Nagpur: the institution-owned homepage currently fails direct retrieval with a Unicode decoding error; no secondary or aggregator evidence was substituted.
- Indian Institute of Management Ahmedabad: current ranking and career-outcome material is excluded from the durable record, and programme-specific financial-aid routes are not represented as a universal scholarship entitlement.
- Mahatma Gandhi University, Nalgonda: older explanatory CPGET references remain source-limited and are not represented as the current cycle; no unsupported numeric fee, seat, ranking, placement, salary or outcome claim is published.

No aggregator or secondary profile may replace unavailable official evidence.

## Course data architecture

```text
explicit programme evidence in curated institutions
↓
scripts/build-course-candidate-registry.mjs
↓
data/course-candidates.json (internal only)
↓
editorial and official-source verification
↓
data/courses.json (approved public catalogue)
↓
approved course pages and sitemap URLs
```

Current course state:

- approved public courses: 0
- internal draft candidates: 179
- rejected generic or unsupported labels: 222
- priorities: P0 2, P1 10, P2 25, P3 142
- named-course candidates: 143
- degree-family candidates: 27
- combined degree-family candidates: 9
- candidate pages and sitemap entries: 0

The candidate registry expands when reviewed institutions add explicit programme evidence. This does not approve a course. Every candidate remains draft, non-indexable and publication-ineligible until eligibility, duration, curriculum, admissions, examinations, fees, institutions, outcomes, salary context, future scope, FAQs and review dates are complete.

## Content completeness and official-source rules

No thin page should be published. The governing standard is `data/content-completeness-standard-weeks-1-4.json`.

Preferred sources include AISHE, UGC, AICTE, NMC, BCI, PCI, INC, DCI, COA, NCTE, ICAR, NAAC, NBA, NIRF, official institution websites, admission portals, prospectuses, fee pages and counselling authorities.

- Regulators establish regulator evidence, not institution website ownership.
- Aggregators, social profiles, encyclopedias, generic email services, search pages and hosted-site platforms are not institution or regulator evidence.
- Shared domains require campus-level review.
- Current-cycle facts require dated review and must not be inferred from a homepage.
- Unavailable sources remain unresolved rather than being replaced by an aggregator.

## Build commands

```bash
npm run data:universities
npm run data:aishe:websites
npm run data:courses:candidates
npm run seo:build
npm run seo:validate
npm run build
```

The full build validates AISHE, website status, institution data, duplicate identities, generated output, SEO, crawl access, public-page depth, site integrity, JavaScript and automated tests.

## Current development priority

1. Keep all protected release gates green on the final unchanged head.
2. Continue national College Library website verification and official-page enrichment.
3. Prioritise exact AISHE P0/P1 matches and institutions linked from careers, exams and courses.
4. Complete residual professional-regulator and state-affiliation coverage.
5. Refine and verify internal course candidates without publishing incomplete pages.
6. Expand careers, exams, comparisons and authenticated workspaces under the same evidence and privacy standards.