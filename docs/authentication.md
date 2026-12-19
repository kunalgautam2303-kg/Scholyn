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

## Spark-plan login and school approvals (draft)

- Keep Firebase Email/Password enabled. Sign-in has no SMS, OTP, or phone
  dependency. Contact numbers are collected on registration and are not used
  as proof of identity. Browser sessions remain signed in until log out.
- A newly registered student confirms their email through Firebase before
  gaining access to private school tools. Already-activated student accounts
  stay active. Existing students waiting on mobile verification can use the
  new email step; their Firebase UID and membership do not change.
- The Scholyn administrator approves schools, students and invited counsellors at
  `/dashboard/school-approvals.html`. Schools can see student enrolment status and reject or revoke access, but only Scholyn can approve it. Approval is separate from the school's subscription and seat limits.
- The real application does not use simulated accounts or browser-local approval state. The admin School Demo is a separate sandbox with fictional data and no Firebase connection.

Before publishing, run the staged email activation, session/logout, and admin
approval checks without real student data. Confirm the founder's server-issued
admin claim; Google Cloud IAM Owner alone is not enough. Roll out the verified
Firestore rules first while they still accept legacy pending student accounts,
then publish Hosting. GitHub's Hosting workflow does not deploy rules. Do not
enable Phone sign-in or upgrade the Firebase billing plan for this change.
