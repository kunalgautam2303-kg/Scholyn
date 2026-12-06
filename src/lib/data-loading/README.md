# Data Loading

Target home for data loaders that hide physical source layout from application
pages.

Institution loaders under `institutions/` now provide the first compatibility
API for that pattern. They prefer future `content/institutions/` shards and
fall back to the current authoritative `data/institutions/` files until R7 data
parity is approved.
