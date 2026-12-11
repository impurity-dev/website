---
status: done
summary: The opening's first half tidied: one place model, one machine tree, packages by when and where.
feature: features/opening.md
---

# Clean up the opening

## Goal

Nothing visible changes; the code under the opening is simpler, and tests check states and events,
not wording.

## Spec

- One place model, one machine tree, the world follows events; packages by when (`visit/` chapters)
  and where (`kit/`); `EntryController` split into parts; street stands defined once (`StreetSet`),
  `street.ts` split. `architecture.test.ts` enforces the layers.

## Tasks

- [x] One place model, one machine tree, the world follows events (steps 1 to 3).
- [x] Packages by when and where (owner, 2026-12-04).
- [x] `EntryController` split into parts (step 4).
- [x] Street stands defined once; `StreetSet`; `street.ts` split (steps 5 and 6).

## Verify

- `pnpm test`, planted bugs updated (CI), captures at both sizes unchanged.

## Review

- **Changed:** nothing a visitor sees; the code is organised by chapter.
- **Look at:** nothing.
- [x] Sign-off: accepted by the owner 2026-12-07.
