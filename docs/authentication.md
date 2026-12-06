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
