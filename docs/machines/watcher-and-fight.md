# The Watcher and the Blackout

[State machines](README.md) · `kit/watcher/watcher.ts`, `visit/blackout/blackout-game.ts`

## watcher (its round)

`script` is a stage having it act a part, with no game consequences. `locked` holds the `trial`.

```mermaid
stateDiagram-v2
  [*] --> dormant
  dormant --> stirring : quiet runs out, or provoked
  dormant --> searching : script
  dormant --> locked : intercept or script
  stirring --> searching : time
  stirring --> locked : intercept or script
  stirring --> dormant : dismiss or script
  searching --> withdrawing : time
  searching --> locked : intercept or script
  searching --> dormant : dismiss or script
  locked --> withdrawing : time, or withdraw
  locked --> searching : script
  locked --> dormant : dismiss or script
  withdrawing --> dormant : time, or dismiss
  withdrawing --> searching : script
  withdrawing --> locked : intercept or script
```

## trial (the challenge, inside `locked`)

```mermaid
stateDiagram-v2
  [*] --> free
  free --> lead : challenge
  free --> timed : challenge with no lead
  lead --> timed : lead over
  lead --> free : time out with signal left, or scripted
  timed --> free : time out with signal left, or scripted
  lead --> traced : time out, signal gone
  timed --> traced : time out, signal gone
  traced --> free : restore
```

A right answer, an escape word or `ghost` sends the round to `withdrawing`, which stops the
trial. It will not be dismissed while it is looking at you. (The machine also allows `lead` and
`timed` to move to each other or themselves; only `lead` to `timed` is used.)

## presence

```mermaid
stateDiagram-v2
  [*] --> visible
  visible --> ghost : ghost on
  ghost --> visible : ghost off
```

## The Blackout

`fight`, the child of the `blackout` stage. `blackout` walks up to the door afresh from any
state; `leave` or `depart` closes it from any open one.

```mermaid
stateDiagram-v2
  [*] --> closed
  closed --> door : blackout
  door --> door : blackout
  door --> briefing : proceed
  briefing --> fight : proceed
  fight --> lost : the wave goes dark
  fight --> cleared : the wave is won
  lost --> briefing : proceed
  cleared --> briefing : proceed, next wave
  cleared --> review : proceed, last wave
  briefing --> door : blackout
  fight --> door : blackout
  lost --> door : blackout
  cleared --> door : blackout
  review --> door : blackout
  door --> closed : leave
  briefing --> closed : leave
  fight --> closed : leave
  lost --> closed : leave
  cleared --> closed : leave
  review --> closed : leave
```

## A fight in the chase (`visit/story/chase/chase-fight.ts`)

One of those after you comes for you in a leg of the chase (`Beat.fights`, drafts in
`script.ts` `FIGHTS`). It waits on the leg's wall clock (the world is slowed while ways are
offered), then runs on the world's, which the story puts back to full speed as it comes.

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> coming : its moment, a husk to pick
  waiting --> evaded : reduced motion, or cd
  coming --> open : crouched (POUNCE.crouch)
  coming --> killed : sudo kill <pid>
  open --> killed : sudo kill <pid> (bare kill counts)
  open --> struck : window over (signal lost; the snow globe spares one)
  coming --> evaded : cd
  open --> evaded : cd
```

| Kind   | Word                                                   | The world (`Pack`)                                                                                            |
| ------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| pounce | `sudo kill <pid>` (bare `kill` counts)                 | leaps in an arc, down short of you (`pounce`, `leapOf`); killed, it stops in the air                          |
| strike | `strike` (only in its window; else "nothing in reach") | rushes into your reach (`rush`, `RUSH`); struck, thrown back tearing (`throw`, `THROWN`)                      |
| swarm  | `sudo pkill husk` (bare counts; one `kill` does not)   | all close in (`take`); over, `loose`                                                                          |
| block  | `sudo kill <pid>`, `strike` or `pkill`                 | stands ahead of you in your way (`block`); begun mid-run, timed on the wall's clock                           |
| climb  | `sudo kill <pid>` (bare counts), like a pounce         | comes up over the wrecked car's back end, below and behind, along the aisle (`climb`, `CLIMB`); never a block |
| (foe)  | as a block                                             | a block with `foe` n: stands `AISLE.foes[n]` ahead in the car's aisle (`stand`); deed `aisle`                 |

- An ambush is several fights of one leg at once, each with `slow` (the world at 0.4): never the
  same husk twice (`fighter` skips those coming). With none on, the slow of choosing returns.
- The head is held round on one coming (`pouncer`, `POUNCE_HELD`); a swarm turns it with a
  look back. Every ending tells the world `over`. A kill or strike buys time (`BOUGHT`).

## The shot (`visit/story/chase/shot.ts`)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> charging : a kill word, a target in reach
  charging --> holding : arms drawn back, charge full
  holding --> firing : the pause is over
  charging --> idle : target gone (lost)
  holding --> idle : target gone (lost)
  firing --> dissolving : the beam lands (the kill takes effect)
  dissolving --> recoiling : the body is taken
  recoiling --> recharging : the arm settles
  recharging --> idle : charged
```

- A kill at a hurled thing (a slot from `hurlSlot`, `isHurlSlot`) takes the same shot; `FightFx.shootThrown` dissolves it where it is.
- Plans name these `SHOT-<phase>` (`SHOT-charging`, `SHOT-dissolving`).
- A `kill` while not `idle` is lost once ("the deck is still charging"), never queued.
- Each move is told (`opening.shot`: phase, seconds, slots); the fights' windows hold while charging or firing.

## The lock on a process (owner, 2026-12-23: the alleys' lock, with the shot's states after it)

One `VisorLockOn` per process, keyed by its pid (`VisorLock.svelte`): it changes form, it is never remounted.

```mermaid
stateDiagram-v2
  [*] --> scanning : one comes at you alone (alert.tracked with its pid)
  [*] --> attack : a shot at one not scanned (0.5 s quick lock)
  scanning --> scanLocked : 1.4 s, rounded to a circle (steady, no glitch)
  scanLocked --> attack : a kill at it (the same lock)
  scanning --> attack : a kill at it
  attack --> charging
  charging --> holding
  holding --> firing
  firing --> dissolving
  dissolving --> [*] : FightFx no longer holds the body
  scanning --> [*] : it is over (tracked lets go)
  scanLocked --> [*] : it is over
```

- The alleys' man and a mouth breaking out are the same scan with no pid: it never locks, it glitches (the man may end `null`).
- The outlines round the body show in `charging` and `holding` only; from `firing` the dissolve is the erasing.
- The lock, the head's aim and the outline end together: `FrameSystems.onTarget` (the shot's slots until it recoils, then while `FightFx.holds` them).

## The mouth (`visit/street/plunge/mouth.ts`)

Not a machine yet: a pure function of time. `MOUTH-opening` is `mouthOpen` at `seen`; it gnashes (`gnashAt`, each ring out of
step) behind you through the chase, growing nearer (`pressed`). It has its own states now (`MOUTH-*`).

## The wrecked car (`visit/street/ways/train.ts` `TrainRun.phase`)

```mermaid
stateDiagram-v2
  [*] --> falling
  falling --> landing : the car is down (WRECKED)
  landing --> monster : CAR.landing, you are on the roof
  monster --> collapse : you drop (board): the roof gives way, the slide begins
  collapse --> inside : CAR.collapse
  inside --> climb : CAR.inside
  climb --> [*] : you leap off its end (leave): look back, LOOK_BACK
```

The `slide` fight (story: begins as the drop ends) runs through `inside`.
