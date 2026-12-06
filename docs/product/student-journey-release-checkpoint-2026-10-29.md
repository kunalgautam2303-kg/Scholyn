# Student Journey Release Status — 29 October 2026

## Release and safety
- PR: #223 (direct career detail navigation), branch `fix/direct-career-detail-journeys-20261029`
- Base live GitHub main checked during audit: `f5095288c412347cc4bfdaef6963e23e2c6444b8`
- **Production deployment: NOT performed.** No new commit should be claimed live until the official guarded Windows Firebase deploy verifies its live manifest.
- PR ready for review; GitHub returned no CI check runs after the draft-to-ready transition.

## What was independently checked in GitHub/code
- 39 career domains in `data/careers.json`.
- 376 unique static Career Library `View Career` links; matching 376 canonical career directories were found at the repo root.
- 16 representative card titles directly matched their respective detailed `<h1>` headings, spanning design, engineering, medicine, law, statistics, software and performing arts.
- 229 approved Course Library records / guide pages and 226 consolidated discovery cards as recorded by the previous release's integrity checks.
- 150 entrance exam routes.
- Legacy relationship graph remains outdated: 391 career entries and only 10 courses. This PR does not represent those links as complete; Issue #224 tracks rebuilding it from the current 229-course corpus.
- Touched browser scripts and SEO renderer parse cleanly as JavaScript; the three source/runtime JavaScript mirrors match.
- Lightweight isolated runtime simulation of the reviewed Career Library hydration path produced a Graphic Designer card with the correct canonical `/careers/graphic-designer/` destination.
- The generated SEO renderer was checked with representative synthetic career/course/exam data: source-scoped CTA, role identity preservation, no inferred eligibility links, and honest fallbacks.
- A failing legacy test-harness assumption (`document.querySelectorAll` optional in VM mocks) was corrected before the release.
- Navigation now retains the original role across career → course discovery → individual course → return to specific career.

## Outstanding mandatory QA — cannot be certified by GitHub source inspection
1. Execute from an isolated checked-out PR #223 worktree using Node.js 22: `npm ci`, `node --test tests/student-journey-direct-navigation.test.mjs`, `npm test`, `npm run production:build`.
2. Run `npm run generated:idempotence`; regenerate and stage canonical tracked output, inspect unexpected deletions, and pass `npm run generated:assert-clean`.
3. On the resulting final production artifact, browser-check desktop/mobile homepage → Design domain → Graphic Designer (real detail header) → filtered Course Library → named course profile → return to Graphic Designer, plus engineering and healthcare examples.
4. Verify the full 376 career-card routes/229 course pages/150 exams with actual generated output, no console or 404 failures.
5. Confirm current PR SHA and any available CI status. Only then merge PR #223 and run the existing Windows `scripts/deploy-production-windows.ps1`; verify live `deployment-manifest.json` equals the new main SHA.
6. Protect existing Firebase Auth/Firestore data and rules. Do not circumvent browser access policy or claim authenticated tests passed without dedicated accounts.

## Unrelated but disclosed content backlog
- 43 framework-only course guides awaiting programme-level evidence.
- 19 official source URLs inaccessible at the prior audit.
- Authenticated student/school/counselor workflows still lack test accounts.
- Full evidence-backed Career↔Course↔Exam↔Institution graph is tracked in Issue #224.

**Decision:** GitHub source patch is reviewable; do not call this deployed or production-validated until mandatory build/browser/release gates pass. Preserve the working Scholyn.in deployment during the presentation if any gate fails.
