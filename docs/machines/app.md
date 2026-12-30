# The app and its mood

[State machines](README.md) · `app/game/game.ts`, `core/machine/loadable.ts`, `app/game/loading.ts`, `app/audio/atmosphere.ts`, `kit/identity/verify.ts`

## app

```mermaid
stateDiagram-v2
  [*] --> chooser
  chooser --> boot : choose
  boot --> loadingScan : booted
  loadingScan --> scan : loads in, or patience
  loadingScan --> chooser : reset
  boot --> chooser : reset
  scan --> world : granted
  scan --> chooser : reset
  world --> chooser : reset
```

Entering `boot` starts a new visit: everything is reset. `world` holds `stages`. `loadingScan` waits on the viewport code, the street's cubes, the city's scenery and stone, but hands on only the code; the world asks the app bus for the rest (`load.*`, `docs/features/messaging.md`).

## load (a loadable)

Each thing waited on is a `LoadableMachine` (`load-<id>`), mounted under the loading state that waits on it.

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running : begin
  running --> ready : done
  running --> failed : fail
```

Nothing is fetched until the page calls `game.load()`; `patience` is an event (the page sends it 600 ms after the chooser shows).

## stages

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> opening : ready, opening not done
  waiting --> explore : ready, opening done
  waiting --> blackout : blackout
  waiting --> cinematic : cinematic
  opening --> explore : storyOver
  explore --> opening : ready, opening never started
  explore --> blackout : blackout
  explore --> cinematic : cinematic
  blackout --> explore : fightOver
  blackout --> cinematic : cinematic
  cinematic --> explore : cinematicEnd or depart
  cinematic --> blackout : blackout
```

`StageMachine` (`app/stage/stage-machine.ts`). Only the game starts or stops a stage; others ask with a
`stage.*` command. `blackout` is entered with `{ held }`, the rewards carried in, handed on by whichever
state moved there (`moveTo('blackout', { held })`).

## world-link

Whether the 3D world has come up (or given up) behind the identity scan: `WorldLinkMachine`.

```mermaid
stateDiagram-v2
  [*] --> down
  down --> up : up
  up --> down : down
```

## atmosphere (the mood of the visit)

Only ever forward within a visit; a step may be skipped. Every state may also move to any later
one (a late `beat`), and every state but `hacking` back to `hacking` (a new visit, `hack`). The
diagram draws the usual way through.

```mermaid
stateDiagram-v2
  [*] --> hacking
  hacking --> diving : dive
  hacking --> hunted : entered without a dive
  diving --> calm : beat ride
  calm --> uneasy : beat stir
  uneasy --> turning : beat notice
  turning --> angry : beat seen (the chase)
  angry --> sheltered : beat through (the safehouse)
  sheltered --> hunted : beat valgrind, or the opening over
  hunted --> hacking : hack
```

While `calm` it holds **where**, and in the arcade, the **jukebox**:

```mermaid
stateDiagram-v2
  [*] --> street
  street --> arcade : where arcade
  arcade --> street : where street
```

The jukebox has a state for each of its 7 tracks (`1` to `7`); `track n` moves from
any one to any other. It starts on the first each time you come in.

## ear (what the visit sounds like)

Held by the game (`app/audio/audio-director.ts`), run while the sound listens; it never calls the sound. A state
per sound situation, each with its arrangement (`ARRANGEMENT`); any state may move to any other on
`mood`. Around it the `AudioDirector` keeps the arcade spot and track, the chase's drive and the hush, owns
the locale below, and tells `onConfig` listeners the one `Config` (arrangement, track, room, drive,
hush) when it changes. The engine lands an arrangement change on a bar line.

```mermaid
stateDiagram-v2
  [*] --> breakin
  breakin --> dive : hacking → diving
  dive --> street : calm, out
  street --> arcade : where arcade
  arcade --> street : where street
  street --> uneasy : stir
  uneasy --> turning : notice
  turning --> chase : seen
  chase --> sheltered : through
  sheltered --> city : valgrind
```

## locale (the bed under your feet)

Held by the ear (`app/audio/locale.ts`), told `stood` (where you stand) and `mood`; it never calls
the sound. Whoever hears `onChange` plays `streetRoom(state)` (`visit/street/street-sounds.ts`). Any state
may move to any other.

```mermaid
stateDiagram-v2
  [*] --> quiet
  quiet --> street : calm, out of the arcade
  street --> station : stand carriage … stairtop
  street --> cafe : stand cafe
  street --> passage : stand lane1, alley, backalley, lane2
  street --> run : stand run:*
  run --> roof : run:train, falling
  street --> safehouse : sheltered
  safehouse --> city : hunted
  street --> quiet : arcade, hacking, diving
```

## scan (identity)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running : request
  running --> idle : complete
```

A request made while running joins the scan under way.
