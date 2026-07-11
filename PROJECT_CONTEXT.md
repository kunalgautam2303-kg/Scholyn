# Scholyn Project Context

Scholyn is a career, exam, course, college, university, institute and counselling guidance platform for students, schools, school counsellors and administrators. It is not an LMS or a university website.

## Vision

Scholyn should convert fragmented official education information into searchable, mobile-first and source-transparent guidance. Public pages must distinguish verified facts, source-limited discovery information and internal editorial candidates.

## Core modules

- Homepage
- Career Library and career details
- Career Planning Guides
- Exam Library
- Course Library
- College, University and Institute Directory
- Institution detail pages
- Student Workspace
- School Dashboard
- School Counsellor Workspace
- Authentication and Firebase
- SEO entity pages and sitemaps
- Comparison and recommendation tools

## Access model

Public without login:

- Careers and career detail pages
- Entrance exams
- Approved courses
- College, university and institute discovery
- Approved public SEO pages

Login required:

- Career planning tools
- Saved plans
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

- source rows: 1,629
- canonical curated identities: 1,558
- public records: 1,416
- internal-only records: 142
- duplicate source IDs merged: 69
- reviewed official-page enrichments: 29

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

Allowed statuses distinguish single-host candidates, shared-host candidates, missing values, invalid URLs, authority links, aggregator links, social links and generic hosted-platform links.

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

AIIMS Rajkot remains deferred because its institution-owned website timed out during review; no aggregator or secondary source was substituted. Delhi Pharmaceutical Sciences and Research University remains deferred because a complete retrievable institution-owned evidence package was unavailable. Cooch Behar Panchanan Barma University remains deferred because a current dedicated scholarship source was not located on its official site. Dr. Rajendra Prasad National Law University remains deferred because a current dedicated scholarship or student-aid source was not located on its official site.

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
- internal draft candidates: 140
- rejected generic or unsupported labels: 182
- priorities: P0 2, P1 10, P2 22, P3 106
- named-course candidates: 114
- degree-family candidates: 19
- combined degree-family candidates: 7
- candidate pages and sitemap entries: 0

The candidate registry expands when reviewed institutions add explicit programme evidence. This does not approve a course. Every candidate remains draft, non-indexable and publication-ineligible until eligibility, duration, curriculum, admissions, examinations, fees, institutions, outcomes, salary context, future scope, FAQs and review dates are complete.

## Content completeness standard

No thin page should be published. The governing standard is `data/content-completeness-standard-weeks-1-4.json`.

Career pages require pathway, eligibility, subjects, degrees, exams, skills, work context, employers, salary context, specialisations, future scope, AI impact, alternatives, FAQs, relationships and sources.

Exam pages require eligibility, dates, application, fees, syllabus, pattern, preparation, cut-offs, counselling, institutions, mistakes, FAQs and official notices.

Institution pages require overview, programmes, eligibility, admissions, exams, verified fee context, scholarships, location, accreditation, facilities, outcomes with source boundaries, comparisons, FAQs, official links and review dates.

Course pages require a clear qualification definition, eligibility, duration, curriculum, admissions, examinations, verified fee context, institutions, careers, salary context, future scope, FAQs, sources and review dates.

## Official-source rules

Preferred sources include AISHE, UGC, AICTE, NMC, BCI, PCI, INC, DCI, COA, NCTE, ICAR, NAAC, NBA, NIRF, official institution websites, admission portals, prospectuses, fee pages and counselling authorities.

- Regulators establish regulator evidence, not institution website ownership.
- Aggregators, social profiles, encyclopedias, generic email services, search pages and hosted-site platforms are not institution or regulator evidence.
- Shared domains require campus-level review.
- Current-cycle facts require dated review and must not be inferred from a homepage.
- Unavailable sources remain unresolved rather than being replaced by an aggregator.

## UI and coding rules

- Modern compact SaaS-style interface
- Poppins and Bootstrap Icons
- Responsive, mobile-first layouts
- Minimal unnecessary colour, spacing and scroll
- Modular HTML, CSS and JavaScript
- JSON/configuration over repeated hardcoded content
- Generated SEO pages only from approved public data
- Registry-only and internal candidate data excluded from public sitemaps
- Deterministic generated outputs included in synchronization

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

1. Keep all protected release gates green.
2. Continue national College Library website verification and official-page enrichment.
3. Prioritise exact AISHE P0/P1 matches and institutions linked from careers, exams and courses.
4. Complete residual professional-regulator and state-affiliation coverage.
5. Refine and verify internal course candidates without publishing incomplete pages.
6. Expand careers, exams, comparisons and authenticated workspaces under the same evidence and privacy standards.
