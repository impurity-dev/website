# The opening

[State machines](README.md) · `visit/breakin/intrusion.ts`, `visit/story/`, `visit/arcade/room/floor.ts`,
`kit/explore/explorer.ts`, `kit/puzzle/puzzle.ts`

## intrusion (the break-in)

A stage per thing to type. `skip` goes straight to `biometric` from any stage.

```mermaid
stateDiagram-v2
  [*] --> cold
  cold --> link : boot
  link --> recon : line works
  recon --> loot : line works
  loot --> login : line works
  login --> password : line works
  password --> uplink : line works
  uplink --> biometric : line works
  cold --> biometric : skip
  link --> biometric : skip
  recon --> biometric : skip
  loot --> biometric : skip
  login --> biometric : skip
  password --> biometric : skip
  biometric --> [*] : the identity scan takes over
```

## story: the beats, in order

The machine is called `story`; it is the child of the `opening` stage. Each beat moves on by its
own clock, by the word it asks for, or by the place inside it.

```mermaid
stateDiagram-v2
  direction TB
  state "1. The tutorial" as tutorial {
    [*] --> ride
    ride --> platform : arrived
    platform --> roam : cd street
    roam --> arcade : cd arcade
    arcade --> leave : exit
  }
  state "2. The turn" as turning {
    stir --> notice : time
    notice --> seen : time
    seen --> turned : time
  }
  state "3. The chase" as chasing {
    chase1 --> chase2 : a way run
    chase2 --> chase3 : a way run
    chase3 --> chase6 : a way run
    chase6 --> chase7 : a way run
  }
  state "4. Off the edge" as edge {
    cliff --> fall : cd shutter
    fall --> through : time
  }
  state "5. The safehouse" as safehouse {
    safe --> crew : next
    crew --> signal : next
    signal --> round : status
    round --> drone : stop
    drone --> phrase : hide
    phrase --> ghost : the phrase
    ghost --> rules : man ghost
    rules --> valgrind : leave
  }
  state "6. The run" as running {
    flee1 --> flee2 : time
    flee2 --> flee3 : time
    flee3 --> arrived : time
  }
  leave --> stare : time
  stare --> stir : time
  turned --> chase1 : time
  chase7 --> cliff : a way run
  through --> safe : time
  valgrind --> flee1 : time
  arrived --> over : next or time
  over --> [*]
```

Waiting beats time out, so a beat asking for a word also moves on without it where it has a
clock. A safehouse drill (`signal` to `ghost`) fumbled twice lets you on.

## The chase, node by node (plan 05, `visit/story/script/nodes.ts`)

Every step has an ID (`NODES`; `Story.node()` says the one now). A leg of the chase is a run, then its
intersection: the only place a way is chosen (`cd <way>`). The safehouse (`visit/later/`) follows `PORTAL`.

```mermaid
flowchart TD
  EXIT --> STARE --> STIR --> NOTICE --> SEEN --> TURNED --> RUN1["RUN-1"]
  RUN1 --> X1["X1-CROSSING"] --> RUN2["RUN-2"] --> X2["X2-STALL"] --> RUN3["RUN-3"] --> X3["X3-SPLIT"] --> RUN4["RUN-4"]
  RUN4 --> X4["X4-CLIMB"] --> RUN5["RUN-5"] --> X5["X5-GAP"] --> RUN6["RUN-6"] --> X6["X6-TRAIN"] --> RUN7["RUN-7"] --> X7["X7-STAIRS"]
  X7 --> SHUTTER["SHUTTER-DOWN"] --> FD["FALL-DOWN"] --> FH["FALL-HOP"] --> FM["FALL-MAW"] --> PORTAL
```

### A run, and a thing hurled (`visit/story/chase/dodge.ts`)

One `DodgeMachine` per hurl (`hurlsOf(way)`, seeded, `visit/street/ways/hurl.ts`), on the wall's clock; the world slows
(`HURL.pace`) while one is on. None under reduced motion.

