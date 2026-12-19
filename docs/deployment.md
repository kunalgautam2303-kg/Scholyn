# Scholyn Deployment

Scholyn's canonical production origin is Firebase Hosting project
`scholyn-49ea2`, serving `https://scholyn.in/`.

GitHub Pages is not a production deployment target.

## Production Release Flow

The protected release sequence is:

```text
pull request
-> npm run generate
-> npm run validate
-> npm run generated:idempotence
-> synchronize generated output on the PR branch when required
-> merge to main
-> exact main commit rebuilt and validated locally
-> stamp _site/deployment-manifest.json
-> deploy the same _site directory to Firebase Hosting only
-> live cache-busted verification on scholyn.in
```

The Playwright suites require a running website and Chromium. Run
`npm run test:browser` separately with a local static server and the pinned
Playwright dependency used in the browser QA workflow. Before deploying,
verify both the browser results for the candidate and a smoke test of the
built Firebase artifact. The offline production command runs the Node suites
without trying to start a browser.

Firebase deployment is intentionally outside GitHub Actions. GitHub Actions is
reserved for repository CI/build/test/validation work only.

No automation may repair `main` by creating a generated-output bot commit after
merge. Generated drift must be repaired on a pull-request branch.

## Local Firebase production deployment

The canonical production command is:

```bash
npm run deploy:production:local
```

It must run from a clean `main` checkout of
`https://github.com/kunalgautam2303-kg/Scholyn.git` with Firebase access to
`scholyn-49ea2`. The command:

1. rebuilds the complete production artifact;
2. validates the counselor-style Course Library and publication policy;
3. stamps `_site/deployment-manifest.json` with the exact Git commit and artifact hash;
4. rechecks the exact GitHub `main` SHA and deploys Firebase Hosting only;
5. retrieves the live deployment manifest and key pages from `scholyn.in`;
6. fails unless the live release matches the exact validated artifact.

The Firebase build excludes both school demo implementations. The existing
`/schools/` route remains available as a landing page for authentic sign-in and
school account registration, not the new role dashboard. The GitHub Pages
preview retains the development demo. Publishing the new dashboard requires
authentic counsellor-led school registration and verified school-scoped
student and staff access. Do not clear existing live records.

Firestore rules, database and Authentication are not changed by this Hosting
release. Review and release any future rules changes separately against the
deployed rules baseline. Record the current Hosting version in the Firebase
console before release so it can be restored independently if necessary.

### Windows safe wrapper

For Kunal's normal Windows deployment machine, use the repository wrapper:

```powershell
npx --yes firebase-tools@14.15.2 login
powershell -ExecutionPolicy Bypass -File scripts/deploy-production-windows.ps1
```

The login command is normally required only once per Windows user profile.

The wrapper deliberately blocks production when:

- the current branch is not `main`;
- the working tree contains uncommitted changes;
- local `main` is ahead of the reviewed remote `main`;
- Firebase authentication/project access is unavailable.

The wrapper fetches `origin/main`, creates an isolated detached worktree at
that exact commit, installs with `npm ci`, and runs the canonical
`deploy:production:local` command. It does not update the normal checkout.

For repeated deployments where dependencies are already current:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/deploy-production-windows.ps1 -SkipInstall
```

If Firebase login needs to be initiated by the wrapper:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/deploy-production-windows.ps1 -Login
```

Do not commit Firebase service-account JSON files, refresh tokens, access tokens,
or other credentials to this repository. For a personal deployment workstation,
prefer the Firebase CLI login flow. A service account may be supplied through
`GOOGLE_APPLICATION_CREDENTIALS` only from secure local or managed secret
storage.

## GitHub Actions boundary

GitHub Actions must not deploy to Firebase, create Firebase preview channels, or
run live-site post-deployment smoke checks. Those tasks belong to the local
production deployment path.

Actions may be used for repository-native CI such as:

- source checkout;
- Node setup;
- deterministic generation;
- syntax checks;
- unit/integration tests;
- static artifact validation;
- repository reports uploaded as GitHub artifacts.

This separation keeps GitHub Actions focused on repository CI rather than
third-party deployment or live-site operation.

## Deployment Artifact

`_site/` is the final generated website artifact. It must remain generated
output and must not become the source of truth for application code or factual
content.

Every Firebase production artifact receives:

```text
_site/deployment-manifest.json
```

That manifest identifies the exact commit and artifact hash. Production is not
considered complete until live verification confirms that `scholyn.in` is
serving the same manifest.

## Migration Rule

Repository moves must not change:

```text
Firebase project identity
hosting target
deployment manifest behavior
security headers
cache rules
canonical URLs
sitemap URLs
public route paths
```

Before and after deployment-sensitive moves, run public-surface snapshots for
both the source root and generated `_site/` artifact.

Useful references:

- `docs/project-context.md`
- `docs/firebase.md`
- `docs/phase3-release-controls.md`
- `docs/repository-migration-status.md`
