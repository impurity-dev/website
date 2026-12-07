# The app and its mood

[State machines](README.md) · `app/director.ts`, `app/atmosphere.ts`, `kit/identity/verify.ts`

## app

```mermaid
stateDiagram-v2
  [*] --> chooser
  chooser --> boot : choose
  boot --> scan : booted
  boot --> chooser : reset
  scan --> world : granted
  scan --> chooser : reset
  world --> chooser : reset
```

Entering `boot` starts a new visit: everything is reset. `world` holds `scenes`.

## scenes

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

Only the director starts or stops a scene; others ask with a `scene.*` command.

## world-link

Whether the 3D world has come up (or given up) behind the identity scan.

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

The jukebox has a state for each of its 7 tracks (`track:1` to `track:7`); `track n` moves from
any one to any other. It starts on the first each time you come in.

## scan (identity)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running : request
  running --> idle : complete
```

A request made while running joins the scan under way.
