---
status: todo
priority: 15
summary: Each ward is a mostly linear route with side branches, résumé structures to enter, events solved by commands, and a themed fight at the end.
needs: [ward-views]
feature: features/city.md
---

# Ward flow: travelling through a ward

## Goal

Owner, 2026-12-12: the wards are places you **travel through**, like the city traversal, not stands
you read. Inside are **structures to explore and enter** that hold what the zones held before
(about, skills, experience, projects, contact). `look`/`ls` is how you explore. The route is
**mostly linear**: options allowed, but you are always moving on. Along it are **events dealt with
by commands**: kill things, run or hide to clear your status, jump a portal to skip ahead and clear
it too, and so reach the next ward, to explore again until **a fight themed on the ward ends it**.

## Spec

**A ward is a beaded route** (a `core/machine.ts` machine, `visit/city/ward/`, drawn in
`docs/machines/city.md`; driven over the buses; only the director starts a scene):

```mermaid
stateDiagram-v2
  [*] --> arrive
  arrive --> route : the way is up
  route --> route : beat done (next stretch)
  route --> structure : enter (a door on the route)
  structure --> route : leave
  route --> boss : last beat done
  boss --> exit : won, or escaped by portal
  exit --> [*] : next ward's arrive
```

- **Route:** 4 to 5 stretches (`beats`, data per ward). Each ends in one **event** and may have one
  **branch** (a detour: a structure, a cache, a lore terminal) that always rejoins the route. The
  lit route mark (`kit/waypoints`) always points on, so a reader who ignores every branch still
  reaches the end. Never a dead end; never locked: `skip`, `ghost`, `blackout`, `/resume` always
  work, and `cd <section>` still goes straight in.
- **Structures:** the ward's section place (`visit/city/places/`, its `PlaceRealm`) is entered from
  a door on the route; its files are what `ls` shows inside. Other structures are short rooms with
  one thing in them. Reward from `kit/rewards` is taken inside, as now.
- **`look`/`ls` explore:** `look` says where you are in the ward and what lies ahead on the route
  (one line, then the branches); `ls` lists what can be entered or done here, route first, branches
  after, marked. Words are data per beat. Neither blocks the prompt.
- **Events** (`visit/city/ward/events.ts`, data; use `ambush/` for the hunters): each names the
  commands that solve it: `kill`/`pkill` a drone or process, `hide`/`run` from the eye, `ssh`,
  `chmod`, `cordon`, `repair`, and a hint ladder. Failing never locks: it costs signal and sends
  you back one stretch.
- **Status reset:** run, hide, a won event, or a **portal** clears trace/heat (signal and the
  Watcher's attention; `kit/watcher`). A portal (found on a branch) skips the rest of the ward's
  stretches, clears status and lands you at the next ward's `arrive`. Cleared events stay cleared.
- **Boss:** one fight per ward, themed on what that ward is in the system and on its résumé
  section, won by the commands that ward taught. Built on `blackout`'s fight machine, not a new
  one; a ghost or `skip` passes it.
- Pairs with [journey-cinematics](journey-cinematics.md) (camera, pacing); uses the stands of
  [ward-views](ward-views.md). Résumé facts only from `content/`; no phone, address or email.

## Beats (proposed; owner to confirm or change every row before code)

Order is the route of `hub/chapters.ts`. The existing puzzle of each way becomes that ward's
opening event, so nothing is dropped. Boss themes are proposals; the section's words come from
`content/`.

| Ward           | Structure (section)             | Event on the route               | Boss, by theme                                    |
| -------------- | ------------------------------- | -------------------------------- | ------------------------------------------------- |
| Edge           | The Registry (about)            | causeway `mount`; an eye to hide | **The Impostor**: identity; answer `whoami` right |
| Service Row    | The Platform Works (skills)     | lift unit; drones to `kill`      | **Runaway process**: `ps`, `kill`, `pkill`        |
| Cache Market   | none (lore terminal)            | gateway `ss`, `curl`             | **Stampede**: a cold cache; warm it, back off     |
| Ledger Quarter | The Ledger Archive (experience) | quorum 2 of 3; eye               | **Split brain**: pick the quorum side             |
| Canals         | none (a pressure room)          | stuck consumer, ease pressure    | **The Clog**: drain in order                      |
| Derived Yards  | The Derived Yards (projects)    | replay from the log; drones      | **The Stale Index**: replay until it is true      |
| Bridgehead     | The Relay (contact)             | cut link; portal to the tower    | **The Partition**: heal the link                  |
| Tower          | none                            | key: `chmod`, `ssh -i`           | The Watcher (the existing ending)                 |

## Tasks

- [ ] Owner confirms or edits the beat table above (events, branches, boss themes). **Nothing is
      built until this is ticked.**
- [ ] The ward machine and its diagram in `docs/machines/city.md`; a test for every move, and for
      `skip`/`ghost`/`cd`/`/resume` from every state.
- [ ] Beats and events as data; test each ward has a route that reaches the boss without taking
      a branch, and every branch rejoins.
- [ ] `look`/`ls` words per beat, and a pod's zone in words (`zoneWords` in `realm/pods.ts`, from [ward-palette](ward-palette.md)); test they name the route first and never block the prompt.
- [ ] Status reset (run, hide, portal); test it clears trace and keeps cleared events.
- [ ] Ward 1 (Edge) end to end: route, Registry inside, event, Impostor boss, exit. Judge it.
- [ ] The other wards, one at a time, each judged before the next.
- [ ] Update `features/city.md` (and `machines/city.md`); play the journey end to end once.

## Verify

- `pnpm vitest --run src/lib/visit/city src/lib/kit/waypoints`, `pnpm check`.
- Play Edge, then the whole route, in `pnpm preview` at 1600x900 and 390x780; then a non-engineer's
  walk ([non-engineer-walk](non-engineer-walk.md)) to judge the flow.
- Planted bug for each new rule in `scripts/mutations.mjs` (CI only).

## Review

Filled in when the work reaches `reviewing`.
