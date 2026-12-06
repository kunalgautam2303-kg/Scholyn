# Phase 3 release controls

Phase 3 adds enforceable repository controls for SEO, performance and public-edge health.

The release must preserve these invariants:

- every approved canonical URL has one sitemap owner;
- empty sitemap categories are not advertised;
- canonical tags and JSON-LD remain machine-validated;
- the verified Course Library hub and every approved Course V2 page remain owned by `sitemap-courses.xml` exactly once;
- Course Library hub/detail pages are included in the core-route performance budget;
- local JavaScript and core-page script weight remain inside explicit budgets;
- large build-only artifacts stay outside normal Git history;
- HTML revalidates while generated data and static assets use differentiated cache policies;
- production responses expose the required security headers;
- the production deployment verifies the Course Library hub, a representative Course V2 detail page and the Course sitemap before accepting the live release;
- the post-deploy edge check verifies the exact deployed commit through `deployment-manifest.json` before checking headers, Course Library availability and Course sitemap coverage;
- crawl and source-freshness state is written to the deterministic Phase 3 health report.

The repository release rule remains unchanged: all PR gates must pass on one unchanged user-authored head, generated output must be synchronized, the exact merge commit must deploy through Firebase Hosting, and live verification must pass before the phase is considered released.
