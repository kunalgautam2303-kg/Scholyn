# Institution feature modules

This lane is the stable modular facade for institution pages. It keeps the existing public runtime and URLs unchanged while giving new source code small, section-specific modules.

`institution-loader.js` delegates to the compatibility loaders under `src/lib/data-loading/institutions/`. Section modules are pure selectors: they do not move, rewrite, or publish legacy browser assets. Existing `assets/js` entry points remain the public runtime until a later runtime refactor proves output parity.