```mermaid
stateDiagram-v2
  [*] --> waiting : RUN-HURL
  waiting --> telling : its moment (RUN-TELL, 1.5 s)
  telling --> open : told (RUN-DODGE, 1.5 to 2.5 s)
  telling --> cleared : the word
  open --> cleared : the word, RUN-CLEAN (a parkour move)
  telling --> hit : a wrong dodge word
  open --> hit : wrong, or late, RUN-HIT
  telling --> shot : kill
  open --> shot : kill (dissolved)
  waiting --> gone : cd, ran on
  telling --> gone : cd, ran on
  open --> gone : cd, ran on
```

- Words `jump`, `duck`, `slide` (`DODGES`): never a way, never a shell verb (tested). The old `jump` lure is `fence`.
- `opening.hurled` carries each move on; it is a `hurled` visor threat and a `hit` raises the visor's `hit`.

### The mouth that pursues (`MOUTH-*`, `visit/story/chase/chase-mouth.ts`, plan 06)

One `MouthMachine` (a `Pursuit`) in the story, a state per node, a layer under every node from `SEEN` to the fall.
It owns `gap`, how far behind you the mouth is; the world draws it from `opening.pursued` and never moves it.

```mermaid
stateDiagram-v2
  [*] --> shut
  shut --> opening : SEEN
  opening --> gnashing : jaws apart (2.6 s)
  gnashing --> gaining : a hit
  gaining --> gnashing : a kill or a clean dodge
  gnashing --> lookback : the turn into the alley (RUN-3 begins)
  gaining --> lookback : the turn into the alley
  lookback --> hidden : it has eaten past you down the street (4.5 s)
  gnashing --> hidden : RUN-4 (the climb), if jumped to
  hidden --> returning : RUN-5 (the roofs)
  returning --> gnashing : the first bite (2.5 s)
  gnashing --> gone : SHUTTER-DOWN, the fall
```

- A run closes the gap (`GAP.closing` a second; `GAP.rush` times that while gaining); a hit takes `GAP.hit`, a kill `GAP.kill`, a clean dodge
  `GAP.clean` (`opening.acted` deeds `hit`, `zap`, `dodge`). Bounded by `GAP.near` and `GAP.far`: it never catches you, a missed word never ends the visit.
- Drawn over the street in `seen`, `turned`, `chase1`, `chase2` and, for its look back, `chase3` (`SEEN_IN`); the later legs keep their own `MOUTHS`. `hidden` and
  `returning` stand on legs 3 to 5 until plan 07 names the second roof.
- **The turn (owner, 2026-12-26):** it chases the whole of the main street, then at the turn into the alley (`chase3`) the head looks back and the
  mouth is seen eating past you along the road (`Pursuer`, `PASS`, `passAt`: from where it was down to the junction's far side, blasting and
  dissolving what it passes), then it is out of sight, and returns on the roofs.
- No clocks under reduced motion: no closing, no look back (at the turn it is simply out of sight), and the mouth stays still over the arcade's doors.

## story: skipping

Every beat may also go to `over` (`skip tutorial`). A bare `skip` goes here:

```mermaid
stateDiagram-v2
  direction LR
  ride --> roam : skip
  platform --> roam : skip
  roam --> stir : skip, the turn hurried
  arcade --> stir : skip, the turn hurried
  leave --> stir : skip, the turn hurried
  stare --> stir : skip, the turn hurried
  stir --> through : skip
  notice --> through : skip
  seen --> through : skip, or hurried and time
  turned --> through : skip
  chase1 --> through : skip
  chase2 --> through : skip
  chase3 --> through : skip
  chase6 --> through : skip
  chase7 --> through : skip
  cliff --> through : skip
  fall --> through : skip
  through --> over : skip
```

From `through` on, a bare `skip` ends the opening. (The machine also allows `ride` and
`platform` to go to `stir`; a bare `skip` there goes to `roam`.)

## crew (tips after the opening)

```mermaid
stateDiagram-v2
  [*] --> quiet
  quiet --> showing : notify, a tip not yet told
  showing --> showing : notify, another tip
  showing --> quiet : time up or dismiss
```

