# Phase A — Career & Exam Content Foundation

## Non-negotiable editorial rule

A Scholyn profile is not complete because every field contains text. It is complete only when the information is appropriate to the exact career or exam, supported by relevant evidence, and meaningfully different from neighbouring entities.

Career-specific content must never be produced by replacing a career name inside a domain template.

Examples of facts that may legitimately be shared:
- JEE Main can be a common admission route across several B.E./B.Tech careers.
- A regulator may govern several professions.
- Several design careers may use NID DAT as one possible route.

Examples of content that must be career-specific:
- overview and occupational definition
- who the career suits and who it may not suit
- day-to-day responsibilities
- common projects and deliverables
- work environment
- technical and domain knowledge
- career progression
- employer/industry context
- future-demand explanation
- AI impact
- advantages/challenges and misconceptions
- comparison with adjacent careers
- career FAQs and their answers

## Career Profile V2

The schema is `schemas/career-profile-v2.schema.json`.

A V2 career dossier includes:
1. Identity and alternative titles
2. Career family, sectors and regulation status
3. One-line definition and full overview
4. Explicit distinction from similar careers
5. Student-fit guidance and may-not-suit guidance
6. Class 10 and Class 11–12 pathway
7. Stream/subject eligibility
8. Degree, diploma, professional and alternative routes
9. Entrance, portfolio, audition, training and licensing requirements
10. At least five occupation-specific responsibilities
11. Typical day, projects, deliverables and collaborators
12. Work environment, fieldwork, travel, shifts and remote-work context
13. Technical skills, core knowledge, soft skills, digital tools and emerging skills
14. Entry, mid-career, senior and specialist progression
15. Industries and employer types
16. Government, private and international scope
17. Salary only when geography/date/evidence are explicit
18. Future demand, growing specialisations and declining/automating tasks
19. Career-specific AI impact and skills to build for AI
20. Advantages, challenges, entry barriers and common misconceptions
21. Similar-career comparisons
22. At least 12 career-specific FAQs
23. Evidence references and review dates

## Exam Profile V2

The stable exam schema is `schemas/exam-profile-v2.schema.json`.

Stable facts include conducting authority, purpose, broad eligibility framework, selection stages, syllabus framework, outcomes and preparation guidance.

Year-specific facts must not be stored as evergreen facts. They belong in `schemas/exam-cycle-v1.schema.json`, including:
- notification and application dates
- current fees
- current correction window
- admit-card and exam dates
- current pattern/eligibility overrides
- current exam-day instructions
- answer key/result/counselling dates
- current helplines

## Evidence

Evidence follows `schemas/content-evidence-v1.schema.json`.

A source must state which claims it supports. A source is not considered sufficient simply because its URL is official. The authority must be relevant to the claim.

Preferred career evidence order:
1. regulator/professional authority for regulated eligibility/licensing
2. government or qualification authority
3. occupational authority for actual work
4. official institute/university for a specific education route

Preferred exam evidence order:
1. official exam authority
2. official information bulletin/notification
3. official regulator where relevant
4. official counselling authority
5. official participating institution for institution-specific rules

## FAQ standard

The FAQ contract is `schemas/faq-v2.schema.json`.

The same question framework may be used to ensure coverage, but answers must be written from the facts of the specific career/exam. A generic answer copied across careers is a validation failure.

## Specificity validation

Run:

`npm run content:career-specificity`

This validates every current profile that claims to be complete and rejects:
- verbatim repeated major sections across different careers
- high-similarity major sections within the same domain
- retired generic filler phrases
- completed careers missing role-specific work, skills, environment, progression or future/AI context
- completed careers without authoritative evidence and claim-level source notes
- unsupported salary data

The validator deliberately does **not** mark the whole library V2-complete during migration. Final publication readiness is checked with:

`npm run content:career-v2:strict`

That command fails until every indexed career has a Career Profile V2 record.

## Migration rule

Legacy profiles remain visible only under the existing fail-closed publication rules. They must not be bulk-marked complete. Migrate domain by domain, career by career, and validate semantic uniqueness before moving to the next cohort.

## Release enforcement

Phase 1 release readiness is protected by the dedicated Career/Exam content workflow plus repository-wide Data, Security, SEO, Site Quality, generated-output synchronization and Firebase preview checks. Generated content must be synchronized and deterministic before merge; a successful content build alone is not sufficient for release.
