# Institution Content

Target institution content is split into:

- `directory/` for lightweight searchable records covering all institutions;
- `details/` for official-source-enriched institution detail folders;
- `registries/` for authoritative identity sources;
- `evidence/` for official-source evidence;
- `schemas/` for validation contracts.

The current canonical institution data remains in `data/institutions/` until a
validated non-destructive migration moves it.

R7 directory shards may be present before detail folders. Detail folders should
remain limited to researched publication-index institutions, starting with a
capped dry-run plan rather than a full national tree.
