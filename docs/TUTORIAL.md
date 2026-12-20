# Spec: the opening, from the train to the hub

[How it is built](features/opening.md) ·
[Arcade](features/arcade.md) · [Machines](machines/opening.md)

```mermaid
flowchart LR
  train["train in"] --> street["street"] --> iris["FOUR NINES: the tutorial"] --> leave["leave, stir"] --> alive["city wakes"] --> chase["chase"] --> cliff["cliff, fall"] --> portal["green portal"] --> safe["leaked-memory safehouse"] --> val["valgrind"] --> run["run"] --> hub["hub"]
```

## 1. Aims and limits

1. **Teach by playing:** `cd`/`go`, `look`, `cat`, `use`, `take`, `hint`, `skip`, Tab, Up, one
   safe typed challenge.
2. **Show the résumé early:** boards, demos and prizes use real content.
3. **A happy place worth losing:** calm Tokyo street in Tron colours; retro, cyberpunk arcade.
4. **Something watches, subtly.**
5. **End in the turn.**

Never: lock anything, copy a real game or brand, or invent anything about the owner. Arcade
flavour is fiction about the arcade only.

## 2. Mood by beat

| Beat            | Mood    | Music          | World                        |
| --------------- | ------- | -------------- | ---------------------------- |
| street to stare | calm    | calm city      | still floor, cyan            |
| arcade          | calm    | jukebox track  | never turns                  |
| stir            | uneasy  | falter, builds | one sign dims to red, steady |
| notice          | turning | falter         | the wave                     |
| seen and after  | angry   | chase          | alive, red                   |

## 3. The tutorial

**FOUR NINES** (フォーナインズ, "ALWAYS OPEN"): the `iris` service seen in the break-in, never explained.
Its name is on tokens, tickets, strips, bags and receipts.

### 3.2 The room

Spots: `door`, `wall` (high scores), `change`, `row` (PACKET RUN, QUORUM, RAINLINE, dead DEEP
STACK), `claw` (GRAB.EXE), `booth` (and jukebox), `counter`, `back`.

- Verbs: `ls`, `cd`/`go`, `look`, `cat`, `use`, `take`, `play` (a demo; free), `inv`.
- Every thing has a `look` line. A thing that can't be used says so kindly, never "command not
  found". Flavour things are welcome.

### 3.3 The lessons

**VESPER** is the attendant in disguise: labelled `ATTENDANT`, in VESPER's colour and chime.
VESPER teaches on purpose, never names the Watcher, and drops the act at the rescue.

| #   | Lesson      | Teaches              | Tie-in                          |
| --- | ----------- | -------------------- | ------------------------------- |
| 1   | Look around | `ls`, `look`, drag   | none                            |
| 2   | High scores | `cd`, `cat`, the log | scores are the headline metrics |
| 3   | The aisle   | Tab, Up, `play`      | demo levels are the jobs        |
| 4   | QUORUM      | the typed challenge  | the phrase is a skill           |
| 5   | A prize     | `use`, `take`        | prizes are the section trinkets |
| 6   | Who you are | `whoami`, `pwd`      | strip prints your alias         |

- Any order; each is a puzzle (world state, hint ladder to the exact line) and gives a ticket.
- **FOUR NINES is a distributed system you hack (owner, 2026-12-09):** each ticket prints a fact of the
  owner's (from `content/`). Skipped lessons still give tickets.
- Tickets are approvals: `use slot` at the counter turns them in for a just-in-time **sudo**
  grant in the power glove (no tickets: approved anyway). No other prize.
- The counter teaches `ls -a`, `hint`, `man`.

### 3.5 Skipping