## Places explored: the street and the arcade room

`Explorer` builds a state per spot; a `walk` moves from any spot to any other. Which words walk
where is data in the place (`visit/street/folk/roam.ts`, `visit/arcade/room/place.ts`).

```mermaid
stateDiagram-v2
  direction LR
  [*] --> mouth
  mouth --> stall : walk
  stall --> mouth : walk
  mouth --> door : walk
  door --> mouth : walk
  stall --> door : walk
  door --> stall : walk
  mouth --> cafe : walk
  cafe --> mouth : walk
  stall --> cafe : walk
  cafe --> stall : walk
  cafe --> door : walk
  door --> cafe : walk
  stall --> alley : walk
  alley --> backalley : walk
  backalley --> door : walk
```

`alley`, `backalley` and the first walk's two long alleys (`lane1` on the right, `lane2` on the left; owner, 2026-12-22) walk to and from every other spot, like the rest. The walk machine below is mounted in the state map under `roam` (`roam:walk:*`, a stand-in in `app/admin/admin-parts.ts`).

**Available commands are state** (owner, 2026-12-14): while a place is explored (`roam`'s street,
`arcade`) its explorer machine says which words it answers to (`Explorer.words()`: `help pwd ls cd go
cat look`, its own verbs and its way out), the story publishes them as `StorySnapshot.words`, and the
terminal offers (hint, Tab) only those, plus the ones that never lock (`ALWAYS`: `help skip ghost
blackout resume man`). In every other beat `words` is `undefined` (nothing narrowed) and `suggest`
is cleared on arrival, so leaving the arcade leaves no `cd stall` behind.

The arcade room's spots, starting at `door`: `door`, `wall`, `change`, `row`, `claw`, `booth`,
`counter`, `back`, `gokarts`, each reachable from every other.

## The kart track (`visit/arcade/cabinets/track.ts`)

Five karts, one leader; a lap commits only when 3 karts on the leader's side cross the line. Time
arrives as `tick`.

```mermaid
stateDiagram-v2
  [*] --> steady
  steady --> electing : kill leader
  steady --> partitioned : partition
  electing --> steady : quorum elects a leader
  electing --> electing : kill
  electing --> partitioned : partition
  partitioned --> healing : heal
  healing --> steady : healed
  healing --> partitioned : partition
```

## Those on foot in the street (`visit/street/folk/crowd.ts`)

One machine each, moved by the simulation. The dog by the stall starts `pausing` and stays.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> strolling
  strolling --> pausing : stop to look
  pausing --> strolling
  strolling --> entering : at an alley it visits
  entering --> lingering
  lingering --> leaving
  leaving --> strolling
```

## The first walk and the looks (`visit/street/folk/walk.ts`, `looks.ts`)

`Walk` (a `WalkMachine` of `WalkNodeState`s) is moved by the walker passing a stand (`player.passed`),
by time (`tick`) and by any typed word (`typed`); the beat leaving `roam` ends it for good (`leave`).
It plays once. `HOLDING` states stand the walker still (`Player.halt`, `resume`).

```mermaid
stateDiagram-v2
  direction LR
  [*] --> start
  start --> shops : passed stall or cafe, bound down the road
  start --> firstStop : passed lane1
  shops --> firstStop : passed lane1
  firstStop --> firstKnock : time (held, head not turned: a rat runs to a bin)
  firstKnock --> firstFlicker : time (the bin is down, a clatter; the head turns to the noise)
  firstFlicker --> firstEyes : time (the lamp flickers out)
  firstEyes --> firstAway : time (in the dark he looked round, then the visor zoomed)
  firstAway --> firstBack : time (drawn off: a clatter, the head to the espresso bar)
  firstBack --> firstRelease : time (the head is back: the lamp on, he is smoking)
  firstStop --> firstRelease : a word typed
  firstKnock --> firstRelease : a word typed
  firstFlicker --> firstRelease : a word typed
  firstEyes --> firstRelease : a word typed
  firstAway --> firstRelease : a word typed
  firstBack --> firstRelease : a word typed
  firstRelease --> secondStop : passed lane2
  start --> secondStop : passed lane2
  shops --> secondStop : passed lane2
  secondStop --> secondDown : time (the head on the sign over the mouth that points into it; the light flickers off)
  secondDown --> secondFlash : time (then down the alley, dark, nobody there)
  secondFlash --> secondJump : time (under the farthest post, then the next)
  secondJump --> secondDecoy : time (under the next, then the nearest, torn)
  secondDecoy --> secondLookback : his line's time, or a word
  secondLookback --> secondGone : time
  secondStop --> secondGone : a word typed
  secondDown --> secondGone : a word typed
  secondFlash --> secondGone : a word typed
  secondJump --> secondGone : a word typed
  secondLookback --> secondGone : a word typed
  secondGone --> done : time
  start --> done : leave
  shops --> done : leave
  firstRelease --> done : leave
