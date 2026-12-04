# Spec: the tutorial (the street and the arcade)

Status: **planned, not built** (2026-12-03). Replaces the roam on the water (`outside.ts`)
and the causeway (`shore.ts`) as the start of the opening. Plan item 1 in `docs/PLAN.md`.
Decisions still open are marked **[owner]** and collected at the end.

## 1. What it is for

The first minutes after the dive. In order of importance:

1. **Teach the game by playing it.** By the end the visitor can use `ls`, `cd`, `cat`,
   `take`, `hint` and `skip`, knows that Tab completes, and has answered one typed
   challenge safely.
2. **Show the résumé early.** Every board and prize is real content from
   `src/lib/content/`, so a recruiter who stops here has still read something true.
3. **Be a happy place worth losing.** A calm, bright, Tokyo-inspired street in Tron
   colours, with an arcade full of light and sound.
4. **Let something watch, subtly.** Small wrong details that a first-time visitor might
   miss and a second-time one will notice.
5. **End in the turn.** On the way out the eye wakes and the world becomes the angry one
   while you watch.

What must not happen:

- **Nothing is locked.** `skip` ends the tutorial anywhere, `skip <machine>` passes one
  station, the hint ladder always ends in the answer, and `ghost` works.
- **Nothing is copied.** Every cabinet is an original game: never a real title, character,
  look or sound.
- **Nothing is invented about the owner.** Words come from the content JSON only.

## 2. Where it sits in the visit

```
break-in → scan → dive → STREET → ARCADE (tutorial) → STREET again → stir → notice/turn → seen → rescue → safehouse → approach → city
          (built)        (new)    (new)               (new)          (built, re-staged)    (built, unchanged from here)
```

The mood of the visit (`app/atmosphere.ts`) through it:

| Beat                   | Atmosphere | Music                       | The world                    |
| ---------------------- | ---------- | --------------------------- | ---------------------------- |
| street                 | calm       | calm city                   | calm: still floor, cyan      |
| arcade                 | calm       | arcade (new, see section 8) | the arcade's inside: no turn |
| leave (back on street) | calm       | calm city                   | calm                         |
| stir                   | uneasy     | falter                      | calm, one wrong flicker      |
| notice                 | turning    | falter                      | the wave from the tower      |
| seen                   | angry      | eerie                       | angry: water, tentacles, red |

## 3. What the visitor does, step by step

### 3.1 Arrival on the street

- The dive's light clears and the world forms around you (`materialise`, built). You
  stand at the mouth of a narrow street at night.
- The street:
  - signs stacked down the buildings, paper lanterns and vending machines humming
  - overhead wires, an elevated train crossing the far end now and then, steam from a
    noodle stall
  - wet floor that reflects the light, all in cyan, blue and white
- At its end is the arcade, its sign flickering.
- RIG (your machine, already speaking in the break-in) says one line: where you are, and
  that the arcade is open. The offered line is `ls`.
- `ls` names what is in the street. Only `arcade` leads on; the rest can be read (`cat`)
  for flavour.
- Typing `cd arcade` (offered, Tab completes it) **walks** you down the street on its
  floor, as the causeway does now.
- Entering is a short jump into the arcade's inside, not the long door warp.

### 3.2 The arcade floor

- You arrive just inside the door: rows of cabinets, a claw machine, a photo booth and a
  prize counter. Light pours from the screens, with cabinet bleeps and attract music.
- **THE ATTENDANT** (a voice over the speakers: a new speaker on the crew channel, see
  [owner] Q3) greets you and explains how the floor works. Each machine teaches one thing.
- `ls` lists the machines, and the attendant tells you that `ls` was your first lesson.
- `cd <machine>` walks you to a machine, and the head turns to its screen.
- A token counter on the visor shows the tokens you have won, **0 / 5**. A token is
  earned by finishing a machine's lesson, and prizes cost tokens.
- The machines can be taken in any order. Each offers its next line at the prompt, as the
  break-in does, so touch players can tap through. When all are done, or on `skip`, the
  attendant points you back to the door.