| Typed           | Effect                                                          |
| --------------- | --------------------------------------------------------------- |
| `skip <lesson>` | Lesson done, ticket given                                       |
| `skip`          | Jumps this part ([diagram](machines/opening.md#story-skipping)) |
| `skip tutorial` | To the harbour                                                  |
| `cd <section>`  | Asks `[y/N]` in the tutorial; straight in after                 |

### 3.6 The safehouse briefing

Teaches evading the Watcher (named here first), inside the crew's story.

| Beat     | Who    | Teaches                          |
| -------- | ------ | -------------------------------- |
| `safe`   | VESPER | leaked memory; the act drops     |
| `crew`   | ORIN   | there were four                  |
| `signal` | ORIN   | `status`                         |
| `round`  | VESPER | `stop`: move while it looks away |
| `drone`  | ORIN   | `hide`                           |
| `phrase` | VESPER | type the phrase                  |
| `ghost`  | ORIN   | `man ghost`                      |
| `rules`  | VESPER | the five lights; `leave`         |

Practice costs nothing; a drill fumbled twice lets you on.

## 4. Pacing

- 3–5 minutes curious, under 2 following offered lines, one line to leave.
- One sentence and one offered line per lesson; no line over two sentences.
- A hint appears after a quiet spell.

## 5. Something is watching

### 5.1 Tells

Seen once, one per lesson at most, escalating, never naming it; each is an event
(`arcade.glimpsed`).

| Tell    | Seen                                   | Heard          |
| ------- | -------------------------------------- | -------------- |
| Scores  | your alias at #1, dated 11408 days ago | none           |
| Demo    | one frame of an eye                    | a dropped beat |
| QUORUM  | a light lit early                      | a low tick     |
| Claw    | drifts toward you                      | motor hum      |
| Booth   | sample strip of your spot, empty       | early shutter  |
| Receipt | printed before you ask                 | printer        |
| Street  | camera turned to you, 見 lit wrong     | none           |

### 5.2 Subliminal

- Encoded, never said plainly; works on the surface; cool, not creepy; never about the owner.
- Listed in `visit/arcade/play/hidden.ts`; tests prove each decodes.
- Vocabulary: `I SEE YOU`, `ICU`, `FACE`, `STAY`, `SMILE`, `WE KEEP COPIES`, `11408`, `9999`.

| Where       | Hidden                                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Jukebox     | titles spell ISEEYOU; notes FACE; Morse hats; 114.08 bpm; reversed motif                                                                  |
| PACKET RUN  | spikes outline an eye                                                                                                                     |
| QUORUM      | lamps blink ICU; capitals spell STAY                                                                                                      |
| RAINLINE    | one car always behind; names I, C, U                                                                                                      |
| DEEP STACK  | note about games nobody played; a save                                                                                                    |
| GRAB.EXE    | prizes face you                                                                                                                           |
| High scores | initials spell WE KEEP COPIES                                                                                                             |
| Merch       | pupil keychain 11408; six figures are you; you in the snow globe; stickers 9999; "do not enrol face"; a fifth frame; "all purchases kept" |

## 6. Look, sound, access

- CRT screens, pixel text from our own font, neon, haze, rain. Red only with the turn.
- Signs are DOM labels, not voxels, in a Noto Sans JP subset (OFL, cut down with `subset-font`,
  game only, under 40 KB).
- Sound is original and synthesised; hidden parts and tells sit under what hides them.
- Every line wanted is on offer over the prompt, and a tap runs it; QUORUM's too. Reduced motion: no clocks or ambient motion.
- Every offered line reachable at 375×667. No task over 50 ms while typing; 60 fps.

## 11. Done means

- Tests: any order and skips, every thing answers, lessons judged two ways, hidden messages
  decode, nothing names the Watcher, `cd` asks then goes, beats map to mood.
- A journey from "Hack in" to the city, also skipping at each point.
- Captures at 1600x900 and 390x780, a long-task trace.

## 12. Later: playable cabinets

- `play` runs a demo now; a game plugs into the cabinet without touching the room.
- Pure, typed, `Esc`/`quit` always leaves, never needed for a lesson.
- Original, true about the owner, subliminal. Each gets its own spec.

## 16. From the train to the hub (owner, 2026-12-05)

### 16.1 The story

1. A Tokyo commuter train that builds round you, coming from very far through a small town while
   the city is built in the distance (owner, 2026-12-07); tunnel, elevated station, stairs to the
   street.
2. The closed street and FOUR NINES.
3. Leaving: doors shut, signs gutter, camera turns, one sign dims. Everyone on the street stops
   and stares; as the city wakes they glitch into tentacle people and come after you (owner,
   2026-12-08).
4. **No separate sea:** the city's own voxels wake from FOUR NINES outward: heaving ground, buildings
   decaying, twisting, growing tentacles.
5. The chase, by `cd`. The street and its buildings collapse behind you, holes open in the road
   with tentacles in them, and the people are processes to `sudo kill` with the power glove from
   FOUR NINES (owner, 2026-12-08; sudo, 2026-12-09).
6. Something flies in and smashes the shutter; behind it, an alley. You run it, the floor drops
   ahead of you, you teeter on the edge, and fall (owner, 2026-12-17): the street was a ledge.
7. The fall, in three parts: land on a slab, a girder, a block; run up it; a typed quick-time event
   (`dodge`, `sudo kill -9 lash`, `roll`); leap for a green portal that is not yours to reach; then
   the portal opens under you (voxel ring, shader inside).
8. The safehouse is memory allocated and never freed: no pointer leads there.
9. `valgrind` finds it; run (`jump`, `hide`, `duck`) to the hub.

Nothing needs an answer; damage has a floor and cannot trace you.

### 16.2 The chase

| Leg | Where                    | Ways                         | Prize way            |
| --- | ------------------------ | ---------------------------- | -------------------- |
| 1   | Street                   | `awnings` `crossing` `wires` |                      |
| 2   | Street                   | `stall` `lanterns` `club`    | `swing` (keychain)   |
| 3   | Behind the row           | `shotengai` `arches`         | `alley` (stickers)   |
| 4   | The train off its rail   | `train` `gantry`             | `door` (photo strip) |
| 5   | Platform to the shut end | `stairs` `jump`              | `gates` (token)      |

- 16 s a leg; a strike costs 12 signal (never below 40) and throws you on. The snow globe spares
  one.
- A wrong word lists the ways. Fall events give 4 s.
- `sudo ps aux`, `sudo kill <pid>`, `sudo pkill husk` (bare: `Operation not permitted`); a tag
  over each can be tapped. Killing holds them off and is never required.
- `pstree` (from a bowl at the noodle stall) and `top` (from the espresso bar) see them too.

### 16.4 Settled (owner, 2026-12-07)

- Route names, prizes, pace, train ride and the draft lines are final as built.
- The beats only told (safehouse sweep and drone dive, the run's wave, dive and beam) are
  told-beats-drawn.
