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

| Kind   | Word                                                   | The world (`Pack`)                                                                       |
| ------ | ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| pounce | `sudo kill <pid>` (bare `kill` counts)                 | leaps in an arc, down short of you (`pounce`, `leapOf`); killed, it stops in the air     |
| strike | `strike` (only in its window; else "nothing in reach") | rushes into your reach (`rush`, `RUSH`); struck, thrown back tearing (`throw`, `THROWN`) |
| swarm  | `sudo pkill husk` (bare counts; one `kill` does not)   | all close in (`take`); over, `loose`                                                     |
| block  | `sudo kill <pid>`, `strike` or `pkill`                 | stands ahead of you in your way (`block`); begun mid-run, timed on the wall's clock      |
| slide  | `sudo kill <pid>`, only in reach, `HITS` (3) times     | slides along the car behind you (`slide`, `SLIDER`); begun as the car's roof gives way   |

- An ambush is several fights of one leg at once, each with `slow` (the world at 0.4): never the
  same husk twice (`fighter` skips those coming). With none on, the slow of choosing returns.
- The head is held round on one coming (`pouncer`, `POUNCE_HELD`); a swarm turns it with a
  look back. Every ending tells the world `over`. A kill or strike buys time (`BOUGHT`).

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