### 3.3 The machines

Each machine is a small puzzle in the style of `features/hub/puzzle.ts`:

- **Steps** say what the world must look like, never which keys to type.
- **The last step is the goal.**
- **A hint ladder** ends in the exact line.

| #   | Machine (original)                                                | Teaches                                                                                      | Goal (world state)                                                | Résumé tie-in                                       | Subtle tell (section 5)                                        |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------- |
| 1   | **HIGH SCORE** wall by the door: a tall board of names and scores | `cat` a file; scrolling the log; `open`/`close` the log                                      | `scores.txt` has been read                                        | The scores are the owner's headline metrics         | Your new alias is #1, dated 11408 days ago (the `iris` uptime) |
| 2   | **PACKET RUN**: steer a packet through a lane of lag spikes       | `cd` to a machine; Tab completion; history (Up arrow)                                        | A run started with the line completed by Tab, or recalled with Up | Its levels are named for the owner's jobs           | The attract screen shows one frame of an eye, once             |
| 3   | **QUORUM**: three lights must agree before the round ends         | The **typed challenge** used later on walks: a short phrase against a slow clock, `skip` out | One challenge answered, or skipped                                | The phrase is a skill from the content              | The third light is already lit before you start                |
| 4   | **GRAB.EXE**: the claw machine                                    | `take`: winning a prize (how section rewards work later)                                     | A prize is held                                                   | The prizes are the five section rewards' trinkets   | With nobody playing, the claw drifts to follow you             |
| 5   | **PHOTO BOOTH**                                                   | `whoami` and `pwd`: who and where you are; looking (head turns offer commands)               | `whoami` run inside the booth                                     | The strip prints your alias and "role: guest"       | Its sample photo is of the spot where you are standing, empty  |
| 6   | **PRIZE COUNTER** (a station, not a lesson)                       | `ls -a` (hidden files hold crew notes); `hint`; `man`                                        | Optional: a token spent                                           | The counter's list is the five sections, with doors | The receipt is printed before you ask                          |

Notes:

- **Tokens:** machines 1 to 5 give one each. The counter takes them for a trinket that
  only decorates the visor. Nothing later needs a token, so skipping costs nothing (a
  joke substitute, as the Blackout does).
- **QUORUM is gentle:**
  - no clock under reduced motion
  - buttons on touch
  - the challenge can never fail you out
  - it shows what the later ambushes look like without their cost
- **Machine screens:** each cabinet shows a small, original, looping attract animation.
  It is drawn as a DOM or canvas texture on the screen, never voxel text. **[owner] Q4**
  decides how much of each game is playable (attract loop only, or a few seconds of
  real play driven by typed commands).

### 3.4 Leaving, and the turn

- Typing `cd ..`, `exit` or `cd street` (offered once the floor is done) jumps back out to
  the street. The arcade's door shuts behind you, and its sign gutters.
- **stir** (the old beat, re-staged). You are a few paces down the street when:
  - one sign goes red for a beat
  - the music skips
  - RIG says "Something moved at the top of the tower. Weather, probably."
- **notice**. The eye opens over the skyline and the turn begins from the tower
  (`atmosphere` turning, built):
  - the change front sweeps out across the city
  - tentacles grow out of the buildings, root first
  - the street's signs go red and glitch
  - the floor under the street becomes moving water, rising toward you as the front
    arrives
