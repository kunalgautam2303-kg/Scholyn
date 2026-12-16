# Scholyn development-only review link

Preview address: `https://kunalgautam2303-kg.github.io/Scholyn/`.
This is an isolated static review build, not the production host. Do not connect a custom domain, a Firebase project or Hostinger to it. Production remains unchanged.

## One-time repository setting
In the **temporary** repository `kunalgautam2303-kg/Scholyn`, open Settings → Pages → Build and deployment. Set Source to **GitHub Actions**, leaving the custom domain blank. If GitHub's `github-pages` environment restricts branches, allow `development` only. Push to `development` or rerun the latest Scholyn development preview workflow after the setting is enabled. Do not enable Firebase deployment or grant production secrets.

Every successful development push now runs the preview workflow. It checks out the exact commit, uses the existing public institution page generator, stages tracked website files in `artifacts/github-pages`, fixes project-relative URL literals in the artifact, forces Firebase configuration off, limits network and form destinations, and makes every page noindex. `preview-manifest.json` identifies the exact commit and generated institution page count. A failed build leaves the previous successful deployment in place; investigate Actions before relying on a preview. Feature branches become visible only when their changes reach development. Authentication, payments and real database writes are deliberately not available.

## Local checks
Run `node --test tests/development-preview.test.mjs`, then `npm run phase1:build && npm run phase1:polish`, then `node tools/build/build-github-pages-preview.mjs --with-institutions`. Serve the artifact mounted at `/Scholyn/`, not the repository root. Example from the repository: `mkdir -p artifacts/preview-local && ln -sfn ../github-pages artifacts/preview-local/Scholyn && python3 -m http.server 4175 --bind 127.0.0.1 --directory artifacts/preview-local`. Visit `http://127.0.0.1:4175/Scholyn/` and compare the revision manifest. Test public routes and navigation; no production credentials are required. To roll back, revert the preview configuration commit in development (never rewrite Git history), or restore the previous GitHub Pages source if needed. Do not touch production settings.
