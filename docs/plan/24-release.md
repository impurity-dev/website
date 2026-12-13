---
status: todo
priority: 24
summary: Playtests, confirmed facts, and the owner's sign-off to publish on GitHub Pages.
needs: [blackout, story-reveal, screens-and-senses, resume-lab, city-signs]
feature: features/app.md
---

# Release

## Goal

Publish only when the owner signs off. **Nothing is published until asked.**

## Spec

- Host: GitHub Pages. `.github/workflows/build.yml` checks and tests every branch; `deploy.yml`
  publishes `main` only. CI runs `pnpm check`, `pnpm lint`, `pnpm test`, `pnpm build` and the
  planted bugs (`pnpm test:mutations`; never run locally).
- The owner's answered items (2026-12-10): the career facts (summary and "Distributed Applications
  Expert" kept; the two Oracle knowledge-graph projects merged into one; Liberty Mutual split into
  Principal Engineer 2021-2023 then Staff Engineer (Solutions) 2023-2024, no "3.5 years"; every
  language real, Scala and VB.NET added); permission to describe current Oracle work as written;
  host chosen. Re-check each against `src/lib/content/` and `resume.pdf` before release.
- Never add a phone number, address or email anywhere.
- Playtests: two non-engineers and one engineer play the whole game (see
  [non-engineer-walk](non-engineer-walk.md) for the method); record where they trip.

## Tasks

- [ ] Two non-engineers and one engineer play it; findings become tasks in the right plans.
- [ ] Fix what trips them.
- [ ] Check the content against the owner's facts above and `resume.pdf`.
- [ ] The owner confirms facts, permission and host.
- [ ] A full green CI run on `main`, including the planted bugs.
- [ ] **Owner:** sign off, and say publish.

## Verify

- GitHub Actions green on the release commit; `/resume` and the game load from the Pages URL.

## Review

Filled in when the work reaches `reviewing`.
