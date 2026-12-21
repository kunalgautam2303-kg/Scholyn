# Scholyn school pilot contact · proposed intake

Status: design only. No lead collection, notifications, deployments, or billing changes. This is independent of the admin-only demo and real school registration.

## Current behaviour
- `/schools/` offers real school registration and joining; neither is an inquiry without creating an account.
- `/about/#contact` links to a public GitHub issue and warns users not to add contact details. Do not repurpose it to collect leads.
- Existing Firebase Hosting has no intake endpoint. The development GitHub Pages preview disables the production Firebase client. Production release deploys Hosting from protected main and does not publish Rules.
- On Spark there is no same-origin Firebase Cloud Run/Functions backend without enabling billing. Do not open anonymous Firestore writes or call a third-party form processor without an agreed abuse/data policy.

## Proposed public experience
- Add **Request a school pilot** in `/schools/` and **Contact Scholyn about a school pilot** in `/about/#contact`, using a single shared form, not a homepage widget. Do not change school registration, subscription, demo or approval gates.
- Ask only for the adult representative's name, school name, verified school work email, and role (counsellor, principal, administrator, other staff). Optional school city; optional work phone only if they request a callback. No attachments or free-text student data. Include a distinct adult school-representative confirmation and a short collection notice.
- Labels stay visible; error summary gets focus; individual errors identify how to fix values. Show in-progress state, prevent duplicate submits, keep values in memory on retry, and show confirmed success only after the server acknowledges the write. Announce status accessibly without relying on color. The signed-out, offline and disabled states clarify that nothing was sent.
- Public static preview must not accept or store real details. Use fixture-only tests from both entry pages with Firebase Auth/Firestore emulators or a sandbox backend, never a production Hosting preview using production Firestore.

## Recommended no-billing initial release (needs product decision)
- Ask the school representative to sign in and verify their school-controlled email; do not require a school member code or approved school. Pilot request is not proof of identity, approval or membership.
- Use one outstanding request per eligible Firebase uid. Require a verified token email with exact stored-email equality; decide and document eligible email providers and deny student profiles. Keep authorization independent of client-provided role, admin UI, or email-domain heuristics.
- Proposed dedicated Firestore collection (not yet provisioned): owner create only with exact permitted keys, tight lengths, enumerated role, server timestamp, uid path match and lower bound on fields. Applicant cannot query, update, delete or read submissions. Global read/list/review/purge restricted to the same server-enforced admin authority as existing school approval. Requests are separate from school records and do not affect subscriptions, seats or approvals.
- Deduplicate by document path and surface existing open request without writing a second copy. Before enabling, check Auth/Firestore quotas and evaluate enforceable app attestation on staging. Per-uid restriction and verification reduce spam but do not replace backend rate limits.
- Proposed 90-day retention unless a pilot proceeds; name an admin owner to review and manually purge on Spark. Never promise automated expiry before it is implemented. Add review-lifecycle and delete tests. Do not trigger messages or send details to any inbox until routing is authorized.

## Alternative when sign-in is unacceptable
Use a separately approved first-party backend (e.g. Firebase Hosting rewrite to Cloud Run after approved Blaze billing) or an approved form provider. Keep all public submissions off the raw Firestore API. Require server-side schema/body-size validation, abuse/burst throttling, no draft storage or request-body logging, and only accepted writes are eligible for a response indicating receipt. Do not deploy or link a payment account as part of this design.

References: [Firebase dynamic Hosting requirements](https://firebase.google.com/docs/hosting/serverless-overview), [Firestore billing and TTL](https://firebase.google.com/docs/firestore/pricing).

## Release gates and rollback
1. Build validation and lint; exact allowlist and text length tests for both entry points.
2. Emulator flows: valid verified adult representative succeeds once; signed-out, unverified, disallowed student, unrelated signed-in, duplicate, malformed, extra-key, network failure and cross-account reads/list attempts do not create or disclose records. Admin-only read/review/purge works without changing applicant school or subscription.
3. Visual/accessibility checks at 320/375/768/1024/1440 widths; verify form labels, keyboard, focus, status, button size and no overflow.
4. Inspect browser network and storage for request data in URLs, analytics, logs, cache or browser storage; verify no unfenced cross-origin activity, no uncontrolled write paths and no homepage additions.
5. Isolated preview with fictional data only, final diff and regression, then coordinated Rules and Hosting rollout if approved. Roll back by restoring the previous Hosting version and immediately disabling intake writes (server switch or Rules); do not blindly delete submitted leads on rollback. Review existing records under the agreed retention policy.
