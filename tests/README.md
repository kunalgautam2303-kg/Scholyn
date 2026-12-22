# Scholyn Tests

Target home for categorized unit, integration, data, security, SEO, site and
end-to-end tests.

Current active tests remain in the root `tests/*.test.mjs` glob until R4 moves
them by category and preserves `npm test` coverage.


The current runner at `tools/tests/run-node-tests.mjs` executes root suites once. Existing categorized entry points import their root implementation; use a specific category path to run that suite, but do not run the root and alias in the same discovery command. See [core structure](../docs/core-structure.md).
