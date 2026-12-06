---
name: Repository migration
about: Track a non-destructive repository architecture migration task
title: "[Migration]: "
labels: repository-migration
assignees: kunalgautamsa2303
---

## Phase

R0-R14 phase and subsystem.

## Intended change

Describe the repository organization change. Public behavior must remain unchanged unless explicitly approved.

## Required validation

- [ ] Relevant `npm run repo:*` phase guard
- [ ] Relevant fixture guard
- [ ] `npm run repo:architecture`
- [ ] `npm run site:syntax`
- [ ] Public-surface comparison, when generated output can change

## Owner approvals needed

List any staging, commit, push, PR, generated-output cleanup or deployment approvals separately.
