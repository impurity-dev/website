---
status: todo
priority: 11
summary: Type the ids that feed the constant tables (deed verbs, speakers, cabinets, stands, ways, apps) so the 57 remaining Record<string, X> become Record<Union, X> and a typo fails the build.
needs: []
feature: features/architecture-review.md
---

# Typed ids for the constant tables

## Goal

Owner, 2026-12-18 (option A, after plan 10): the `Record<string, X>` tables that remain after
`typed-maps` are keyed by ids that reach them as plain `string`, so a misspelt key compiles and
silently does nothing. Plan 10 did it once, for beats: `story.beat` became `BeatId | undefined` through
the bus, the audio director and the atmosphere, and `OF_BEAT` / `BEAT_SOUNDS` became
`Partial<Record<BeatId, …>>`; typing the input also found a test that used a beat that does not exist
(`'rescue'`). This plan does the same for each family of ids below, source first, table second.

## Spec

```mermaid
flowchart LR
  src["where the id is made<br/>(a list, a event, a type)"] --> union["union written once,<br/>derived from the list"]
  union --> carry["events, props, handlers<br/>carry the union"]
  carry --> table["Record&lt;Union, X&gt;<br/>complete, or Partial where a miss is normal"]
```

### Rules

- **Source first.** A table becomes `Record<Id, X>` only after what looks it up is typed `Id`; never a
  cast (`as Id`) at the lookup, which would hide the typo again.
- **One union per family, written once, derived from the list that already exists** (`as const` array,
  then `(typeof LIST)[number]`), not a second list typed by hand.
- **`Record<Id, X>` when every id has an entry** (the compiler says one is missing); `Partial<Record<Id, X>>`
  where a miss is normal and has a default.
- **A union lives in the lowest layer that needs it** (`content/`, `kit/` or `core/`) so `kit` tables can
  use it; `visit/story` re-exports (`Speaker` moves down, the chapter keeps its export).
- A test that used an id that does not exist is fixed to a real one, and said so in the Review.
- Free text stays `string`: what the visitor types, file paths, `content/` JSON.
- **Not built:** no change to what is drawn, heard or simulated; the families that are text stay text.

### Families

| Family (union)                                      | Made in                                                 | Tables that become `Record<Union, …>`                                                                                                              | Carried through                                                        |
| --------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `DeedVerb`                                          | `kit/explore/place.ts` (`Deed.verb`)                    | `app/sound.ts` `FIGHT_SOUNDS`, `BLOW_SOUNDS`; `app/world/cues.ts` `ARM_DEEDS`; `visit/arcade/acts.ts` `ACTS`                                       | `Deed`, `Act`, `opening.acted`, the arcade and street acts             |
| `Speaker`                                           | `visit/story/script.ts`, moved to `content/`            | `kit/face/speakers.ts` `VOICES`; `kit/face/characters.ts` `DESIGNS`; `visit/story/story.ts` `Advice`; `script.ts` `replies`                        | `Message`, `Avatar`, `designOf`, `voiceOf`, chat lines                 |
| `CabinetId`                                         | `visit/arcade` (the cabinet list)                       | `acts.ts` `DEMOS`, `NAMES`; `sounds.ts` `ATTRACT`; `marks.ts` `ARCADE_SIGNS`                                                                       | screens, `played`, `arcade.lapped`                                     |
| `StandId`                                           | `visit/street/buildings/stands.ts`                      | `visit/street/sounds.ts` `OF_STAND`                                                                                                                | street waypoints, `Locale` lookup                                      |
| `WayId` (chase and parkour ways)                    | `visit/street/ways`, `metropolis/nav.ts` `WAYS`         | `moves.ts` `PARKOUR`, `SIGHTS`, `BLOCKS`; `chase.ts` `ways`, `tools`; `story.ts` `Advice`/`tones`; `terrain.ts` `wayTiles`; `metropolis.ts` `ways` | `Chapter.way`, `waves`, `rising`, the chase offer event                |
| `BeatId` / `AttackId` (the rest of `later/told.ts`) | `visit/story/script.ts`, `visit/later`                  | `later/told.ts` `TOLD_BY_BEAT`, `TOLD_BY_ATTACK`                                                                                                   | `safehouse`, `metropolis` attack events                                |
| `SectionId` (about, skills, experience, …)          | `content/` sections                                     | `city/metropolis/portals.ts` `SHAPES`, `MOUTHS`; `places/about.ts` `MEMORIES`, `archive.ts` `SLOTS` (by file id, left text where it is a path)     | `Portal`, `Place`, the hub chapters                                    |
| `AppName`, `ServiceKind`                            | `sims/system/services/fleet.ts` `APPS`; `sims/topology` | `sims/viz/draw.ts` `APP_COLOURS`, `KIND_COLOURS`; `PlatformView`/`PipelineReadout` `KIND`; `serving.ts` `Endpoints`; `topology.ts` quorum table    | `Env.load` (a `Tally` keyed by `AppName`), `Fleet`, `Serving`, the viz |
| `ChunkId`                                           | `engine/shaders/library.ts`                             | `compose.ts` `chunks`, `library.ts` `ShaderFiles`                                                                                                  | the shader library's loader                                            |
| `ToneId`, `ThemeId`                                 | `kit/shell/themes.ts`, `street/signage/neon.ts`         | `themes.ts` `ALIASES` (alias is text, value is `ThemeId`); `neon.ts` `TONES`                                                                       | the theme setting, neon signs                                          |