- **seen**. The front reaches you, and the eye locks on.
- **Our first hack:** just before the water reaches your feet, a green platform knits
  itself under you, cell by cell (VESPER's back door, `OURS` green). From here on
  everything you stand on is green.
- **rescue** and the rest of the opening run as built today.

### 3.5 Skipping

| Typed                         | Effect                                                                                   |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `skip` on the street or floor | Ends the tutorial. The turn plays shortened (about 3 s), then the rescue.                |
| `skip <machine>` at a machine | That machine is done, token given, and the attendant shrugs.                             |
| `skip` during the turn        | Straight to the rescue (as now).                                                         |
| `skip tutorial`               | Straight to the city's harbour, as today's "skip to the city".                           |
| `cd <section>` anywhere       | **[owner] Q5**: goes straight in (rule 4 says `cd` always works), or asks first to skip. |

## 4. Teaching order and pacing

- **Target length:**
  - three to five minutes for a curious visitor
  - under two minutes for one who follows only the offered lines
  - one keystroke to leave
- **The order on the floor is free.** The attendant suggests 1 → 2 → 3 → 4 → 5, and the
  offered line follows that order.
- **Each machine:** one sentence of instruction and one offered line. On success the
  machine celebrates with sound and light, and a token is given.
- **No walls of text.** Any line longer than two sentences is cut.
- **After 20 s idle** at a machine, its first hint appears (as in the hub's puzzles).

## 5. Something is watching (the tells)

Rules:

- **Never named.** The existing test that forbids naming the Watcher in the opening covers
  every new line, label and file.
- **At most one tell per machine,** fired once, never repeated in a visit.
- **Tells escalate** from easy to miss to hard to miss: the scores wall, then the attract
  frame, then the claw, then the photo, then the receipt, then the stir.
- **Each tell is an event** (`arcade.glimpsed { tell }`). The world, the sound and the
  log react to it. Nothing calls them directly.

The tells:

| Tell                   | Seen                                                                         | Heard                              |
| ---------------------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| Scores wall            | Your alias at #1, an impossible date                                         | None                               |
| Attract frame          | One frame of an eye on PACKET RUN's screen                                   | The music drops one beat           |
| Quorum                 | A light lit before you start                                                 | A low tick under the game's bleeps |
| Claw                   | The claw drifts toward you                                                   | Its motor hums while idle          |
| Photo booth            | The sample photo shows your spot, empty                                      | The shutter fires before you ask   |
| Receipt                | Printed before you asked                                                     | The printer chatters               |
| Street, on the way out | A dome camera on the arcade's front turned your way; the 見 sign out of step | None                               |

## 6. The world

### 6.1 The street (part of the city realm)

- **Where:** it replaces the water roam, west of the harbour (the `OUTSIDE` area). It is
  built from the same lattice as the city, so the turn reaches it like everything else.
- **Its floor is the sea's floor.** Calm, it is the still Tron grid. When the turn
  arrives it becomes the moving water. No separate street ground is drawn, which is what
  makes "the ground becomes water" literal.
- **What is built:**
  - two rows of narrow buildings, 6 to 12 storeys, with lit edges in the calm palette
  - lanterns, vending machines (with a glow and a hum), wires and a stall
  - an elevated rail line crossing the far end, with a train every 40 to 60 s
  - the arcade's front: a wide lit entrance and a big sign
- **The signs** are words, so they are DOM labels placed in the world, like
  `WorldLabels.svelte`, and never voxel text:
  - vertical Japanese and English mixed
  - a few flicker, and 見 flickers out of step
  - they need a font with the characters, see **[owner] Q6**
- **Calm** is the default look. **Angry** applies the built `angerAt`: buildings sprout
  tentacles (lattice `Tendril` cells grown into the street's structures), signs go red
  and glitch, and the lanterns go out one by one.
- **Walking** is on the floor only, like the causeway: you are carried along a path of
  stands (street mouth, the stall, the arcade door). The causeway's code
  (`walkTo`, steps, bob, footfalls) is kept and its stands are moved here.

### 6.2 The arcade (a realm of its own)

- **A new realm, `arcade`,** in the shape of `PlaceRealm`:
  - built from blocks, latticed like the places
  - a stand per machine, `focus` walks to it, `ping` lights machines up, `markers` labels
    them
  - first person, `EYE` height, short steps
- **It never turns.** The anger lives outside, and you see it only when you leave.
- **Light:** each cabinet is its own lamp, a carpet of patterned floor and a low ceiling
  of light strips. Its palette is the calm one with warm accents (each cabinet has its
  own colour).
- **Machine screens** are DOM or canvas elements fitted to each screen's corners in
  screen space, like the labels. Each draws its own original attract loop.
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
│           │   └── floor (new machine, features/arcade/floor.ts)
│           │       ├── door → roaming ⇄ at:<machine> → done
│           │       └── at:<machine>
│           │           └── lesson (puzzle machine: steps, hints)
│           ├── leave             (new beat: back on the street)
│           ├── stir → notice → seen → rescue → … (built)
│           └── tips (built)
└── atmosphere: hacking → diving → calm → uneasy → turning → angry (built)
```

- The `roam` beat and `outside.ts` (spots, `facingOutside`) are removed once this works.
  Their tests move to the new beats.
- `floor` holds tokens and which machines are done as plain data. Which machine you are at
  is a state (`at:<machine>`).
- A lesson reuses the hub's puzzle shape: a list of steps judged against the world's
  facts, a hint ladder, `skip`.
- **[owner] Q7** decides whether the atmosphere gets a child for the place (street or
  arcade), so that the arcade's music is a state of the mood rather than a scene of the
  sound.

### 7.2 Messages

New, declared in `features/arcade/messages.ts`:

| Message                                   | Kind    | From → to                                                                    |
| ----------------------------------------- | ------- | ---------------------------------------------------------------------------- |
| `arcade.exec { line }`                    | command | terminal → floor (the arcade's own handling of typed lines, like `hub.exec`) |
| `arcade.hint`, `arcade.skip { machine? }` | command | terminal → floor                                                             |
| `arcade.entered`, `arcade.left`           | event   | floor → story (advances the beats), world (jump in/out), sound               |
| `arcade.at { machine }`                   | event   | floor → world (walk to it, turn to its screen), sound (its attract music)    |
| `arcade.cleared { machine, token }`       | event   | floor → visor (token count), sound (win jingle), world (machine celebrates)  |
| `arcade.glimpsed { tell }`                | event   | floor → world (the tell's visual), sound (its sting), log (nothing said)     |
| `arcade.said { who, text }`               | event   | floor → crew channel (the attendant's lines)                                 |

- The street is walked with the city's own commands (`city.go` style). It gets
  `world.travel` for the jump in and out.
- New shell words (`whoami`, `exit`, any machine verbs) are added to the opening's
  `HARMLESS` or `BLOCKED` lists and given `man` entries.

### 7.3 Files

```
features/arcade/
  floor.ts        the floor machine (pure)
  lessons.ts      the six lessons as data (steps, hints, offered lines)
  machines.ts     the machines: names, stands, colours, tells
  boards.ts       résumé-backed boards and prizes, chosen from content (pure)
  serve.ts        arcade.* commands
  messages.ts
  index.ts / ui.ts / world.ts
  arcade-realm.ts the realm (blocks, stands, lamps, screens)
  Screens.svelte  the cabinets' attract loops
  *.test.ts
features/city/street.ts   the street's cells and stands (pure), replaces shore.ts
features/opening/script.ts  new beats and lines; roam removed
features/audio/arcade.ts    the arcade's music (pure, like groove.ts)
```

## 8. Sound

- **Arcade music:** its own pattern, bright and chiptune-flavoured over the calm city's
  chords: square leads, quick arpeggios, a light beat. It is heard **inside** only. The
  street keeps the calm city music. Both are original and synthesised.
- **Room sound:** synthesised cabinet bleeps and attract loops, panned to where each
  machine stands, louder as you walk up to one.
- **Each machine** has a start sound, a win jingle and a token clink.
- **The attendant** has a speaker chime, like `comm`.
- **The tells' audio** is listed in section 5. It is subtle, and each is measured in an
  `OfflineAudioContext` so that it sits under the music.
- **The turn** keeps what is built (falter, then eerie). The rising water gets its own
  swell.

## 9. Accessibility and screens

- **Touch:** every station offers its line as a button, and QUORUM uses buttons.
- **Reduced motion:**
  - no claw drift, attract loops or wave animation (the turn becomes a cross-fade)
  - no clock on QUORUM
- **Phones (390x780 and 375x667):** labels become the plain list, and the machine screens
  shrink to a strip under the visor. Every offered line must be reachable without
  scrolling the log.
- **Keyboard only:** everything by typing. Tab and Up arrow are themselves lessons.
- **Screen readers:** the attendant's lines and the boards are DOM text, and the
  cabinets' screens have text equivalents.

## 10. Budgets

- **No long task over 50 ms while the visitor can type.** Heavy building (the street, the
  arcade) happens in the scenery worker or behind the scan's still capture (built).
- **Frame rate:** 60 fps on the dev machine in the arcade with every screen running.
- **Tutorial length:** see section 4. Skip to the city in one line.

## 11. Done means

- **Unit tests:**
  - the floor machine (any order, skip one, skip all, hint ladder to the answer, tokens)
  - each lesson judged by world state (two different correct ways for each)
  - the boards drawn only from content
  - no tell names the Watcher
  - beats map to the atmosphere
- **A journey test:** "Hack in" → street → all six stations → leave → turn → rescue →
  city, and the same with `skip` at each point.
- **Planted bugs** for every new rule (`pnpm test:mutations`), for example:
  - a token given twice
  - a lesson passed by typing the wrong command
  - a tell repeated
  - the arcade turning
  - the floor letting you leave mid-lesson without `skip`
- **Captures at 1600x900 and 390x780:** the street, the door, each machine, the token
  visor, leaving, three stages of the turn, the green platform.
- **Performance:** a long-task trace through the whole tutorial, within budget.
- **Docs:** `CLAUDE.md` gains the arcade section, and `docs/PLAN.md` is updated.

## 12. Build stages

Each ends in captures, and ◆ stops for the owner's judgement.

| Stage | What                                                                                                                                 | ◆   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------ | --- |
| T1    | The street: its cells, stands and walking, the signs as labels, the calm look and its angry look                                     | ◆   |
| T2    | The arcade realm: the room, the cabinets as objects, entering and leaving, its music                                                 | ◆   |
| T3    | The floor machine and the six lessons, playable end to end by typing and touch, tokens and the visor                                 |     |
| T4    | The cabinets' screens (attract loops) and room sound                                                                                 | ◆   |
| T5    | The tells                                                                                                                            |     |
| T6    | Leaving and the turn re-staged on the street, the water rising, the first green platform, hand-off to the rescue                     | ◆   |
| T7    | Remove the water roam and the causeway (`outside.ts`, `shore.ts` stands), update tests and docs, final journey and performance trace | ◆   |

## 13. Questions for the owner

1. **Q1: the arcade's name.** For the sign and the log. Suggestions: NEON ORBIT, 光 ARCADE
   (Hikari, "light"), GRIDLOCK.
2. **Q2: the attendant.** A friendly voice that later turns out to be the crew's (VESPER
   in disguise), or just the arcade's own system?
3. **Q3: the attendant on the crew channel.** Its own speaker style (a new colour), or
   lines in the log only?
4. **Q4: how playable the cabinets are.** Attract loops only (cheaper, clearer), or a few
   seconds of real play driven by typed commands (more fun, more to build)?
5. **Q5: `cd <section>` during the tutorial.** Go straight in (as rule 4 says), or ask
   "leave the tutorial? [y/N]" first?
6. **Q6: the Japanese text.** The signs need a font that has the characters. Options:
   - a subsetted Noto Sans JP (SIL Open Font Licence, recorded in the repo), about
     20–40 KB for the few characters used
   - characters drawn as SVG paths, with no font at all
7. **Q7: the arcade's music.** A state of the visit's mood (the atmosphere gets a child
   for street or arcade), or just a scene of the sound picked when `arcade.entered` is
   heard?
8. **Q8: the safehouse briefing.** It later teaches `ls`, `status` and leaving. Should it
   be shortened now that the arcade teaches the basics?
9. **Q9: the token trinket.** Keep it, or have no prize counter and let a token just light
   the visor?

## 14. Not in this spec

- The rescue, the safehouse and the approach (built; only their entry point moves).
- The Blackout (plan item 4).
- Free walking with keys (still undecided in the plan).
