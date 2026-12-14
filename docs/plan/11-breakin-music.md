---
status: todo
priority: 11
summary: The break-in plays a drum and bass, hacking track.
needs: [sound-pass]
feature: features/sound-and-mood.md
---

# Drum and bass for the break-in

## Goal

Owner, 2026-12-10: the break-in's music should be **drum and bass, a hacking track.**

## Spec

- The break-in is `visit/breakin/` (`Breach.svelte`, `Dive.svelte`, `intrusion.ts`, `dive.ts`).
  Music is synthesised, no samples: `kit/audio/` (`groove.ts` the beat engine, `jukebox.ts` the
  `Track` shape, `score.ts`, `mood.ts` mood from the watcher snapshot, `theme.ts`, `synth.ts`).
- Add a `Track` (`jukebox.ts`) or a dedicated groove for the break-in:
    - tempo 172 to 176 bpm (`tempo`), kick on sixteenths `[0, 10]`, snare `[4, 12]` (two-step), hats
      `sixteenths` with a ghost snare at `[7, 15]`;
    - bass `rolling` (a sub sine plus a mid reese: two detuned saws through a low-pass), a minor
      chord loop from `CHORDS`;
    - a stab or Morse line (`morse`) spelling a word from the visitor's alias, in the open hats.
- Phases follow the break-in's machine: the scan builds (filter opens, hats only), the dive drops
  the full groove, the calm-to-angry turn adds distortion. Mood goes through `SoundMood`, never by
  calling the audio from the breach screen: the screen publishes events, sound reads them.
- It must stop cleanly (DisposableManager) when the break-in ends or `skip` is typed, and never
  start before a user gesture (audio context rules; reduced-sound users keep silence).
- Not in this plan: the street's or the arcade's music (see `sound-pass`).

## Tasks

- [ ] Add the track data and, if the groove cannot do two-step, the smallest change to `groove.ts`
      (tests in `groove.test.ts`: the pattern's events per bar).
- [ ] Wire the break-in phases to mood in `mood.ts`/`app/sound.ts`; tests for phase to mood.
- [ ] Render a loop to check it with `scripts/render-audio.mjs`; the owner listens (Verify).
- [ ] Teardown through `DisposableManager`; a test that `skip` silences it.
- [ ] Update `features/sound-and-mood.md`.

## Verify

- `pnpm vitest --run src/lib/kit/audio src/lib/visit/breakin`, `pnpm check`.
- By ear, owner only: `pnpm preview`, load, `Hack in`; scan and dive. Do not claim it sounds right
  from a render alone.

## Review

Filled in when the work reaches `reviewing`.
