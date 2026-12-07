# The Watcher and the Blackout

[State machines](README.md) · `kit/watcher/watcher.ts`, `visit/blackout/game.ts`

## watcher (its round)

`script` is a scene having it act a part, with no game consequences. `locked` holds the `trial`.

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

`fight`, the child of the `blackout` scene. `blackout` walks up to the door afresh from any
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