Tables left as `Record<string, X>`, each with the reason in the doc: handler tables keyed by what is
typed (`Command`), `hints`, `shell-man.ts` `MAN` and `intrusion.ts` `DROP`/`ANYWHERE` (typed words and
file names), `box.ts` `CAUSEWAY_FILES`/`STATIC_FILES` (paths), `core/state-machine.ts` handlers (event
types, a cast over a typed `on`), `ingress.ts` `vv` (version vector by node id: data), `morse.ts`
`CODE` (a character), message `tones`.

## Tasks

- [ ] Inventory: for each of the ~57 constant tables, its family from the table above or "text", in `docs/features/architecture-review.md`; correct the families here where the code says otherwise.
- [ ] `DeedVerb`: union from the verbs the acts use; `Deed`, `Act` and `opening.acted` typed; `FIGHT_SOUNDS`, `BLOW_SOUNDS`, `ARM_DEEDS`, `ACTS` keyed by it.
- [ ] `Speaker` moved to `content/`, re-exported by `visit/story`; `VOICES`, `DESIGNS`, `Advice`, `replies` keyed by it.
- [ ] `CabinetId` and `StandId`: unions derived from their lists; their tables keyed by them.
- [ ] `WayId`: union derived from `WAYS`; chase, parkour, terrain and the offer event typed.
- [ ] `later/told.ts`: keyed by `BeatId` and `AttackId`.
- [ ] `SectionId`, `AppName`, `ServiceKind`, `ChunkId`, `ToneId`, `ThemeId` families.
- [ ] The guard's `RECORDS` bound lowered to what remains; each remaining `Record<string` has its reason in the doc.
- [ ] `docs/CODEQUALITY.md` and the `features/` docs that name these tables updated.

## Verify

- After each family: `pnpm check` (the compiler is the proof: a key missing from a `Record<Union, …>` fails), then
  `pnpm vitest --run <folder>` for what it touched.
- No `as` cast was added at a lookup: `git diff | grep " as "` on the lookups.
- `pnpm verify` at the end; play the arcade and the chase at 1600x900 and 390x780 (`--mute-audio`),
  since sounds and acts are keyed by these ids.
- The guard's `Record<string` count before and after is in the Review.

## Review

Filled in when the work reaches `reviewing`.
