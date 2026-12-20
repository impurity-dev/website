# The view and the terminal

[State machines](README.md) · `app/host/host.ts`, `player/camera/camera-machine.ts`, `player/feet/character-controller.ts`,
`app/host/host-lifecycle.ts`, `kit/identity/phases.ts`, `kit/shell/ui/log-view.ts`, `player/wrist/deck.ts`,
`player/body/presence.ts`, `player/body/acts.ts`, `player/body/legs.ts`

## camera

`resting` holds the `stance`.

```mermaid
stateDiagram-v2
  [*] --> resting
  resting --> jumping : a trip sets off
  resting --> cinematic : the intro plays
  jumping --> resting : landed
  jumping --> cinematic : the intro plays
  cinematic --> resting : over
```

## stance (the feet in the opening)

```mermaid
stateDiagram-v2
  [*] --> home
  home --> standing : stand somewhere
  standing --> returning : stand nowhere
  returning --> standing : stand somewhere
  returning --> home : walked into the harbour, or nowhere to walk
```

## viewport (the 3D world's life)

```mermaid
stateDiagram-v2
  [*] --> loading
  loading --> ready : loaded
  loading --> failed : failed
  loading --> disposed : dispose
  ready --> disposed : dispose
  failed --> disposed : dispose
  disposed --> [*]
```

## scan-phase (the scan's overlay)

```mermaid
stateDiagram-v2
  [*] --> acquire
  acquire --> analyze : next
  analyze --> alias : next
  alias --> granted : next
```

## log (how much of the terminal shows)

```mermaid
stateDiagram-v2
  [*] --> folded
  folded --> peeking : short answer or error
  folded --> open : long answer, toggle, or open
  folded --> peeking : back from aside
  folded --> open : back from aside
  peeking --> peeking : another short answer
  peeking --> open : long answer, toggle, or open
  peeking --> folded : expire, acted, fold, close, or aside
  open --> folded : toggle, fold, close, aside, or acted if not the visitor's choice
```

A visitor's own `open` or fold wins and holds.

## wrist (the deck on your arm, `player/wrist/deck.ts`)

`lookat` brings it up, `lookaway` or Esc lets it down; a trip or an intercept lets it down too.

```mermaid
stateDiagram-v2
  [*] --> lowered
  lowered --> talk : look
  lowered --> menu : look menu
  talk --> menu : look menu
  menu --> talk : look
  talk --> lowered : away
  menu --> lowered : away
```

## arms (your arms coming into view, `player/body/presence.ts`)

Shown or hidden every frame by `ViewModel`; `done` when a stage's time is up (at once with less
motion). A new visit (`reset`) starts again from `unseen`.

```mermaid
stateDiagram-v2
  [*] --> unseen
  unseen --> forming : show (whole build)
  hidden --> forming : show (quick build)
  forming --> booting : done
  booting --> on : done
  forming --> hidden : hide
  booting --> hidden : hide
  on --> hidden : hide
```

## arm acts (what your arms do, `player/body/acts.ts`)

Any act may cut off another (or itself, starting over); each runs its `ARM_LASTS` and is over.
`clear` stops it at once.

```mermaid
stateDiagram-v2
  [*] --> still
  still --> fire : act fire (a kill)
  still --> spray : act spray (a pkill)
  still --> strike : act strike
  still --> guard : act guard (a dodge)
  still --> reel : act reel (a hit)
  still --> reach : act reach (a take)
  still --> work : act work (a machine)
  fire --> still : its time
  spray --> still : its time
  strike --> still : its time
  guard --> still : its time
  reel --> still : its time
  reach --> still : its time
  work --> still : its time
```

The moving acts (`vault`, `leap`, `drop`, `slide`, `climb`) are acted the same way, started by
`ViewModel` when the legs begin a move, never over an act of something typed.

## leg moves (what your legs do, `player/body/legs.ts`)

A move may be given its own time (played to fit). One asked for before the one under way is
`LEG_HOLD` in waits (the latest wins); `fall` never waits. `clear` (hidden between places) stops it and forgets what waited. Each move is told
once as it begins (`began`).

```mermaid
stateDiagram-v2
  [*] --> still
  still --> move : move (vault, leap, drop, slide, climb, swing)
  still --> fall : move fall (off the edge)
  move --> move : tick, once LEG_HOLD in, a waiting move
  move --> fall : move fall
  move --> still : its time, or clear
  fall --> still : clear
```

## call (one incoming call, `visit/story/script/transmission.ts`)

Each line is its own call, kept in a `CallStack` (up to three at once, newest at the bottom; a
fourth sends the oldest away). Time arrives as `tick`. `end` (dismissed, cleared, or pushed out)
sends a call to `leaving` from anywhere; `skip` shows the rest of the line, then sends it away.
Once `gone` it is taken out and the calls below slide up.

```mermaid
stateDiagram-v2
  [*] --> incoming
  incoming --> talking : buzzed (0.55 s)
  talking --> lingering : typed
  lingering --> leaving : timer out
  incoming --> leaving : end
  talking --> leaving : end
  lingering --> leaving : end, skip
  leaving --> gone : swiped away (0.35 s)
```

## expression (a face's emotion, `kit/face/expression.ts`)

Nine emotions, each reachable from any other by `feel`: `calm`, `curious`, `uneasy`, `alarmed`,
`afraid`, `angry`, `determined`, `relieved`, `glitch`. Blink, glance and mouth are not states: they
are `FaceActor`, seeded, stepped by time.

## posture (the head, `player/head/gesture.ts`)

The visual state of the head. Every state may be left for a gesture (`act`) or let go (`clear`);
time arrives as `tick`; a crouch is held until `release`. What cues a gesture is an event of the
world (`player/head/cues.ts`: `ls` and the searches sweep, a take leans in, a solved puzzle lifts
the chin).

```mermaid
stateDiagram-v2
  [*] --> still
  still --> gesture : act
  gesture --> gesture : act (interrupted)
  gesture --> still : tick, once it has lasted
  still --> crouch : act crouch
  crouch --> rising : release
  rising --> still : tick, once it is up
  gesture --> still : clear
```

`gesture` stands for `take`, `sweep`, `work`, `solved`, `dodge` and `jolt`.
