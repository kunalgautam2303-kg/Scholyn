# Private School Demo release

The demo is fictional. Keep its full source in the private repository. The live
admin launcher reads one Firestore document (`privateSchoolDemo/active`) only
after the token has the existing Scholyn administrator claim. The server rule
allows a single document read by that claim and forbids all browser writes.
Hosting ships the launcher, not the document or demo source. The public
`/schools/` and career guidance pages are not involved.

## Prepare and verify (no live changes)

- Run `node scripts/package-private-school-demo.mjs` in a clean checkout.
  This command emits a Firestore REST document body; it makes no network calls.
  Redirect it only to a private temporary directory outside all hosting outputs.
- Verify the private renderer and production route checks in the School Dashboard
  production build/browser workflow. Test Firebase rules in the emulator.
- Confirm both `/school-dashboard/` and the legacy admin demo asset directory
  are absent from all Hosting build outputs and review snapshots.
- The server stores one document under 900 KB. This fits the existing standard
  Firestore free-quota document size; no additional database or billed feature is
  intended. Check the target project’s usage before release.

## After release authorization

1. Confirm the selected Firebase project and production rules revision, keep a
   rollback copy, and publish only the added claim-protected rule. Never add a
   publicly readable fallback.
2. Use an authorized existing Cloud IAM administrator to write the packaged body
   to the one `privateSchoolDemo/active` document. Use the exact production
   project and existing `(default)` database; do not enable client writes or
   place this file in a public artifact. Verify sign-out/non-admin denial and
   existing-admin access without touching real school records.
3. Release the approved Hosting change. Verify the admin launcher, then verify
   both old demo directories return 404 and the public school registration and
   guidance routes work. Firebase Hosting's Hosting-only deployment does not
   publish the Firestore rules or this content automatically.
4. Turn off old public review deployments or replace them with sanitized
   artifacts; confirm any production preview channels and older CDN caches
   no longer serve demo files. Past downloads cannot be recalled.
5. For updates, prepare a fresh package and replace only this private document
   through the same IAM process. To roll back, restore a previous private payload
   or take just the demo offline; never republish its static public assets.
