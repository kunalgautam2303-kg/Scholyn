# 2026-09-14 Course Library production release

This release republishes the merged Course Library redesign after GitHub Actions access was restored.

Production target commit lineage includes the full counselor-style Q&A redesign across 203 approved course profiles, course-family fit and alternative guidance, connected Engineering/BCA/B.Sc Computer Science journeys, and government/public-only institution and exam discovery controls.

The purpose of this release marker is to trigger the standard main-branch validation and Firebase Hosting deployment pipeline without changing generated application data by hand.

A dedicated release PR is being merged after Actions restoration so the normal merge-to-main event can run the complete production validation and Firebase release path.
