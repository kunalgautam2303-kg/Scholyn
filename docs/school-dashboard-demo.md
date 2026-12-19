# School Dashboard demo

The homepage’s Explore the School Dashboard action opens `/school-dashboard/`. The existing counsellor guides, sign-in pages, and account dashboards still work as separate routes.

The three dashboards use fictional records and ephemeral in-page state. Demo switching is not authentication or authorization. The kit’s role-specific join and registration questions work with fictional details in browser memory. No Firebase imports, real registration, telemetry, or database writes are enabled. Do not enter real student data. The uploaded kit's email-only admin screen and non-scannable QR graphic are not shipped. The share control copies a student demo link, not an enrolment invitation. The supplied educational material is demonstrated, not independently endorsed or accredited.

Preview: build with `node tools/build/build-github-pages-preview.mjs --with-institutions` after the institution artifact is generated. The Pages workflow checks the served development SHA. Browser regression coverage is in `tests/scholyn-homepage-visual.test.mjs`. Real school access would need verified school membership and server-enforced role and student-record access before onboarding.

The Tailwind 3.4.17 utilities were extracted from the dashboard HTML and JavaScript into the checked-in stylesheet. The local icon subset is from Lucide 0.460.0; its license is included. No browser-time script CDN is needed.

Rollback: revert the School Dashboard commit on development. No Firebase or DNS rollback is necessary for the development-only deployment.
