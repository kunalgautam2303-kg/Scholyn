# Scholyn Authentication

Scholyn authentication is Firebase-backed in production and fail-closed when
Firebase is unavailable.

## Access Model

Public without login:

```text
Career Library
Entrance Exam Library
approved public courses
University Directory and AISHE identity discovery
Study Abroad public libraries
approved FAQs and SEO pages
```

Login required:

```text
Career Assessment
planning tools and saved comparisons
Student Workspace
School Dashboard
School Counsellor Workspace
personalised recommendations
account/privacy controls
```

Active roles are:

```text
Admin
School
School Counsellor
Student
```

University login is outside the current product scope.

## Firebase Responsibilities

Firebase Authentication owns credentials. Passwords must never be stored in
Firestore or in local application data.

Firestore stores authenticated profile, membership, dashboard and operational
records under owner-scoped rules. Production writes must remain authenticated and
authorized by `firestore.rules`.

The legacy `/admin/dashboard.html` route redirects to the canonical protected
`/dashboard/` admin namespace.

## Migration Rule

Moving files into `src/firebase/`, `src/features/authentication/` or
`config/firebase/` must not change:

```text
login behavior
role semantics
Firestore rule behavior
admin-only routes
school membership boundaries
student privacy boundaries
account deletion behavior
```

Validate authentication-sensitive moves with the focused auth tests and then the
full site syntax and validation commands listed in `docs/migration-guide.md`.

Useful references:

- `docs/project-context.md`
- `docs/firebase.md`
- `docs/SCHOLYN_WORKFLOW.md`
- `firestore.rules`

## School OTP and approval rollout (draft)

- Login sends a Firebase SMS code before opening a dashboard. Indian numbers
  are normalized to E.164; Firebase's reCAPTCHA remains enabled. Primary
  browser sessions use Firebase local persistence and explicit logout.
- Existing email/password accounts link an SMS number in a separate,
  memory-only Firebase Auth instance, preserving the account UID. This setup
  does not create an authorized dashboard session. The next sign-in uses a
  fresh OTP. Never grant a role based on a phone number or email text.
- A principal applies for their school; a counsellor can apply on behalf of
  a new school, or accept the registered school's named staff invitation.
  A school record needs Scholyn approval. A staff invitation is not an
  approval: an administrator reviews the counsellor in
  `/dashboard/school-approvals.html`. Principals retain student enrolment
  reviews. Approval does not grant an unpaid subscription or remove seat caps.
- This change does not install the supplied ZIP's demo datasets, simulated
  accounts, browser-local approvals, or client-side admin checks. Signed-in
  workspace features in that ZIP are a separate port, not included here.

Do not merge until these production checks are complete:

1. Verify the Phone sign-in method, supported SMS region (India), eligible
   billing and `scholyn.in` in Firebase Authentication's authorized domains.
   Keep credentials and verification codes out of GitHub and support chat.
2. Validate SMS and explicit logout in a staged Firebase project and test
   existing-user linking and status changes without production student data.
   Confirm the founder's existing Firebase UID has the server-issued admin
   claim and can enter the review queue. Cloud IAM Owner is not this claim.
3. Test the proposed Firestore rule in a staging project. Verify no staff
   can grant themselves or another counsellor access and that student reviews
   still work. Review older email-authenticated sessions and other direct
   Firebase sign-in paths separately before requiring OTP across all protected
   data; the new login page by itself cannot enforce a server-wide policy.
4. Plan Hosting and Firestore changes together, with rollback to the last
   verified release and rule set. GitHub's main workflow deploys Hosting only;
   it does not automatically publish `firestore.rules` or Auth settings.
