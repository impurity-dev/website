---
status: done
summary: The opening, street to harbour: FOUR NINES, the chase, the fall, the safehouse, the run.
feature: features/opening.md
---

# The tutorial (the opening)

## Goal

A recruiter breaks in, walks a closed street, learns the verbs in the arcade FOUR NINES, is chased,
falls through a portal, meets the Watcher in a safehouse and runs to the harbour. The spec is
[TUTORIAL.md](../TUTORIAL.md); how it is built is [features/opening.md](../features/opening.md).

## Spec

- Parts: `visit/story` (pure beats, `script.ts` words), `visit/street` (the street and the chase),
  `visit/arcade` (FOUR NINES: six lessons, a ticket fact each, JIT `sudo` grant), `visit/later`
  (safehouse, run), `app/world` (the world host). Machines: `docs/machines/opening.md`.
- Never locks: `skip tutorial`, a bare `skip`, `ghost`, `blackout`, `/resume`; `cd` works once the
  opening is over (during it `/home/tyler` is `Permission denied`).
- The visitor is a recruiter with WINSLOW; the Linux tree with `/home/tyler` shut; `pwd` and the
  prompt give real paths under `/mnt/street`.

## Tasks

- [x] T1 to T6: street, FOUR NINES, verbs, lessons, screens, sound, secrets.
- [x] FOUR NINES as the résumé's distributed system: a fact per ticket, the tickets buy a JIT `sudo`
      grant; `eat`/`drink` teach `pstree`/`top` (owner, 2026-12-09).
- [x] T7a to T7h: leaving, the train in, the city waking, the five-leg chase (now seven), the fall,
      the green portal, the safehouse and `valgrind`, the run to the harbour.
- [x] T8: the Watcher's voice; cleanup; an uncut run at about 60 fps.
- [x] Renames: arcade FOUR NINES, station ON-CALL (owner, 2026-12-10).
- [x] The Watcher's mouth under the street, over the arcade's doors and in each leg; a husk in the
      way on legs 2, 4 and 6 that you kill or take the hit (owner, 2026-12-10).
- [x] Chase typing time (owner, 2026-12-11): 16 s to choose; pounce 3.5 s, strike 3 s, swarm 5 s,
      the husk 4 s; the fall's 4 s unchanged. No command buttons: commands glow over the prompt.
- [x] Captures of the whole opening at both sizes; a test per ground that no way clips.

## Verify

- `pnpm vitest --run src/lib/visit src/lib/app`, `pnpm check`; the opening replayed only when a
  goal closes.

## Review

- **Changed:** the whole opening is built and judged; the Watcher's mouths, the husks and the
  chase's typing times were accepted 2026-12-11.
- **Look at:** nothing outstanding. Changes still wanted here are their own plans
  ([arcade-darker-words](arcade-darker-words.md), [eat-drink-steam](eat-drink-steam.md),
  [told-beats-drawn](told-beats-drawn.md), [horrific-drones](horrific-drones.md)).
- [x] Sign-off: accepted by the owner 2026-12-07; later changes "fine for now" 2026-12-11.