```

(`leave`, from any other state too, goes to `done`.) The looks are a layer under it (`Looks`, a
`LookBackMachine` of `LookState`s), seeded, one person of those by the arcade at a time, only in `roam`
once the walk is under way and never at one of its stops (any look in hand ends where it is):

```mermaid
stateDiagram-v2
  [*] --> normal
  normal --> turning : the gap passes, someone by the arcade is in view
  turning --> staring : the head is round
  staring --> glitching : the stare's time
  glitching --> normal : torn, then as they were
  glitching --> noticed : the first time, nothing being typed
  noticed --> normal : his line's time
  turning --> normal : the walk holds you
  staring --> normal : the walk holds you
  glitching --> normal : the walk holds you
```

## lessons (the arcade)

The lesson on offer is the first not yet done; done out of turn, a lesson still counts. So any
state may move to any other; this is the order offered.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> look
  look --> scores : check
  scores --> aisle : check
  aisle --> quorum : check
  quorum --> prize : check
  prize --> booth : check
  booth --> done : check
```

## puzzle (the lessons and the city's chapters)

A state per step, then `solved`. Each `check` looks at the world and moves to the first step not
done, forward or back. The last step is the goal: reaching it solves the puzzle however the
earlier ones went. `solved` is for good.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> step1
  step1 --> step2 : check, 1 done
  step2 --> step1 : check, 1 undone
  step1 --> solved : check, goal done, or solve
  step2 --> solved : check, goal done, or solve
```

## crowd: each person on the street

```mermaid
stateDiagram-v2
  strolling --> pausing
  pausing --> strolling
  strolling --> entering
  entering --> lingering
  lingering --> leaving
  leaving --> strolling
  strolling --> staring : you come out of FOUR NINES
  pausing --> staring
  entering --> staring
  lingering --> staring
  leaving --> staring
  staring --> strolling : the opening no longer watching
```

## husk: each turned person, as a process (`visit/street/town/processes.ts`)

One machine each, from the turn to the edge. The pack's later ones start `dead`.

```mermaid
stateDiagram-v2
  direction LR
  dead --> spawning : time, a new PID
  spawning --> running : time
  running --> dying : kill
  dying --> dead : time
```

## cinema: a move of the chase as beats (`player/cinema/`)

One machine per move; `play(seconds)` enters the first beat, time carries it through the rest and back to `idle` (any beat may be cut off to `idle`). Beats: `docs/features/cinema.md`.

```mermaid
stateDiagram-v2
  direction LR
  state "slide" as slide {
    [*] --> plant : play
    plant --> drop --> skid --> rise --> settle --> [*]
  }
  state "vault (jump)" as vault {
    [*] --> crouch : play
    crouch --> launch --> apex --> land --> settle2 --> [*]
  }
  state "duck" as duck {
    [*] --> flinch : play
    flinch --> fold --> pass --> rise2 --> settle3 --> [*]
  }
  state "aim (the shot)" as aim {
    [*] --> brace : play
    brace --> hold --> kick --> stay --> recoil --> settle4 --> [*]
  }
  state "look (the look back)" as look {
    [*] --> flinch2 : play
    flinch2 --> stare --> wrench --> settle5 --> [*]
  }
```
