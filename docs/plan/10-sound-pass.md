---
status: todo
priority: 10
summary: Each part of the game gets sound that is great for its own part and emotion, in one spirit.
feature: features/sound-and-mood.md
---

# Sound pass

## Goal

Owner, 2026-12-10: **keep one spirit, but each part must sound great for its own part and
emotion**, worked through part by part. Carries the kept idea of sound and spray as ground rises
out of the water ([ground-rise-sound](ground-rise-sound.md) is its own plan).

## Spec

- All audio is synthesised (`kit/audio/`: `synth.ts`, `groove.ts`, `score.ts`, `theme.ts`,
  `band.ts`, `train.ts`, `warp.ts`, `room.ts`, `morse.ts`; mood from `mood.ts` →
  `SoundMood`; app wiring `app/sound.ts`). Music reads the mood machine; no scene calls sound
  directly, they publish events.
- A part is one row of this table; each gets a **brief** (emotion, tempo or pulse, palette, what
  triggers its changes) written into `features/sound-and-mood.md`, then built to it.

| Part                 | Emotion               | Today                                                        |
| -------------------- | --------------------- | ------------------------------------------------------------ |
| Break-in             | urgency, hacking      | see [breakin-music](breakin-music.md)                        |
| Train in             | awe, distance         | `train.ts`, `warp.ts`                                        |
| Street               | wet, neon, unease     | mood + street sounds                                         |
| Arcade               | warm, then wrong      | `room.ts`, jukebox (7 tracks)                                |
| Chase                | dread, speed          | mood, heartbeat                                              |
| Safehouse            | held breath           | `later/`                                                     |
| City                 | scale, loneliness     | mood                                                         |
| Places               | each its own          | per place                                                    |
| Blackout and the end | collapse, then relief | see [blackout](blackout.md), [story-reveal](story-reveal.md) |

- Rules: mix levels per part in `mixer.ts` (one master, no clipping, a limiter); reduced-sound and
  `--mute-audio` captures stay silent; audio never starts before a gesture; every voice disposed
  through `DisposableManager`.
- **Claims about sound are only the owner's** (rule 3 of the board): Claude measures levels and
  renders loops; it never says it "sounds good".

## Tasks

- [ ] Write the brief for each part into `features/sound-and-mood.md` (a table row each).
- [ ] Per part, in the order of the table: change `kit/audio` data/voices to the brief, with a test
      for what is deterministic (events, patterns, level ceilings in `audio.test.ts`).
- [ ] A level check: render each part with `scripts/render-audio.mjs`; peak below 0 dBFS, no part
      more than 6 dB from another.
- [ ] The owner listens to each part; ticks it here when accepted.

## Verify

- `pnpm vitest --run src/lib/kit/audio`, `pnpm check`; by ear, owner only.

## Review

Filled in when the work reaches `reviewing`.
