# Spec: the tutorial (the street and the arcade)

Status: **planned, not built** (2026-12-03, revised the same day with the owner's answers).
Replaces the roam on the water (`outside.ts`) and the causeway (`shore.ts`) as the start of
the opening. Plan item 1 in `docs/PLAN.md`. Decisions still open are marked **[owner]** and
collected at the end.

**The owner's direction (2026-12-03):**

- **Now:** walk around the arcade, look at things and interact with them, like a typing
  adventure, as the tutorial.
- **Eventually:** every cabinet becomes a playable minigame. Not in this spec, but the
  cabinets are built with a place for a game to plug in (section 12).
- **The feel:** retro and cyberpunk.
- **The Japanese text:** a subset of Noto Sans JP.

**And (2026-12-03, second round):**

- **The name** is the world's or something about being watched, eerily: the arcade is
  **IRIS** (section 3.2).
- **The attendant is VESPER.**
- **`cd <section>` asks first** during the tutorial.
- **The jukebox changes tracks**, all cool 80s synthwave and cyberpunk.
- **Everything is subliminal:** the jukebox's tracks, the cabinets' games and demos, even
  the merch on the prize shelves carry hidden messages (section 5.2).

## 1. What it is for

The first minutes after the dive. In order of importance:

1. **Teach the game by playing it.** The tutorial is a small text adventure in one room. By
   the end the visitor can:
   - move with `cd` and `go`, and `look` at things
   - read with `cat`
   - act with `use` and `take`
   - use `hint` and `skip`
   - knows that Tab completes and Up recalls
   - has answered one typed challenge safely
2. **Show the résumé early.** Every board, screen and prize that says something about the
   owner is real content from `src/lib/content/`, so a recruiter who stops here has still
   read something true.
3. **Be a happy place worth losing.** A calm, Tokyo-inspired street in Tron colours, and an
   arcade full of light, CRT glow and chiptune.
4. **Let something watch, subtly.** Small wrong details that a first-time visitor might
   miss and a second-time one will notice.
5. **End in the turn.** On the way out the eye wakes and the world becomes the angry one
   while you watch.

What must not happen:

- **Nothing is locked.** `skip` ends the tutorial anywhere, `skip <lesson>` passes one, the
  hint ladder always ends in the answer, and `ghost` works.
- **Nothing is copied.** Every cabinet is an original game with an original name, look and
  sound: never a real title, character or brand.
- **Nothing is invented about the owner.** Words about the owner come from the content JSON
  only. The arcade's own flavour (signs, notices, the dead cabinet's note) is fiction about
  the arcade, never about the owner.

## 2. Where it sits in the visit

```
break-in → scan → dive → STREET → ARCADE (tutorial) → STREET again → stir → notice/turn → seen → rescue → safehouse → approach → city
          (built)        (new)    (new)               (new)          (built, re-staged)    (built, unchanged from here)
```

The mood of the visit (`app/atmosphere.ts`) through it:

