# The Watcher, identity, rewards and the Blackout

[Documents](../README.md) · States: [machines/watcher-and-fight.md](../machines/watcher-and-fight.md) ·
Goal: [4, the Blackout in the city](../plan/04-blackout.md)

## A `cd` trip

```mermaid
sequenceDiagram
  participant T as Terminal
  participant W as Watcher (kit/watcher)
  participant V as Viewport
  T->>W: travel()
  alt intercepted
    W-->>T: challenge
    T->>W: answer()
  end
  T->>V: world.travel
  V->>W: snapshot() (read only)
  Note over W,T: signal 0: re-scan, new alias, back to hub
```

**The game never locks content:** failed trips still arrive, `ghost` turns off challenges and
damage (even mid-challenge), touch devices are never challenged by a trip.

## Parts

| File                      | Holds                                                       |
| ------------------------- | ----------------------------------------------------------- |
| `watcher.ts`, `rules.ts`  | Pure rules and tuning; singleton in `store.ts`              |
| `Hud.svelte`, `status.ts` | Alias, signal, portrait (`kit/identity/Portrait`)           |
| `eye.ts`, `eye-mood.ts`   | The eye; the hub drives its own (`hostEye`)                 |
| `flock.ts`, `flight.ts`   | Drones in every realm                                       |
| `fleet.ts`                | Which are down (`ps`, `kill` drops a real one and provokes) |
| `kit/stealth`             | The eye's round (`Sweep`)                                   |

`WatcherOverlay.svelte` ticks it, paused during scans, arrival and the opening.

## Identity (`kit/identity/`)

- `verifyIdentity(alias?)` shows the one shared scan. **The capture is simulated; never use a
  real camera.**
- It makes its own sounds (`sounds.ts`) and nothing shifts as text arrives.
- The world is built behind the photo: the viewport mounts on `identity.captured` and the scan
  holds still until `world.ready` (at most `HOLD_MOST`).

## Rewards (`kit/rewards/`)

`take` in a section collects its reward (per visit). Evidence is selected from résumé content,
never written here. What each does: [DESIGN.md](../DESIGN.md#sections-and-rewards).

## The Blackout (`visit/blackout/`)

`blackout` opens it any time. Waves: cascading failure → overload → region split → poison
messages (`waves.ts`, pure `game.ts`; its own small model).

- Tempting mistakes behave as in real life and are recoverable. Hints name only available actions.
- No reward is needed to win: missing ones get joke substitutes and a friendly jibe.
- The platform is invented, never an employer's system or incident.
- Every action stays reachable at 375×667.
- New city or fight words (`app/game-commands.ts`) also go in the opening's `BLOCKED` or
  `HARMLESS`.
