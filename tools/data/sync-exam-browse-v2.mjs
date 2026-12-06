#!/usr/bin/env node

// Finish the complete public Career Library after Career V2 normalization so
// salary coverage, stream guidance and work-mode guidance survive every build.
await import('./careers/complete-career-library.mjs');
await import('./careers/refine-career-work-environment.mjs');

// Keep the reviewed overview differentiator first, then rebuild every public
// Exam Library runtime/browse artifact from canonical content/exams records.
await import('./rewrite-generic-exam-v2-overviews.mjs');
await import('./build-exam-decision-dossiers.mjs');
await import('./stabilize-exam-decision-dossier-build.mjs');
// Attach annual Exam Cycle records only to the generated runtime so dated facts
// never leak into the stable Exam Profile V2 source records.
await import('./exams/publish-current-cycle-runtime.mjs');
// Build relationships last so cross-links reflect the finalized decision dossiers.
await import('./build-decision-relationships.mjs');
