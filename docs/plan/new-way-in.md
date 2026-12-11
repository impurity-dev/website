---
status: reviewing
summary: The break-in, scan, dive and the calm-to-angry turn that open the game.
feature: features/opening.md
---

# A new way in (break-in, scan, dive)

## Goal

The game opens as a break-in by an anonymous intruder (the recruiter): a scan, a dive into the
system, and the calm sea turning angry. Built 2026-12-03, never judged.

## Spec

- `visit/breakin/`: `Breach.svelte` (the break-in screen, typewriter text from `typewriter.ts`),
  `intrusion.ts` (its machine), `Dive.svelte` and `dive.ts`, `messages.ts`. Identity scan:
  `kit/identity/` (`verifyIdentity`; **the capture is simulated; never a real camera**). The scan
  holds still until `world.ready` (at most `HOLD_MOST`).
- Never lock: `skip tutorial` and a bare `skip` pass any part; reduced motion has no clocks.
- Its music is [breakin-music](breakin-music.md) (to come).

## Tasks

- [x] Break-in, scan, dive, calm-to-angry turn (its water roam became the street opening).
- [x] Tests: `dive.test.ts`, `intrusion.test.ts`, `typewriter.test.ts`.

## Verify

- `pnpm vitest --run src/lib/visit/breakin src/lib/kit/identity`; play from page load at both sizes.

## Review

- **Changed:** nothing new this round; the break-in, scan and dive are as built 2026-12-03.
- **Look at:** page load to the first street; the scan; the dive's turn from calm to angry.
- [ ] Sign-off: the owner accepts, or says what to change (music is its own plan).