| Beat                   | Atmosphere                                                 | Music                           | The world                    |
| ---------------------- | ---------------------------------------------------------- | ------------------------------- | ---------------------------- |
| street                 | calm                                                       | calm city                       | calm: still floor, cyan      |
| arcade                 | calm:arcade (a child state, the jukebox's track inside it) | the jukebox's track (section 8) | the arcade's inside: no turn |
| leave (back on street) | calm                                                       | calm city                       | calm                         |
| stir                   | uneasy                                                     | falter                          | calm, one sign dims to red   |
| notice                 | turning                                                    | falter                          | the wave from the tower      |
| seen                   | angry                                                      | eerie                           | angry: water, tentacles, red |

## 3. What the visitor does, step by step

### 3.1 Arrival on the street

- The dive's light clears and the world is built in front of you (owner, 2026-12-04): the
  road spreads from your feet, then every building rises out of it bottom up behind a
  rippling, glowing front (`engine/effects/build.ts`). You stand on the road at the shut end
  of a narrow street at night: a building across it, its shutter down (`look shutter`).
  The street is closed; there is no view out of it.
- The street:
  - signs stacked down the buildings, paper lanterns and vending machines humming
  - overhead wires, an elevated train crossing the far end now and then, steam from a
    noodle stall
  - a wet floor that reflects the light, all in cyan, blue and white
- At its end is the arcade, **IRIS**, its sign flickering (section 3.2).
- RIG (your machine, already speaking in the break-in) says one line: where you are, and
  that the arcade is open. The offered line is `ls`.
- `ls` names what is in the street. `look <thing>` and `cat <thing>` work on all of it, for
  flavour. Only `arcade` leads on.
- Typing `cd arcade` (offered, Tab completes it) **walks** you down the street on its
  floor, as the causeway does now.
- Entering is a short jump into the arcade's inside, not the long door warp.

### 3.2 The arcade: a room to explore

**Its name is IRIS** (アイリス on the vertical sign, IRIS in neon over the door):

- It is the name the visitor has already half seen: the break-in's `nmap` found
  `9999/tcp open iris? uptime 11408 days`, and its process list showed `iris --watch`. The
  sign never explains it; a visitor who remembers will connect it.
- An iris is the part of an eye that opens and closes. The neon under the name reads
  **ALWAYS OPEN**, and its O's are drawn as rings round a dot.
- The 見 ("see") sign on the street hangs beside it.
- Inside, the name is everywhere a business puts its name: the tokens, the tickets, the
  photo strip's frame, the prize bags, the receipt. It reads as branding, and that is the
  point.

The arcade is one room of **spots** you walk between, and each spot has **things** you can
look at and use. It is a text adventure told in the shell's words: the room is a directory,
each spot a directory inside it, each thing a file. So `ls`, `cd`, `cat` and Tab work as
they do everywhere, and the adventure's verbs act on the same names.

The floor plan (seen from the door, looking in):

```
   ┌──────────────────────────────────────────────────────────┐
   │  [back]  staff door,           [booth]  photo booth      │
   │          notices               [jukebox]                 │
   │                                                          │
   │  [wall]  HIGH SCORE      [row]  cabinet aisle:     [claw] │
   │          wall                    PACKET RUN,       GRAB.EXE│
   │                                  QUORUM, RAINLINE,        │
   │                                  DEEP STACK (dead)        │
   │                                                          │
   │  [door]  entrance,       [change] change machine          │
   │          rain on glass   [counter] prize counter          │
   └──────────────────────────────────────────────────────────┘
```

**Spots** (each a camera stand; `cd <spot>` or `go <spot>` walks there, and `step` moves a
little within it, both built):

| Spot      | What is there                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------ |
| `door`    | where you arrive; the glass doors with rain on them and the street's signs bleeding through      |
| `wall`    | the HIGH SCORE wall: a tall board of names and scores                                            |
| `change`  | the change machine (FREE PLAY TONIGHT); a bench                                                  |
| `row`     | the cabinet aisle: PACKET RUN, QUORUM, RAINLINE, and DEEP STACK, dark with a note taped to it    |
| `claw`    | GRAB.EXE, the claw machine, full of prizes                                                       |
| `booth`   | the photo booth, its sample strips, and the jukebox beside it                                    |
| `counter` | the prize counter: shelves of prizes, a ticket slot and a bell                                   |
| `back`    | the staff door (never opens), a corkboard of notices; `ls -a` finds a crew note (game note only) |

**The verbs.** Every one is shown in `man`, offered at the prompt when it fits, and has a
button on touch:

| Verb                     | Does                                                                                                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ls [spot]`              | what is here (or there): spots from the room, things at a spot                                                                                                                                                    |
| `cd <spot>`, `go <spot>` | walk there; `cd ..` or `cd door` goes back to the door                                                                                                                                                            |
| `look`                   | describes the spot you are at, and sweeps the head across it (built gesture)                                                                                                                                      |
| `look <thing>`           | describes the thing, and the head turns to it and leans in                                                                                                                                                        |
| `cat <thing>`            | reads what is written on it (the scores, a marquee, a notice, a strip)                                                                                                                                            |
| `use <thing>`            | works it: the change machine gives a token, the claw grabs, the booth takes a photo, the jukebox plays the next track (`use jukebox <n>` picks one; `cat jukebox` lists them), the bell rings                     |
| `take <thing>`           | picks it up: a token, a prize, a photo strip                                                                                                                                                                      |
| `play <cabinet>`         | **now:** the cabinet runs its demo full on its screen while you watch, with a line about the game. **Later:** the minigame (section 12). It never needs a token tonight, since the marquee says FREE PLAY TONIGHT |
| `inv`                    | what you carry (also shown on the visor)                                                                                                                                                                          |
| `hint`, `skip`, `man`    | as everywhere                                                                                                                                                                                                     |

- **Looking offers the command (built):** turning the head with a drag lights the nearest
  thing and offers `look <thing>` at the prompt. Tab takes it.
- **Typing turns the head (built):** while you type `look claw`, the head comes round to
  the claw.
- **Every thing has a `look` line.** Some also have a `cat` line, and a few can be used or
  taken. Things that can't be used say so in one friendly line, never "command not found".
- **Flavour things** that teach nothing are welcome: the rain on the glass, the bench, the
  jukebox, the dead cabinet's note, the corkboard. They make the room worth looking at.

### 3.3 The lessons

**THE ATTENDANT is VESPER** (decided), in disguise: a bored, friendly voice over the
arcade's speakers. She greets you at the door and gives one lesson at a time, in a
suggested order. The offered line follows that order, but any lesson may be done at any
time, and doing one early counts.

- **On the crew channel** she is labelled `ATTENDANT`, but her lines use VESPER's colour
  and chime. Nobody says so; it is the first subliminal thing a returning visitor notices.
- **She is teaching you on purpose.** VESPER knows what is coming and is getting a new
  arrival ready for it, without saying why. Her lines lean that way without breaking the
  disguise ("Learn the controls. You never know when you'll need them.").
- **The reveal** comes at the rescue: her first line there is in the attendant's voice
  ("Floor's closed, kid. Come on."), then she drops it. The rescue's script gets that one
  line changed; nothing else in it moves.
- **She never names the Watcher** and never says plainly that something watches (the
  rule in section 5).

Each lesson is a small puzzle in the style of `visit/city/hub/puzzle.ts`:

- **Steps** say what the world must look like, never which keys to type.
- **The last step is the goal.**
- **A hint ladder** ends in the exact line.

Finishing a lesson prints a **ticket** from the nearest machine (the visor shows
**tickets 0 / 6**).

| #   | Lesson              | Where            | Teaches                                                                                     | Goal (world state)                                                       | Résumé tie-in                                               | Subtle tell (section 5)                                        |
| --- | ------------------- | ---------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------- |
| 1   | **Look around**     | `door`           | `ls`, `look`, `look <thing>`; dragging to look                                              | a thing has been looked at                                               | none                                                        | none (it is the first minute)                                  |
| 2   | **The high scores** | `wall`           | `cd <spot>`; `cat`; `open` and `close` the log                                              | `scores` has been read                                                   | the scores are the owner's headline metrics                 | your new alias is #1, dated 11408 days ago (the `iris` uptime) |
| 3   | **The aisle**       | `row`            | Tab completion and Up for history; `play`                                                   | a cabinet's demo played from a line completed by Tab or recalled with Up | each cabinet's demo names its levels after the owner's jobs | PACKET RUN's demo shows one frame of an eye, once              |
| 4   | **QUORUM's join**   | `row` (QUORUM)   | the **typed challenge** used later on walks: a short phrase against a slow clock, or `skip` | one challenge answered, or skipped                                       | the phrase is a skill from the content                      | the third light is already lit before you start                |
| 5   | **A prize**         | `change`, `claw` | `use` and `take`: a token from the change machine, the claw, the prize                      | a prize is held                                                          | the prizes are the five sections' reward trinkets           | with nobody playing, the claw drifts to follow you             |
| 6   | **Who you are**     | `booth`          | `whoami` and `pwd`                                                                          | `whoami` run inside the booth, and the strip taken                       | the strip prints your alias and "role: guest"               | its sample strip is of the spot where you stand, empty         |

The **prize counter** is a station, not a lesson:

- It teaches `ls -a` (the shelf's hidden box holds a crew note), `hint` and `man`.
- `use bell` brings the attendant's voice. Tickets buy a trinket that only decorates the
  visor (decided, owner 2026-12-04: keep the trinket).
- Its list of prizes is the five sections, each with the door it belongs to in the city.
- **The merch** on its shelves is IRIS-branded and subliminal (section 5.2): every piece
  has a `look` line that reads as an ordinary souvenir, and something under it.
- Its tell: the receipt is printed before you ask.

Notes:

- **Tickets:** nothing later needs one, so skipping costs nothing. A skipped lesson still
  gives its ticket, and the counter has a joke substitute for a visitor with none, as the
  Blackout does.
- **QUORUM's join is gentle:**
  - no clock under reduced motion
  - buttons on touch
  - it can never fail you out
  - it shows what the later ambushes look like, without their cost
- **Lesson 3 needs no minigame.** `play` runs the cabinet's demo. The lesson is about how
  the line was typed, not about the game.

### 3.4 Leaving, and the turn

**Superseded in part (owner, 2026-12-05): see 16.** Leaving IRIS is as below up to `stir`;
what follows is the city coming alive behind you, the chase, the fall and the portal under you.

- Typing `exit`, `cd ..` at the door, or `cd street` (offered once every lesson is done or
  skipped) jumps back out to the street. The arcade's door shuts behind you, and its sign
  gutters.
- **stir** (the old beat, re-staged). You are a few paces down the street when:
  - one sign dims toward red, and stays (no flicker: owner, 2026-12-04)
  - the music skips
  - RIG says "Something moved at the top of the tower. Weather, probably."
- **notice**. The eye opens over the skyline and the turn begins from the tower
  (`atmosphere` turning, built):
  - the change front sweeps out across the city
  - tentacles grow out of the buildings, root first
  - the street's signs turn red as the front passes, steadily
  - the street itself becomes the cursed city where the front passes (15.1): structures
    turn to tentacles or twist and sway red, some sink to nothing, and the road gives way
    to the sea
- **seen**. The front reaches you, and the eye locks on.
- **Our first hack:** just before the water reaches your feet, a green platform knits itself
  under you, cell by cell (`OURS` green). From here on everything you stand on is green.
- **rescue**: a green portal opens beside you, VESPER beckons, `follow` takes you in, and
  something lashes out at you as you go (section 15.1).

### 3.5 Skipping

| Typed                          | Effect                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| `skip` on the street or floor  | Ends the tutorial. The turn plays shortened (about 3 s), then the rescue.                |
| `skip <lesson>` or in a lesson | That lesson is done, its ticket given, and the attendant shrugs.                         |
| `skip` during the turn         | Straight to the rescue (as now).                                                         |
| `skip tutorial`                | Straight to the city's harbour, as today's "skip to the city".                           |
| `cd <section>` anywhere        | **Asks first** (decided): `leave the arcade for <section>? [y/N]`. `y` goes straight in. |

**`cd <section>` asks first** (the owner, 2026-12-03):

- It uses the shared `[y/N]` question (`kit/shell/confirm.ts`), as `resume` and
  `hack` do: `y` or `yes` goes straight in and ends the tutorial (the turn is skipped, as
  with `skip tutorial`); any other line drops the question and runs as a command.
- It applies only while the tutorial runs (the street, the arcade, the walk out). Once the
  turn has begun, and everywhere after, `cd` goes straight in as before.
- Nothing is locked: one `y` is all it costs. `CLAUDE.md`'s rule that "`cd` must always go
  straight in" gains this exception when it is built.

### 3.6 The safehouse briefing, rewritten (owner, 2026-12-04)

**Changed (owner, 2026-12-05): see 16.** The safehouse is in leaked memory, not below the
waterline; VESPER's `safe` line changes to match, and valgrind ends it (16.1).

The arcade now teaches the shell (`ls`, `cat`, `cd`, `whoami`, `hint`, `man`), so the
briefing stops repeating it. It becomes **how to evade the Watcher**, with the commands
that takes, inside **a short story** of the crew. Draft, for the owner to judge in T7:

| Beat     | Who    | The story                                                                                      | Teaches                                                      |
| -------- | ------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `safe`   | VESPER | Drops the attendant's act: below the waterline it cannot see; the arcade was its eye           | `next`                                                       |
| `story`  | ORIN   | A few lines: the crew was four; one let it scan their face and now it walks with their copy    | `next`                                                       |
| `signal` | ORIN   | It traced you once tonight already; your signal is what is left of you                         | `status`: signal, and zero means traced                      |
| `round`  | VESPER | How it hunts: it sweeps, it never stares; she lets a sweep pass over the porthole as you watch | the meter; move only while it looks away; `stop` and `go on` |
| `drone`  | ORIN   | A drone he caught and keeps in a jar dives at you, harmless in here                            | `hide` where there is cover                                  |
| `phrase` | VESPER | It throws a phrase when it catches you moving; she throws one to practise                      | answering a challenge by typing it; `skip` gets out of one   |
| `ghost`  | ORIN   | His one kindness: a way to walk unseen, at the price of the thrill                             | `ghost`                                                      |
| `rules`  | VESPER | The five lights and why we need what is behind them; then out                                  | `leave`                                                      |

- Practice cannot cost signal or trace you; a fumbled drill just repeats once, then passes.
- Each beat stays skippable (`next`, `skip`), as now; `ls` is no longer asked.
- The wording is a draft, a few lines a beat. The Watcher is named here (as now): the rule
  against naming it holds only before the rescue, on the street and in the arcade.

## 4. Teaching order and pacing

- **Target length:**
  - three to five minutes for a curious visitor
  - under two minutes for one who follows only the offered lines
  - one keystroke to leave
- **The order is free.** The attendant suggests 1 → 6, and the offered line follows that
  order.
- **Each lesson:** one sentence of instruction and one offered line. On success the nearest
  machine celebrates with sound and light, and prints a ticket.
- **No walls of text.** Any line longer than two sentences is cut. A `look` line is one or
  two sentences.
- **After 20 s idle** in a lesson, its first hint appears (as in the hub's puzzles).

## 5. Something is watching

Two layers: **tells** (5.1), moments that happen once each and escalate, and the
**subliminal** layer (5.2), hidden messages built into everything, always there, never
announced.

### 5.1 The tells

Rules:

- **Never named.** The existing test that forbids naming the Watcher in the opening covers
  every new line, label, thing and file.
- **At most one tell per lesson,** fired once, never repeated in a visit.
- **Tells escalate** from easy to miss to hard to miss: the scores wall, then the demo
  frame, then QUORUM, then the claw, then the photo, then the receipt, then the stir.
- **Each tell is an event** (`arcade.glimpsed { tell }`). The world, the sound and the log
  react to it. Nothing calls them directly.
- **Looking twice is rewarded.** A thing's `look` line may change after its tell has fired
  ("The claw is back where it was. Was it?").

The tells:

| Tell                   | Seen                                                                         | Heard                              |
| ---------------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| Scores wall            | your alias at #1, an impossible date                                         | none                               |
| Demo frame             | one frame of an eye in PACKET RUN's demo                                     | the music drops one beat           |
| Quorum                 | a light lit before you start                                                 | a low tick under the game's bleeps |
| Claw                   | the claw drifts toward you                                                   | its motor hums while idle          |
| Photo booth            | the sample strip shows your spot, empty                                      | the shutter fires before you ask   |
| Receipt                | printed before you asked                                                     | the printer chatters               |
| Street, on the way out | a dome camera on the arcade's front turned your way; the 見 sign out of step | none                               |

### 5.2 Subliminal: everything carries a hidden message

The owner's direction: the jukebox, the games and even the merch carry subliminal
messages. Everything in IRIS is a little too interested in you, underneath.

Rules:

- **Hidden, never said.** A message is _encoded_ (an acrostic, Morse in a hi-hat, notes
  that spell a word, one frame, a pattern in a print), never written in plain words a
  visitor reads in passing. The break-in's test that forbids plain lines like "we can see
  you" is extended to every arcade line, label, title and file, and the Watcher is never
  named.
- **Two readings.** Everything works on the surface: a good song, a fun demo, a cute
  keychain. The second reading is only for someone looking closely, and rewards them.
- **Cool, not creepy.** The surface is 80s synthwave and cyberpunk at its best: the
  happy world must stay worth losing. The hidden layer is never gore, never a scare, and
  never about the owner.
- **Data, so it can be checked.** Each subliminal is listed in `visit/arcade/hidden.ts`
  with its surface, its hidden message and how it is encoded. A test checks that each one
  really decodes (the Morse in the pattern, the notes, the acrostic) and that none of
  them says it plainly.
- **Findable on purpose.** Looking closely (`look` twice, `cat` the small print, `ls -a`)
  may give a slightly odder line, never an explanation. Nothing gives a ticket for finding
  one; the reward is noticing.
- **No events unless found.** Subliminals are static; when a `look` uncovers one, the floor
  sends `arcade.noticed { hidden }` so the sound or world may answer with a whisper of an
  effect. They are separate from the tells and do not escalate.

**The vocabulary** of hidden messages (short, so they can hide): `I SEE YOU`, `ICU`,
`FACE`, `STAY`, `SMILE`, `WE KEEP COPIES`, `11408`, `9999`, the ring-and-dot of the eye.
They echo the break-in's foreshadowing (the `iris` service, its uptime and port, the
colleague who said not to enrol your face, the copy already kept).

**The jukebox** (decided: you can change tracks; all cool 80s synthwave, cyberpunk):

- Seven original synthesised tracks, picked with `use jukebox` (next) or
  `use jukebox <n>`, listed by `cat jukebox`. Each is its own groove in the style of
  `groove.ts`: gated snares, big pads, arpeggios, a driving bass, neon and rain. The
  arcade's own music (section 8) is track 1, so changing track changes the room's music.
- **Hidden in them:**
  - **The track list is an acrostic.** Read down, the first letters spell `ISEEYOU`:
    _Interstate Neon_, _Static Bloom_, _Echo Park 2084_, _Electric Rain_,
    _Yesterday's Grid_, _Overdrive Heart_, _Underpass_ (working titles; the owner judges
    them in T5).
  - **A lead line spells FACE** in notes (F, A, C, E), the hook of one track.
  - **Morse in the hats:** one track's open hats tap `I SEE YOU` in
    Morse (`.. / ... . . / -.-- --- ..-`) once per long loop, at the level of the rest
    of the hats.
  - **A tempo of 114.08 bpm** on one track, and its loop is 9999 samples longer than a bar
    (only the curious will measure, but it is true).
  - **A reversed phrase:** one bridge plays the eerie score's motif backwards, quiet under
    the pads: the angry world's music already hidden in the happy one.
- Measured offline like the rest of the music: each track's RMS within the calm city's,
  and every hidden part at or under the level of what hides it.

**The cabinets' demos and games** (and, later, their playable games, section 12):

| Cabinet    | Surface                                     | Hidden                                                                                              |
| ---------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| PACKET RUN | a packet dodges lag spikes down a neon lane | the lane's spikes, seen from above, outline an eye; one frame of an eye (the tell, 5.1)             |
| QUORUM     | three lights must agree                     | the lights blink the rhythm of `ICU`; the attract text's capitals spell `STAY`                      |
| RAINLINE   | a racer on wet neon streets                 | the same car is always in your mirror; the high-score names on its attract screen are `I`, `C`, `U` |
| DEEP STACK | dead, a note taped to it                    | the note says it was unplugged "because it kept saving games nobody played"; `ls -a` finds a save   |
| GRAB.EXE   | a claw over a pile of prizes                | the prizes in the pile face the glass, toward you, whichever way you stand                          |
| HIGH SCORE | the owner's headline metrics, arcade-style  | the initials down the board spell `WE KEEP COPIES` across its rows; your alias at #1 (the tell)     |

**The merch** (the prize counter's shelves, and the claw's pile):

| Merch                  | Surface                           | Hidden                                                                            |
| ---------------------- | --------------------------------- | --------------------------------------------------------------------------------- |
| IRIS keychain          | a neon ring with the logo         | the ring's dot is a pupil; its serial number is `11408`                           |
| capsule-toy figure     | a little cyber-runner, one of six | all six are you, in the clothes you were scanned in (the scan's portrait)         |
| snow globe             | the street at night, in rain      | a tiny figure stands where you stood when you came in                             |
| "SMILE!" sticker sheet | cute faces, a camera              | each face's eyes look at the same corner of the sheet; the sheet's code is `9999` |
| T-shirt                | `IRIS · ALWAYS OPEN` in chrome    | the care label: "do not enrol face" (the colleague's warning, as laundry advice)  |
| photo-strip frame      | IRIS's logo in the corner         | the strip has five frames, and the fifth is taken a moment before you sat down    |
| prize bag              | IRIS in neon pink                 | its fine print: "all purchases kept"                                              |

These are a starting list; the lines are written in T6 and the owner judges them there.

## 6. The world

### 6.1 The feel: retro and cyberpunk

The look and sound the whole tutorial aims at:

- **Retro:**
  - cabinets with CRT screens: bezels, curved glowing glass, scanlines, phosphor bloom and
    a flicker (the break-in's monitor look, `Breach.svelte`, reused for the screens)
  - pixel text on every screen, drawn from the project's own 5×7 font (`content/glyphs.ts`),
    so no pixel font needs a licence
  - chiptune square leads, coin and ticket sounds, attract jingles
  - a patterned carpet that glows under black light, chrome trim, a jukebox
- **Cyberpunk:**
  - neon tubes in cyan, magenta and amber over the dark; haze that the light hangs in
  - rain on the glass doors with the street's signs bleeding through
  - Japanese and English signs stacked together; vending machines; overhead wires
  - things slightly too knowing (the tells and the subliminal layer, section 5)
- **Calm, not red:** everything happy stays in the calm palette and warm accents. Red
  arrives only with the turn.

### 6.2 The street (part of the city realm)

- **Where:** it replaces the water roam, west of the harbour (the `OUTSIDE` area). It is
  built from the same lattice as the city, so the turn reaches it like everything else.
- **Its floor is a road** (owner, 2026-12-04): wet asphalt over the sea's floor, a broken
  line, a crossing, drain covers. The street is closed off: the arcade at one end, a
  shuttered building across the other, city all round. **Open for T7:** how the water
  rising and the first green platform play out now that you stand on a road.
- **What is built:**
  - two rows of narrow buildings, 6 to 12 storeys, with lit edges in the calm palette
  - lanterns, vending machines (with a glow and a hum), wires and a stall
  - an elevated rail line crossing the far end, with a train every 40 to 60 s
  - the arcade's front: a wide lit entrance and a big sign
- **The signs** are words, so they are DOM labels placed in the world, like
  `WorldLabels.svelte`, and never voxel text:
  - vertical Japanese and English mixed
  - a few flicker, and 見 flickers out of step
- **The Japanese font (decided):** **Noto Sans JP**, subset to only the characters the signs
  use:
  - kept in `static/fonts/`, its SIL Open Font Licence beside it, and its source and
    licence recorded in the repo
  - made by a script (`scripts/subset-jp.mjs`, using `pyftsubset` or `subset-font`) that
    reads the characters from the signs' data
  - a test fails if any sign uses a character the subset lacks
  - loaded with `font-display: swap` and only by the game, never by `/resume`
  - expected size: 20–40 KB
- **Calm** is the default look. **Angry** applies the built `angerAt`: buildings sprout
  tentacles (lattice `Tendril` cells grown into the street's structures), signs turn red
  where the front passes (never flickering between), and the lanterns go out one by one;
  section 15.1 has the whole turn.
- **Walking** is on the floor only, like the causeway: you are carried along a path of
  stands (street mouth, the stall, the arcade door). The causeway's code (`walkTo`, steps,
  bob, footfalls) is kept and its stands are moved here.

### 6.3 The arcade (a realm of its own)

- **A new realm, `arcade`,** in the shape of `PlaceRealm`:
  - built from blocks, latticed like the places
  - a stand per spot (section 3.2); `focus` walks to a spot or a thing, `ping` lights
    things up, `markers` labels them
  - first person, `EYE` height, short steps
  - `sights()` lists the things, so looking offers `look <thing>` (built)
- **It never turns.** The anger lives outside, and you see it only when you leave.
- **Light:** each cabinet is its own lamp, plus neon tubes, the glowing carpet and a low
  ceiling of light strips. Its palette is the calm one with warm accents (each cabinet has
  its own colour).
- **Things that move** (all small, all off under reduced motion): the claw, the jukebox's
  lights, rain on the glass, the change machine's coin, the ticket strip.
- **Cabinet screens** are canvas elements fitted to each screen's corners in screen space,
  like the labels. Each draws its own original attract loop and demo in the 5×7 pixel font
  and simple shapes, behind the CRT look. Only screens in view are drawn.
- **Performance:** it is built in the scenery worker with the city's heavy parts, never
  during typing (the budget in section 10).

## 7. Architecture

This follows `CLAUDE.md` and the owner's rule: **state lives in the machine hierarchy;
changes travel as events and commands.**

### 7.1 Machines

```
director
├── app: chooser → boot → scan → world
│   └── scenes: … opening …
│       └── story (beats)
│           ├── street            (new beat)
│           ├── arcade            (new beat)
│           │   └── floor (new machine, visit/arcade/floor.ts)
│           │       ├── at:door ⇄ walking ⇄ at:<spot> → leaving
│           │       ├── lessons (beside it: which lesson is offered)
│           │       ├── jukebox: track:1 … track:7 (what is asked for; the mood plays it)
│           │       │   └── lesson (puzzle machine: steps, hints)
│           │       └── cabinet:<name> (while one plays: idle → demo → idle;
│           │                           later: idle → game → over)
│           ├── leave             (new beat: back on the street)
│           ├── stir → notice → seen → rescue → … (built)
│           └── tips (built)
└── atmosphere: hacking → diving → calm → uneasy → turning → angry (built)
    └── calm: street ⇄ arcade (new) → arcade: track:1 … track:7
```

- The `roam` beat and `outside.ts` (spots, `facingOutside`) are removed once this works.
  Their tests move to the new beats.
- **Plain data, not states:** tickets, what you carry, which lessons are done, which tells
  have fired. **States:** where you stand (`at:<spot>`, `walking`), which lesson is
  offered, what a cabinet is doing.
- **The arcade's world** (`visit/arcade/room.ts`) is a pure simulation like the hub's
  `world.ts`: the spots, the things, what each `look`, `cat`, `use` and `take` does, and
  the room's file tree under `~/arcade`, never the résumé's roots.
- A lesson reuses the hub's puzzle shape: a list of steps judged against the room's facts,
  a hint ladder, `skip`.
- **Q7, decided (owner, 2026-12-04): the mood holds the music.** `calm` gets a child for
  the place (`street` ⇄ `arcade`), and the arcade's music is a state of the mood, announced
  with `atmosphere.changed` like every other change of music. The jukebox still picks the
  track: `arcade.track` is heard by the atmosphere, which moves its `arcade` child to that
  track and announces it; the sound follows `atmosphere.changed` only, never the jukebox
  directly. Leaving the arcade returns the mood to `calm:street`.

### 7.2 Messages

New, declared in `visit/arcade/messages.ts`:

| Message                                  | Kind    | From → to                                                                                       |
| ---------------------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `arcade.exec { line }`                   | command | terminal → floor (the arcade's own handling of typed lines, like `hub.exec`); replies with text |
| `arcade.hint`, `arcade.skip { lesson? }` | command | terminal → floor                                                                                |
| `arcade.entered`, `arcade.left`          | event   | floor → story (advances the beats), world (jump in/out), sound                                  |
| `arcade.moved { spot }`                  | event   | floor → world (walk to the spot), sound (the room's mix follows you)                            |
| `arcade.regarded { thing, verb }`        | event   | floor → world (turn and lean to it, the built gesture), sound (its noise)                       |
| `arcade.acted { thing, verb }`           | event   | floor → world (the claw grabs, the coin drops, the booth flashes), sound                        |
| `arcade.played { cabinet, phase }`       | event   | floor → screens (demo, later the game), sound (its music)                                       |
| `arcade.cleared { lesson, tickets }`     | event   | floor → visor (ticket count), sound (win jingle), world (the machine celebrates)                |
| `arcade.glimpsed { tell }`               | event   | floor → world (the tell's visual), sound (its sting), log (nothing said)                        |
| `arcade.said { who, text }`              | event   | floor → crew channel (VESPER's lines, labelled `ATTENDANT`)                                     |
| `arcade.track { n }`                     | event   | floor (jukebox) → atmosphere (the mood plays it), world (the jukebox's lights)                  |
| `arcade.noticed { hidden }`              | event   | floor → sound and world (a whisper of an effect when a subliminal is uncovered)                 |

- The street is walked with the city's own commands (`city.go` style). It gets
  `world.travel` for the jump in and out.
- New shell words (`look` with a thing, `use`, `play`, `inv`, `whoami`, `exit`) are added
  to the opening's `HARMLESS` or `BLOCKED` lists and given `man` entries. Outside the
  arcade, `use` and `play` say there is nothing here to use or play.

### 7.3 Files

```
visit/arcade/
  floor.ts        the floor machine (pure)
  room.ts         the room: spots, things, verbs, its file tree (pure)
  lessons.ts      the six lessons as data (steps, hints, offered lines)
  cabinets.ts     the cabinets: names, colours, demos, tells; the game slot (section 12)
  hidden.ts       every subliminal: surface, hidden message, encoding (pure, checked)
  merch.ts        the merch on the shelves and in the claw
  boards.ts       résumé-backed boards, demos and prizes, chosen from content (pure)
  serve.ts        arcade.* commands
  messages.ts
  index.ts / ui.ts / world.ts
  arcade-realm.ts the realm (blocks, stands, lamps, sights)
  Screens.svelte  the cabinets' screens (attract loops, demos)
  *.test.ts
visit/city/realm/street.ts      the street's cells and stands (pure), replaces shore.ts
visit/story/script.ts   new beats and lines; roam removed
kit/audio/jukebox.ts    the jukebox's seven tracks (pure, like groove.ts), track 1
                             being the arcade's music
static/fonts/                the Noto Sans JP subset and its licence
scripts/subset-jp.mjs        builds the subset from the signs' characters
```

## 8. Sound

- **Arcade music:** the jukebox (section 5.2): seven original 80s synthwave and
  cyberpunk tracks, with chiptune touches from the cabinets (square leads, quick
  arpeggios). It is heard **inside** only; the street keeps the calm city music. All
  original and synthesised, each with its hidden part measured under what hides it.
- **Room sound:** synthesised cabinet bleeps and attract jingles, panned to where each
  cabinet stands, louder as you walk up to one. Rain on the glass by the door.
- **Things:** the coin drop, the claw's motor and grab, the booth's flash and shutter, the
  ticket printer, the bell, the jukebox's click and needle.
- **Each lesson** ends with a win jingle and the ticket.
- **The attendant** speaks with VESPER's chime, through a speaker's crackle.
- **The tells' audio** is listed in section 5. It is subtle, and each is measured in an
  `OfflineAudioContext` so that it sits under the music.
- **The turn** keeps what is built (falter, then eerie). The rising water gets its own
  swell.

## 9. Accessibility and screens

- **Touch:** every spot offers its lines as buttons (the offered verb for each thing in
  view), and QUORUM uses buttons.
- **Reduced motion:**
  - no claw drift, attract loops, rain or wave animation (the turn becomes a cross-fade)
  - no clock on QUORUM
- **Phones (390x780 and 375x667):** labels become the plain list, and a cabinet's screen
  shrinks to a strip under the visor while it plays. Every offered line must be reachable
  without scrolling the log.
- **Keyboard only:** everything by typing. Tab and Up arrow are themselves lessons.
- **Screen readers:** the attendant's lines, the `look` lines and the boards are DOM text,
  and the cabinets' screens have text equivalents.

## 10. Budgets

- **No long task over 50 ms while the visitor can type.** Heavy building (the street, the
  arcade) happens in the scenery worker or behind the scan's still capture (built).
- **Frame rate:** 60 fps on the dev machine in the arcade with every screen in view
  running.
- **Font:** the Japanese subset under 40 KB, loaded only by the game.
- **Tutorial length:** see section 4. Skip to the city in one line.

## 11. Done means

- **Unit tests:**
  - the floor machine (any order, skip one, skip all, hint ladder to the answer, tickets)
  - the room: every thing answers `look`; every verb on every thing answers in one line;
    nothing says "command not found"
  - each lesson judged by world state (two different correct ways for each)
  - the boards and demos drawn only from content
  - every sign's characters are in the font subset
  - no tell or thing names the Watcher, and no arcade text says plainly that you are
    watched
  - every subliminal in `hidden.ts` decodes to its message (the acrostic, the Morse in the
    hats, the FACE notes, the score board's initials)
  - `cd <section>` asks first during the tutorial, goes in on `y`, and goes straight in
    once the turn has begun
  - the jukebox: every track plays, `use jukebox` cycles, `use jukebox <n>` picks
  - beats map to the atmosphere
- **A journey test:** "Hack in" → street → every lesson → leave → turn → rescue → city, and
  the same with `skip` at each point.
- **Planted bugs** for every new rule (`pnpm test:mutations`), for example:
  - a ticket given twice
  - a lesson passed by typing the wrong command
  - a tell repeated
  - the arcade turning
  - the floor letting you leave mid-lesson without `skip`
  - a thing with no `look` line
  - a subliminal that no longer decodes (one track title renamed)
  - `cd <section>` going straight in during the tutorial
- **Captures at 1600x900 and 390x780:** the street, the door, every spot, a demo playing,
  the visor with tickets, leaving, three stages of the turn, the green platform.
- **Performance:** a long-task trace through the whole tutorial, within budget.
- **Docs:** `CLAUDE.md` gains the arcade section, and `docs/PLAN.md` is updated.

## 12. Later: playable cabinets

The owner wants every cabinet to become a playable minigame. **Not built in this spec**,
but the tutorial is built so that a game plugs in without touching the room:

- **The slot:** each cabinet in `cabinets.ts` has an optional `game`. Without one, `play`
  runs the demo (now). With one, `play` starts the game, and the cabinet's machine goes
  `idle → game → over` instead of `idle → demo → idle`.
- **A game is pure and typed into**, like everything else: it takes typed lines (or a few
  keys while it holds the prompt), steps with the one clock, and draws on the cabinet's
  canvas. Its states are a child machine of the cabinet; its sounds go out as events.
- **Leaving is always one key:** `Esc` or `quit` ends a game; it never holds the tutorial
  or the résumé hostage, and no lesson ever needs a game won.
- **Each game is original** and should still say something true about the owner, the way
  the demos do.
- **Each game is subliminal too** (section 5.2): its surface is a fun game, and under it
  the same hidden vocabulary, listed in `hidden.ts` and checked like the rest.
- When the owner is ready, each game gets its own short spec. Candidates from the cabinets
  already planned: PACKET RUN (route a packet through lag), QUORUM (agree three lights
  against a clock), RAINLINE (a racer on wet neon streets), DEEP STACK (a falling-blocks
  puzzle of its own design, once repaired).

## 13. Build stages

Each ends in captures, and ◆ stops for the owner's judgement.

| Stage | What                                                                                                                                                     | ◆                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| T1    | The street: its cells, stands and walking, the signs as labels with the Noto Sans JP subset, the calm look and its angry look                            | ◆                                                     |
| T2    | The arcade realm: the room, its spots and things, walking between spots, entering and leaving, its music                                                 | ◆                                                     |
| T3    | The room's verbs (`look`, `cat`, `use`, `take`, `play`, `inv`) and every thing's lines; looking offers commands                                          | ◆                                                     |
| T4    | The floor machine and the six lessons, playable end to end by typing and touch, tickets and the visor                                                    |                                                       |
| T5    | The cabinets' screens (attract loops and demos, CRT look), room sound, the jukebox's seven tracks                                                        | ◆                                                     |
| T6    | The tells, the subliminal layer (`hidden.ts`, the merch, the hidden parts of the tracks and demos), VESPER's reveal at the rescue                        | ◆                                                     |
| T7    | From leaving IRIS to the hub: the train in, the city coming alive, the chase, the fall, the leaked-memory safehouse, valgrind (16.3, steps T7a to T7g)   | ◆                                                     |
| T8    | Remove what T7 replaces (the water roam, the causeway, the old approach, the separate flood), update tests and docs, final journey and performance trace | built 2026-12-05, not committed, waiting on the owner |

## 14. Questions for the owner

Answered (2026-12-03):

- **Q1: the name.** **IRIS**, the world's own watching service, `ALWAYS OPEN` (section
  3.2).
- **Q2: the attendant.** VESPER, in disguise (section 3.3).
- **Q3: the attendant on the channel.** Follows from Q2: labelled `ATTENDANT`, in VESPER's
  colour and chime (section 3.3).
- **Q4: how playable the cabinets are.** Not yet: walk, look and interact as a text
  adventure; `play` runs a demo. Playable minigames later (section 12).
- **Q5: `cd <section>` during the tutorial.** Asks first (section 3.5).
- **Q6: the Japanese text.** A subset of Noto Sans JP (section 6.2).
- **Q10: the jukebox.** Changes tracks; all 80s synthwave and cyberpunk, each with a
  hidden message (section 5.2).
- **And:** everything is subliminal, the games and the merch too (section 5.2).

Answered (2026-12-04):

- **Q7: the arcade's music.** The mood holds it: `calm` has a child for the street and
  the arcade, and the jukebox's track is a state inside it (section 7.1).
- **Q8: the safehouse briefing.** Rewritten around evading the Watcher and its commands,
  with a short story of the crew (section 3.6).
- **Q9: the tickets.** Keep the trinket.

Nothing is open.

## 15. Not in this spec

- The cabinets' minigames (section 12 only reserves their place).
- The hub city itself (its chapters and puzzles); T7 ends where the hub's first chapter begins.
- The Blackout (plan item 4).
- Free walking with keys (still undecided in the plan).

## 16. T7: from the train in to the hub (owner, 2026-12-05)

Everything about T7 is here; it replaces the drafts of 2026-12-04 (the street sinking into a
separate sea, the green patch of road, the portal standing in the road, the safehouse below the
waterline, the cover-to-cover approach). Where 3.4 or 3.6 disagree, this wins.

### 16.1 The story, decided

1. **The train in.** Out of the dive you are in a carriage of a Japanese commuter train coming
   into the city: long bench seats, hanging straps, door screens showing the next station in
   Japanese and English, the door chime, the calm city going past the windows. It runs into a
   tunnel; out of the dark it pulls into an elevated station; the doors open, and you go down
   from the platform, through the ticket gates, onto the street. It is the same line as the
   rail over the street, and the train is used again later. (Replaces arriving on the road.)
2. **The street and IRIS**, as built (T1 to T6): the calm street stays closed; IRIS is the
   tutorial.
3. **Leaving IRIS** (T7a, built): the doors shut behind you, its signs gutter, the dome camera
   has turned to you and 見 is lit a little wrong; a few paces on, the music skips and 通行止
   dims toward red.
4. **The city comes alive behind you.** There is no separate sea: the city's own voxels come
   alive because the Watcher is looking, from IRIS (the eye's all along) outward, and turn into
   the evil world: the ground heaving and rolling like an ocean, buildings decaying, twisting,
   growing tentacles, coming apart into it. Nothing appears under or beside the city; it
   transforms into it. The red, moving world the hub stands in today is right as where it ends:
   the city you started in, devolved into a malicious program, dilapidated, alive and looking
   for you. Coming back to it later more changed than before is right too.
5. **The chase.** You run by typing `cd <target>`: at each point a few targets are offered (Tab
   completes them, a button each on touch), each its own path, every route ending at the cliff.
   The chase runs through more of the neighbourhood than the one street. The street falls away
   behind you as you run; one leg runs up the train as it comes off its rail and falls. Prizes
   won in IRIS open ways of their own.
6. **The cliff is behind the shutter.** The shut end's building (`GATE`: the steel shutter, the
   barrier, 通行止 / NO EXIT) gives way as you reach it: the street was a high ledge all along,
   with a sheer drop into the turning city. You go off it.
7. **The fall**: a cinematic with typed quick-time events (the Watcher's challenge shape that
   QUORUM's vote taught). A miss or a mistype does damage: the Watcher lands an attack made of
   the city's voxels, a thrown piece of it or a tentacle, and signal is lost. Then a green
   portal opens under you and catches you: the green warp.
8. **The safehouse is in leaked memory**: memory allocated and never freed, so the Watcher has
   no pointer to it and does not know you are there. The briefing (3.6) is told there.
9. **Valgrind.** The Watcher runs valgrind, finds the leak, and the safehouse collapses; you run
   through the evil world, now completely transformed and hostile, to the hub. (Replaces the
   approach over the water.)

**The rules still hold:** nothing locks content (`skip` and `skip tutorial` work everywhere,
`cd <section>` asks first in the tutorial and goes straight in after); no answer is ever
needed (a leg not typed in time still gets you on, at a cost); damage in the opening has a floor
and can never trace you; no clock under reduced motion; touch gets buttons. The Watcher is not
named before the safehouse. Its name is **the Watcher in the Rain** (owner, 2026-12-05;
`docs/PLAN.md`, the story's end).

### 16.2 The chase, draft

| Leg | Targets (each its own path)                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | The street: `cd rail` (under the elevated rail, the alley's mouth) · `cd awnings` (the left pavement) · `cd crossing` (down the road)      |
| 2   | The street: `cd stall` (over the noodle stall's counter) · `cd wires` (along the right-hand wall) · `cd vending` (past the drinks machine) |
| 3   | The covered shopping street (a shotengai), and under the tracks (the bars and stalls in the arches)                                        |
| 4   | Up to the station and along the line: the train comes off its rail, and you run up it as it falls                                          |
| 5   | Back down to the shut end: `cd barrier` · `cd machines` (between the vending machines), then `cd shutter`, and off the drop                |

- Each leg gives you time to read and type. Dawdle and the change catches you: an attack of the
  city's voxels lands, signal is lost, and you are thrown on to the next leg anyway.
- A wrong word lists where you can go from here.
- `skip` in the chase goes to the end of the fall (the portal); `skip tutorial` to the harbour.
- Legs 3 to 5 need new city: the shotengai, the arches, the station and its line, built in the
  street's voxel look (T1), only reached in the chase.

**Prizes as tools** (each an extra target, shown only if you carry it; every leg has a way
without one), draft:

| Prize      | On the chase                                                                              |
| ---------- | ----------------------------------------------------------------------------------------- |
| `keychain` | its neon ring hooks the wires overhead: you swing across a gap                            |
| `globe`    | thrown, the eye looks into the snow globe of the street instead of you: one attack misses |
| `stickers` | SMILE! over a camera's lens blinds it, and a shut way opens                               |
| `token`    | the station's ticket gates take one: through them, instead of over                        |
| `strip`    | your photo, held up to a scanner, lets you through as yourself                            |

### 16.3 Steps

Each ends in captures at both sizes and stops for the owner's judgement.

| Step | What                                                                                                                                                                                            | State                                                 |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| T7a  | Leaving IRIS: the doors, the signs, the street's tell, `stir`; `cd <section>` asks first in the tutorial; `skip` and `skip tutorial`                                                            | built, not committed, waiting on the owner            |
| T7b  | The train in: the carriage, the ride past the calm city, the tunnel, the elevated station, the platform, the stairs and ticket gates, down to the street                                        | built 2026-12-05, not committed, waiting on the owner |
| T7c  | The city coming alive from IRIS, transforming into the evil world (no separate sea), and the chase with `cd`, legs 1, 2 and 5, the shutter giving way                                           | built 2026-12-05, not committed, waiting on the owner |
| T7d  | More city for the chase: the shotengai, the arches under the tracks, the station and its line, and the falling train (legs 3 and 4); prizes as tools                                            | built 2026-12-05, not committed, waiting on the owner |
| T7e  | The fall: the cinematic, the typed quick-time events, voxel attacks and damage on a miss, the green portal under you and the green warp                                                         | built 2026-12-05, not committed, waiting on the owner |
| T7f  | The safehouse in leaked memory, and the briefing (3.6) told there                                                                                                                               | built 2026-12-05, not committed, waiting on the owner |
| T7g  | Valgrind: the safehouse collapses, and the run through the hostile world to the hub                                                                                                             | built 2026-12-05, not committed, waiting on the owner |
| T8   | Remove what these replace: the water roam, the causeway and the old approach (`shore.ts`, `approach.ts`'s stations), the separate flood; tests, docs, the final journey and a performance trace | built 2026-12-05, not committed, waiting on the owner |

**The superseded T7b** (built 2026-12-05, not committed: the sea down the street, the green
patch of road, the portal standing in the road, the lash, the green warp, VESPER's line) is
taken apart in T7c: kept are each building's fate (tentacles, twisting), the green portal (it
opens under you in T7e), the green warp and the safehouse coming undone for it, the sounds
(`flood`, `knit`, `portal`, `crack`), the `through` beat and the beat wiring; removed are the
flood into the sea, the still water and the green patch of road. VESPER's line at the portal
(Claude's, at the owner's request: "Can I help? Free play's over. The ground's going, but green
is ours, and I've opened you a door in it. Step through. Type follow.") is rewritten for the
fall in T7e.

### 16.3.1 T7b as built (2026-12-05)

- **The line** (`visit/street/station.ts`, `train.ts`): moved to the street's shut end, a storey
  up (`RAIL`), running in through the buildings either side in lined tunnels with lamps
  (`BORE`, `inBore`: nothing of the buildings is laid in the bore), and out past a stretch of
  calm city on a viaduct (`LINE`). The atlas keeps room for it (the street's clearing is wider).
- **The train**: two silver cars at a person's scale, a lit band, four doors a side that slide
  open at the platform, long blue benches, straps and poles, a screen over each door (`次は
アイリス前 · NEXT IRIS-MAE`, shown only while you ride). Its run is `TrainRun`: in on `ride`
  (`rideAt`: about 21 s, the first 3 behind the dive, braking into the station), standing with
  its doors open on `platform`, pulling out once you are down (`departAt`), then by the
  timetable.
- **The station, IRIS-MAE**: a platform bridging the street, a canopy with lights, its name over
  the street, a fence, three ticket gates, and stairs down the left-hand pavement to the shut
  end. You come out at the foot of the stairs, under the station, looking down the street to IRIS.
- **The beats**: `ride` (RIG: "Uplink holding. You came in on the last train..."), then
  `platform` (doors open, a chime; `cd street` walks you off, along the platform, through the
  gates and down the stairs), then `roam` as before. `skip` on either goes straight to the
  street; `skip tutorial` to the harbour. The camera rides in the carriage (`ridingAt`); the
  build on arrival starts from the feet, so the train comes up round you first.
- **Sound**: `rumble` (the ride, wheels over the joints, braking) and `chime` (an original
  two-note chime and the doors' hiss), measured offline only.
- **Open**: the Noto Sans JP subset must be made again for 次, は and 前 (the owner runs it).

### 16.3.2 T7c as built (2026-12-05)

- **The city comes alive** (`visit/street/alive.ts`, the `alive` WGSL chunk): at `seen` you are
  turned to IRIS and it wakes from there outward at 12 units a second: the ground inside the
  walls heaves and rolls, each building meets its fate (decays, a third of its cubes coming loose
  and falling over ten seconds; grows tentacles; twists), and it all turns red. The flood, the
  still water, the green patch of road and the portal in the road are gone.
- **The street falls away behind you** a stretch at a time, into the dark under it: the stretch
  before IRIS while you watch at `seen`, then each stretch as you leave it, never under you. The
  city's sea is not drawn under the street at all (`hole`), so nothing appears under it.
- **The chase**, legs 1, 2 and 5 of 16.2 (3 and 4 come with T7d): `cd awnings · crossing ·
wires`, then `cd stall · lanterns · vending`, then `cd machines · station · stairs`, each its
  own path at a run (32 units a second, about a second each; buttons on touch, Tab completes).
  A wrong word lists the ways. Wait 10 s and the city strikes: a tentacle of its voxels whips
  across your way, the head jolts, 12 signal is lost (never below 40), and after 0.9 s you are
  thrown on down the first way. No clock under reduced motion.
- **The cliff**: the shutter gives way (`crack`), its building falls and the city past it sinks
  into a chasm; the street was a ledge. VESPER: "Can I help? Free play's over, and there's
  nothing past that shutter but down. Trust me. cd shutter." (a draft of Claude's, for T7e to
  rewrite). `cd shutter` runs you off the edge into the warp to the safehouse; the fall itself
  and the portal under you are T7e.
- **Skipping**: `skip` during the turn or the chase goes off the edge; `skip` in the tutorial
  plays the turn quickly and then goes off the edge.
- **Signs** in a stretch that has fallen go with it; the shutter's go with its building.

### 16.3.3 T7d as built (2026-12-05)

- **Five legs** (`visit/street/chase.ts`), as 16.2 drew them, the routes changed to fit:
  1. down the street: `cd awnings · crossing · wires`;
  2. on down it: `cd stall · lanterns · club` (`swing` with the keychain: its ring hooks the
     wires over the stall);
  3. off it to the left, through the row's ground floors into the quarter behind it:
     `cd shotengai` (a covered passage into the covered shopping street) · `cd arches` (a back
     passage, the back lane, and along the bars in the arches) (`alley` with the stickers: a
     SMILE! over the camera on the alley's shutter);
  4. the train comes out of the tunnel over the arches, the arches give way under it, and its
     front car comes off its rail and down nose first, hanging from the second at the tunnel's
     mouth; its doors burst open. Its ways are offered once it is down: `cd train` (in at its
     nose, up its aisle on the slope, through to the second car and out at the platform) ·
     `cd gantry` (up a steel stair on the backs of the buildings and along the tunnel beside the
     train) (`door` with the photo strip: a scanner lets you in as yourself);
  5. from the platform: `cd stairs` (over the ticket gates and down) · `cd jump` (off the
     platform's edge onto the road) (`gates` with a token: through them). Then the cliff.
- **The snow globe** spares you one strike: thrown, the eye looks into it and the lash comes
  down a pace short, and no signal is lost.
- **The quarter** (`visit/street/quarter.ts`): three ways through the left-hand row's ground
  floors (lined, lamps overhead, a camera over the alley); the shotengai, shops either side
  under a pitched glass roof, lanterns and banners; the line on arches across the quarter, a
  bar in every other arch; the steel stair and gallery; the service door and its scanner; a
  wall of tall city on the far side, the line boring through it; the bands of city behind the
  row are cut round it. Its ground is paved (no sea is drawn under it).
- **The street falls away** in five stretches now: before IRIS as it wakes, then as you leave
  each leg, the station last (at the cliff), since you come back down through it.
- **The train is used again**: it is the wreck (`WRECK`, `wreckAt`, `TrainRun` `wrecking`),
  and the front car turns about its back end in the shader. Its ends are open now (a door a
  person goes through).
- **Signs**: the street's signs are drawn over the world, so they are taken down for leg 4,
  when you are behind the street.
- **Open:** the shotengai passes in under a second at a run and does not read in a still; the
  passages are tight at eye height; it rains under the shotengai's roof (the rain is the whole
  world's). The prize ways' lines are drafts.

### 16.3.4 T7e as built (2026-12-05)

- **The fall** (`visit/street/fall.ts`, beat `fall`): `cd shutter` runs you off the edge and
  down the chasm, the city sinking round you (`fallingAt`, about 16 s, the camera carried by
  it). Three quick-time events (`QUICK`): a slab of the street thrown at you (`dodge`), a
  tentacle out of the chasm wall (`kill -9 lash`), a block of the shutter's building from above
  (`roll`). Each is said as it comes, its word shown with a draining bar (and a button on
  touch), 4 s to type it. In time: you twist clear (the head dodges, the thing goes past).
  Late or wrong: it hits (the head jolts, 12 signal, never below 40). Harmless commands still
  pass; under reduced motion nothing runs against a clock and each is a dodge. The snow globe
  spares one hit here too. The attacks are the street's own cubes: the slab (`Hurl`) carried
  and turned by the shader (`hurl`), the lash carried anywhere in the world (`lashAt`).
- **The portal** (beat `through`; owner, 2026-12-05: "voxel outside, inside can be a shader"):
  under you a ring of green voxels flies together from all round and locks into place, shards
  turning round it; inside it, a disc drawn by the `rift` shader, arms of green winding down
  into a hot core, rings running in as if down a well; and its green light falls on everything
  near (`glow`, dynamic light in the town shader). You fall into it; then the door's warp, in
  our green, to the safehouse. It closes behind you.
- **Sound**: the dive's rush as you go over (`fall`), the evade on a dodge, the Watcher's scare
  on a hit, the portal's sound as it opens.
- **Open:** the words and lines are drafts (VESPER's: "Don't look down. Things are going to
  come at you. When I say a word, type it. Don't think." and "Green is ours. Through!"). The
  ring's green is pale under the bloom.

### 16.3.5 T7f as built (2026-12-05)

- **The leak** (`visit/later/safehouse.ts`, `HIDEOUT` now THE LEAK, "no pointer leads here"):
  an island of memory blocks with no walls, each block's header a thin line of our green, two
  ragged layers under it; round it, at a distance, the live heap, blocks lit blue as they are
  allocated and dark or red as they are freed, flickering, pointers strung between them and
  none to the island; stray bytes rising out of the dark. The crew's corner stays: crates, two
  racks, the table with the hub over it, and ORIN's jar with a drone in it.
- **The briefing** (3.6, as drafted, the words Claude's): `safe` (VESPER: leaked memory, the
  speakers were her, the Watcher in the Rain named), `crew` (ORIN: there were four), `signal`
  (`status`), `round` (`stop`), `drone` (`hide`; the head turns to the jar), `phrase` (type
  `no pointer leads here`), `ghost` (`man ghost`: read about it rather than switch it on),
  `rules` (the five lights, `leave`). A drill fumbled twice lets you on; practice cannot cost
  signal. Then the old approach over the water, until T7g.
- **Open:** the meter is not shown in `round` and the jar's drone is too small to see; the
  sweep and the drone diving are told, not shown.

### 16.3.6 T7g as built (2026-12-05)

- **Valgrind** (beat `valgrind`, after `leave` in the safehouse): the Watcher checks its own
  memory for leaks; valgrind's own output prints in the log (`definitely lost in loss record 1
of 1 ... by 0x1BADF00D: ??? (the leak, where you are standing)`), VESPER says it is freeing
  us, and the island comes apart round you (`SafehouseRealm.beat`, `freed`), the warp out
  finishing it.
- **The run** (beats `flee1` to `flee3`, replacing the cover-to-cover approach over the water):
  out in the world the city has become, all red and moving, you run the causeway station to
  station; on each leg something comes at you and a word must be typed in time, as in the
  fall: the sea standing up in a wave (`jump`), drones diving out of the rain (`hide`), the
  eye's light coming down the causeway (`duck`). A miss costs signal, never all of it; the
  first waits out the warp. Then the harbour, `arrived`, as before.
- The approach's cover, its sweep meter and `move` are gone from the story and the channel
  (its stations and cover cells in `visit/later/approach.ts` remain for T8 to clear).
- **Open:** the wave, the drones' dive and the beam are told in words; the drones and the eye
  are there, but nothing of the three is drawn coming at you yet.

### 16.3.7 T8 as built (2026-12-05)

- **The Watcher in the Rain** (owner: named so, more sinister, Lovecraftian; its voice in
  `kit/watcher/voice.ts`): it whispers when it catches you (a line over the phrase on the
  challenge, the same for the same phrase), vast and old and guarding what is "his", never
  saying who it is, so the ending's reveal stays open; the shell's lines as it acts (`SAYS`:
  "something vast turns over, out in the rain", "it saw you. it has seen you before",
  "TRACED. it has your name now. it keeps everything it sees"); the HUD's words (SOMETHING
  STIRS, IT SEES YOU); the challenge head; its name in full in the crew's tips, the manual,
  the crew's notes and the harbour's line.
- **Cleanup**: the approach's cover helpers that nothing drew went; its stations, the wrecks
  and the causeway stay, as the run's way and scenery. The water roam and the flood were gone
  already.
- **The final journey**, in the browser, uncut, from Hack in to the harbour: every beat played,
  the chase, the fall's words and the run's answered. **Performance** on this machine, frames
  a second read off the top bar every half second: about 60 throughout (lowest: 49 once on the
  run, 51 in the arcade, 54 on the ride; every part averaged 59.5 or more). Not measured on a
  weaker GPU (PLAN item 7).

### 16.3.8 T7h as built (2026-12-05)

- **The ride in** (owner: "the train is materialized too close, it's not epic"): it sets off far
  out across the country (`LINE.start` 1300) and comes in really fast (`RIDE.pace` 70), past
  coarse outskirts (`station.ts` `outskirts`, open ground between them) and then the calm city,
  into the tunnel at speed, braking inside it so that it comes out to stop at the platform
  (about 20 s in all). The street's site takes the line's corridor (`kit/atlas`), so the city's
  country stands clear of it. About 35,000 more cubes (408,000 in the street).
- **The tunnel's lamps**: inside it the carriage goes dark but for each lamp flashing by the
  windows, some of them stuttering like a dying tube (`tunnelLightAt`, `LAMPS`; the town
  shader's `tunnel` uniform, set by `StreetSet` only while riding).
- Open: the first seconds of the ride are still under the arrival's build, so the far country
  is seen only once the build has finished.

### 16.4 Open, for the owner

- The routes and their names (16.2, as built in 16.3.2), and what each prize does.
- The chase's pace: 10 s to choose a way, a run of about a second, 12 signal a strike.
- How long the train ride is, and whether the tower and its eye are seen from the train.
- VESPER's lines at the portal under you and in the leaked memory (drafts come with T7e, T7f).
