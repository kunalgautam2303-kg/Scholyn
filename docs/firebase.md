# Scholyn Firebase Setup

Scholyn production uses Firebase project `scholyn-49ea2` and the canonical
production origin `https://scholyn.in/`.

Local static pages can be inspected without Firebase, but authentication,
school subscriptions, memberships, invitations, dashboards and protected
Firestore data require Firebase services.

## Production Firebase products

The production project uses:

- Firebase Authentication:
  - email/password authentication;
  - verified phone authentication for the student OTP activation flow.
- Cloud Firestore in Native mode.
- Firebase Hosting as the canonical production host.

GitHub Pages is not a Scholyn production target.

## Web app configuration

The browser Firebase configuration is maintained in
`assets/js/firebase-config.js`.

Firebase web configuration values identify the Firebase project; they are not a
replacement for Firestore security rules. Never put service-account private
keys or administrative credentials in browser JavaScript.

## Firestore security rules

Production rules are defined in:

```text
firestore.rules
```

The rules enforce authenticated ownership and the school subscription model,
including active school entitlement, student OTP activation, approved school
membership, seat allocation and invitation-based counselor onboarding.

The validated production deployment command publishes the rules together with
Hosting so frontend access logic and the server-side Firestore boundary are
released from the same exact `main` commit.

## Core Firebase collections

Current application collections include, among others:

- `users`
- `studentProfiles`
- `schoolProfiles`
- `counselorProfiles`
- `universityProfiles`
- `dashboardStores`
- `counselorRequests`
- `careerSessions`
- `schoolCodes`
- `schoolMemberships`
- `staffInvitations`

Collection access is governed by `firestore.rules`; client-side UI state is not
an authorization boundary.

## Authenticate a local production machine

On a trusted deployment machine:

```powershell
npx --yes firebase-tools@14.15.2 login
```

Confirm that the authenticated account has access to `scholyn-49ea2`.

Do not place Firebase service-account JSON files in the repository.

## Deploy production outside GitHub Actions

On Windows:

```powershell
git checkout main
powershell -ExecutionPolicy Bypass -File scripts/deploy-production-windows.ps1
```

The wrapper synchronizes a clean local `main`, verifies Firebase
authentication, installs exact npm dependencies, and runs:

```bash
npm run deploy:production:local
```

That canonical local command builds, validates, stamps the deployment manifest,
deploys Firestore rules and Hosting to `scholyn-49ea2`, and verifies that
`scholyn.in` is serving the exact deployed commit.

See `docs/deployment.md` for the complete release contract.
